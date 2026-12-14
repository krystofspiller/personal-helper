# Personal helper

Pages the user sets aside, later recorded on the lists they already keep.

## Language

**Watch list**:
The recorded **Works**. A **Work** on it is already kept.
_Avoid_: watchlist, queue, backlog

**Work**:
A movie or a series. A mini-series is a series. A television movie is a movie. A single episode is not a **work**, and a one-off special is not a **work**.
_Avoid_: episode, show, special

**IMDb id**:
The identity of one **work**. The same id is the same **work**.
_Avoid_: title, name

**Title**:
The name of a **work**, shown to the user. It does not decide whether two pages are the same **work**.
_Avoid_: movie, show

**Tag**:
A label on a **work**, taken as an estimated match to a genre on its IMDb page.
_Avoid_: keyword

**Queue**:
Pages waiting for **processing** or **resolution**. They stay until that step runs.
_Avoid_: watch list, inbox

**Enqueue**:
Placing a page on the **queue**. It does not put the **Title** on the **watch list**, and the user does not wait for that.
_Avoid_: capture, processing, resolution

**Processing**:
Turning a queued page into a **watch list** entry: the duplicate check, gathering its data, creating the entry, and recording the action.
_Avoid_: enqueue, capture

**Duplicate**:
A queued page whose identity is already recorded. For a **work**, that identity is the **IMDb id** on the **watch list**. For a vocabulary URL, that identity is the **headword** on a waiting **digest item**, or on an Anki card when that **digest item** is accepted.
_Avoid_: repeat, copy, same title

**Note correction**:
A record that the note on a **work** was wrong and has been replaced, kept for review.
_Avoid_: edit, diff

**Review page**:
The page where a **note correction** is kept for the user to look at.
_Avoid_: audit log, digest

**Audit log**:
The record of what **processing** or **resolution** did with a queued page: created a **watch list** entry, created a **digest item**, skipped a **duplicate**, or made a **note correction**.
_Avoid_: history, activity

### Vocabulary

**Headword**:
The word or phrase looked up in a vocabulary query.
_Avoid_: word, term, title

**Digest item**:
A vocabulary lookup held for review. Accepting it is what adds the card to Anki.
_Avoid_: card, note, queue item

**Gloss**:
The definition text for a **headword**. The Anki card shows it on the front, and the **headword** on the back.
_Avoid_: meaning, definition

**Resolution**:
Turning a queued vocabulary URL into a **digest item**: the duplicate check, gathering its **gloss**, creating the item, and recording the action.
_Avoid_: processing, capture
