import { browser } from "wxt/browser";
import {
  closeTabAfterEnqueue,
  decideEnqueue,
  processorOriginPattern,
} from "../../src/enqueue-decision";
import { processorUrlKey, sharedSecretKey } from "../../src/extension-storage";
import { offerPutInQueue } from "../../src/offer-put-in-queue";
import { readTitleTypeMessage, titleTypeFromMessage } from "../../src/title-type-message";

const app = document.querySelector("#app");

void showOffer();

async function showOffer(): Promise<void> {
  if (app === null) {
    return;
  }
  const tab = await activeTab();
  if (tab === null) {
    return;
  }
  const titleType = await readOpenTitleType(tab.id);
  if (!offerPutInQueue(titleType)) {
    return;
  }
  const stored = await browser.storage.local.get([processorUrlKey, sharedSecretKey]);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Put in queue";
  button.addEventListener("click", () => {
    void putInQueue(button, tab, stored[processorUrlKey], stored[sharedSecretKey]);
  });
  app.replaceChildren(button);
}

async function putInQueue(
  button: HTMLButtonElement,
  tab: { id: number; url: string },
  processorUrl: unknown,
  sharedSecret: unknown,
): Promise<void> {
  const decision = decideEnqueue({ processorUrl, sharedSecret, pageUrl: tab.url });
  if (decision.action === "stay") {
    showStatus("Add the shared secret and the processor URL in options.");
    showOptionsButton();
    return;
  }
  if (typeof processorUrl !== "string") {
    return;
  }
  const pattern = processorOriginPattern(processorUrl);
  if (pattern === null) {
    showStatus("Add the shared secret and the processor URL in options.");
    return;
  }
  button.disabled = true;
  const granted = browser.permissions.request({ origins: [pattern] });
  try {
    if (!(await granted)) {
      showStatus("Chrome has not allowed the processor URL.");
      button.disabled = false;
      return;
    }
    const response = await fetch(decision.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "omit",
      body: JSON.stringify(decision.request),
    });
    const body: unknown = await response.json().catch(() => null);
    if (closeTabAfterEnqueue(body)) {
      await browser.tabs.remove(tab.id);
      return;
    }
    showStatus("The processor did not accept this page.");
  } catch {
    showStatus("The processor could not be reached.");
  }
  button.disabled = false;
}

async function activeTab(): Promise<{ id: number; url: string } | null> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined || tab.url === undefined) {
    return null;
  }
  return { id: tab.id, url: tab.url };
}

async function readOpenTitleType(tabId: number): Promise<string | null> {
  try {
    const response: unknown = await browser.tabs.sendMessage(tabId, { type: readTitleTypeMessage });
    return titleTypeFromMessage(response);
  } catch {
    return null;
  }
}

function showStatus(text: string): void {
  if (app === null) {
    return;
  }
  let status = app.querySelector("#status");
  if (status === null) {
    status = document.createElement("p");
    status.id = "status";
    app.append(status);
  }
  status.textContent = text;
}

function showOptionsButton(): void {
  if (app === null || app.querySelector("#options") !== null) {
    return;
  }
  const options = document.createElement("button");
  options.id = "options";
  options.type = "button";
  options.textContent = "Options";
  options.addEventListener("click", () => {
    void browser.runtime.openOptionsPage();
  });
  app.append(options);
}
