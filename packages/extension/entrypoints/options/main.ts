import { browser } from "wxt/browser";
import { isHttpProcessorUrl } from "../../src/enqueue-decision";
import { processorUrlKey, sharedSecretKey } from "../../src/extension-storage";

const form = document.querySelector("#settings");
const status = document.querySelector("#status");

void load();

if (form !== null) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const processorUrl = readInput("processor-url")?.trim() ?? "";
    const sharedSecret = readInput("shared-secret") ?? "";
    if (!isHttpProcessorUrl(processorUrl) || sharedSecret.trim() === "") {
      setStatus("Enter an http or https processor URL and the shared secret.");
      return;
    }
    void save(processorUrl, sharedSecret.trim());
  });
}

async function load(): Promise<void> {
  const stored = await browser.storage.local.get([processorUrlKey, sharedSecretKey]);
  const processorUrl = stored[processorUrlKey];
  const sharedSecret = stored[sharedSecretKey];
  if (typeof processorUrl === "string") {
    writeInput("processor-url", processorUrl);
  }
  if (typeof sharedSecret === "string") {
    writeInput("shared-secret", sharedSecret);
  }
}

async function save(processorUrl: string, sharedSecret: string): Promise<void> {
  await browser.storage.local.set({
    [processorUrlKey]: processorUrl,
    [sharedSecretKey]: sharedSecret,
  });
  setStatus("Saved.");
}

function readInput(id: string): string | null {
  const input = document.getElementById(id);
  if (input === null || !("value" in input)) {
    return null;
  }
  const value = input.value;
  return typeof value === "string" ? value : null;
}

function writeInput(id: string, value: string): void {
  const input = document.getElementById(id);
  if (input === null || !("value" in input) || typeof input.value !== "string") {
    return;
  }
  input.value = value;
}

function setStatus(text: string): void {
  if (status !== null) {
    status.textContent = text;
  }
}
