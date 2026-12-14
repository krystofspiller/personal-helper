# Resolve vocabulary glosses from Wiktionary, then the DuckDuckGo card

**Resolution** fills a **digest item** from English Wiktionary, then the DuckDuckGo dictionary card, then dictionaryapi.dev. Wiktionary is the stable open source. The card is the definition the user sees, and the service can read that card directly, so the extension and the shortcut still send only the URL. The **digest item** lists every **gloss** in that order.

## Considered Options

- The DuckDuckGo search page. A server fetch gets a bot check.
- The DuckDuckGo instant-answer API. It returns a Wikipedia article or nothing, not the dictionary card.
- Cambridge and Merriam-Webster. Cambridge is a paid license. Merriam-Webster's free key requires written approval before an automated query, and **resolution** would send that query on its own.
- dictionaryapi.dev as the only source. It is one person's server, and the maintainer has said the cost is already hard to keep up.

## Consequences

Glosses are labeled with the dictionary they came from, and that attribution stays on the **digest item**. The same **gloss** text is listed once. Markup is stripped. The Anki card gets the wording the user kept. An empty **gloss** means all three sources answered and none had an entry. If at least one source returns a **gloss**, **resolution** creates the **digest item**. If Wiktionary is unreachable and the other two return nothing, the queue item stays for the daily sweep.
