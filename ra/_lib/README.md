# ReadAlong Library (shared word cards)

Built Dec 10, 2026 from the 21 live read-along sites (harvest only: no new pictures or audio, 0 credits).
Laptop: `Claude\ReadAlong Library\`. Website: `https://coursecraftenglish.com/ra/_lib/` (same layout).

## What is inside
- `index.json`: every entry in one file (word, headword, part of speech, tier, frequency, definition, example, which files it has, source sites, upload status), plus `byForm` (spelling → entry keys) and `pending` (entries not yet on the website).
- `words/<key>/`: one folder per meaning.
  - `key` = exact printed form + `__` + sense id, e.g. `leaves__plant`, `leaves__go_away`, `school__learning`, `school__fish_group`, `day__noun`. The sense id is the part of speech, or a short meaning tag when one spelling has two meanings with the same part of speech.
  - `card.json`: word, exact form, headword, part of speech, A1 definition, example, sense note, tier, frequency, source sites, other definitions the sites used, and where the picture and clip came from. The automatic speech check of each clip (what Whisper heard) is in index.json (`clip_check`).
  - `picture.jpg`: the existing card picture (checked when its site was built). Little words have none.
  - `clip.mp3`: the existing word clip from one of the sites (the voice is named in card.json).
  - `say.json` (only some words): Say it calibration from the Staying Alive v2 build. Its competitor list contains Staying Alive lesson words; rebuild it when a lesson needs its own rivals.
- Phrase entries (e.g. `in_those_days__phrase`) have no clip of their own; `phrase_words` in card.json lists the library keys of their words.
- Tiers: `little` = function words (a, the, of, was, don't…), no picture needed. `content` = everything else.
- Frequency: `sites` = number of read-along sites where this spelling is printed, `tokens` = how many times in all. Entries are ranked by it (`rank` in card.json).

## How a new lesson uses it
1. Build the lesson's word list as usual (exact printed forms).
2. For each form, look it up in `index.json` → `byForm`. If there is a key, open its `card.json` and **check the sense fits this text** (read the definition, the example and the sense note; `leaves` the plant is not `leaves` = goes away). Only reuse when it fits.
3. Reuse by reference, do not copy: in the site's data.json set `img` to `../_lib/words/<key>/picture.jpg` and the clip to `../_lib/words/<key>/clip.mp3` (the upgraded v2 page code, `ra.js`, treats an `img` with a `/` as a full path; the older one-file templates add `pics/` in front, so use the v2 template or change that one line). If `say.json` is there, Say it can start from it.
4. Only make what is missing (new picture with Nano Banana Pro + Unlimited, new clip in the site voice). A clip in another voice is fine for the library, but a site should keep one voice when that matters.
5. Before referencing a file, check it is on the website (`pending` in index.json lists entries not uploaded yet).

## How to add new words
1. After a new site passes its checks, copy each new card into `words/<form>__<sense>/` (card.json, picture.jpg, clip.mp3, say.json if any).
2. If the spelling already exists with another meaning, give the new one its own sense id and mention the other key in both sense notes.
3. Add the entry to `index.json` (`entries` and `byForm`), then upload the new folders to `ra/_lib/words/` and the new index.json (GitHub web upload), and remove them from `pending`.


## Upload status (Dec 11, 2026)
All 94 batches uploaded: every entry is on the website (pending list is empty). Website path: https://coursecraftenglish.com/ra/_lib/

## Word parts (pronunciation chunks), added Dec 11, 2026
Some entries carry **word parts** in `card.json` → `parts` (and `part1.mp3`, `part2.mp3`... in the word folder): the word split the way a teacher
teaches it (es · sen · tial), a kid-friendly sound spelling per part (es · SEN · shul, CAPITALS = the strong part), one tip, and one clip per part.
`say.json` → `ch` uses the same parts, so Say it colours the chunks the child sees. index.json entries with parts have `parts` / `parts_say`.
Pages: show the parts as tappable chunks ("Play all parts" = parts in order, then `clip.mp3`). First used on Miao Miao's practice pages (20 words).
To add parts to more words: `_build\parts\README.md` (word_parts.py + build_parts.py: CMUdict syllables + morphology, Remy clips per part and
forced-alignment cuts, both checked by Whisper + Parakeet + pronunciation score, the better kept per word).
