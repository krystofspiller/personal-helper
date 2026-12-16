import { browser } from "wxt/browser";
import { processorOriginPattern } from "../../src/enqueue-decision";
import { processorUrlKey, sharedSecretKey } from "../../src/extension-storage";

const form = document.querySelector("#settings");
const status = document.querySelector("#status");

void load();

if (form !== null) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const processorUrl = readInput("processor-url")?.trim() ?? "";
    const sharedSecret = readInput("shared-secret") ?? "";
    const pattern = processorOriginPattern(processorUrl);
    if (pattern === null || sharedSecret.trim() === "") {
      setStatus("Enter an http or https processor URL and the shared secret.");
      return;
    }
    const granted = browser.permissions.request({ origins: [pattern] });
    void save(processorUrl, sharedSecret.trim(), granted);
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

async function save(
  processorUrl: string,
  sharedSecret: string,
  granted: Promise<boolean>,
): Promise<void> {
  await browser.storage.local.set({
    [processorUrlKey]: processorUrl,
    [sharedSecretKey]: sharedSecret,
  });
  if (await granted) {
    setStatus("Saved.");
    return;
  }
  setStatus("Saved. Chrome has not allowed the processor URL.");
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
