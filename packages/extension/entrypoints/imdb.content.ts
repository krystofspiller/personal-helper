import { browser } from "wxt/browser";
import { defineContentScript } from "wxt/utils/define-content-script";
import { isReadTitleTypeMessage } from "../src/title-type-message";
import { titleTypeFromScripts } from "../src/title-type-from-page";

const imdbTitlePages = [
  "*://*.imdb.com/title/*",
  "*://*.imdb.com/*/title/*",
  "*://imdb.com/title/*",
  "*://imdb.com/*/title/*",
];

export default defineContentScript({
  matches: imdbTitlePages,
  runAt: "document_end",
  main() {
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      const received: unknown = message;
      if (!isReadTitleTypeMessage(received)) {
        return;
      }
      sendResponse({ titleType: titleTypeFromPage(document) });
    });
  },
});

function titleTypeFromPage(page: Document): string | null {
  const scripts = Array.from(page.scripts, (script) => ({ text: script.textContent ?? "" }));
  return titleTypeFromScripts(scripts);
}
