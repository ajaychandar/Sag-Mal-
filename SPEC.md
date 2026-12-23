# Spec

## Goal
Public v1 aims at B1 and must not claim it until tested. Tonight is a prototype.

## Data (in `data/`)
- `scenes_long.json`: `{ situation: [6 positions][4 options] }`. Each option has
  `id`, `they_say`, `your_goal`, `you_say`, `they_reply` (may be empty), `grammar`.
- `words.json`: list of `id`, `word`, `type`, `en`, `theme`; nouns also have
  `article`, `plural` (null if none).

## Current state (22 Dec 2026)
Already built, so extend it and don't rebuild: 10 situations, scenes, Leitner review, words (5 new a day),
sentence builder, grammar review, "Why?", recording, export/import, offline install.
Tests and build passed; a browser walkthrough passed. See README.md.

Not done: deploy, testing on the phone (voice, mic, install), native-speaker check (TO_CHECK.md),
APK, redesign, B1 content.

## How an exchange works
1. Pick a situation. A scene is one option per position, in order 1 to 6.
2. For each exchange:
   - play `they_say` (with replay)
   - show `your_goal`; the learner says it in German
   - reveal and play `you_say`, then `they_reply` if present
   - "Why?" button shows `grammar` (hidden until after the reveal)
   - optional: record myself and play it back
   - rate: again / close / good
3. Always available: "Wie bitte?" and "Können Sie bitte langsamer sprechen?"
4. Spaced repetition per option id, saved in IndexedDB.
5. Export and import progress.
6. Warn if there is no German voice; degrade cleanly if the mic is refused.
7. Deploy to a free HTTPS static host.

## Spaced repetition (Leitner)
- Levels 0-5, gaps 1, 3, 7, 14, 30, 60 days.
- good: up one level. close: same level. again: level 0, repeat this session.
- A new option answered "good" starts at level 1.
- Per position pick: most overdue, then unseen, then least recently seen.
- Keep the scheduler a pure module; test it with a fake clock.

Done when I have played five scenes on my phone, answering before the reveal.

## Original roadmap (items 1-5 are built, except the APK)
1. Words tab: max 5 new a day, noun with article and plural, own schedule.
2. Offline install (PWA), then an APK with Capacitor and native text-to-speech.
3. Concept tags (e.g. `weil`, accusative) with their own review schedule.
4. Sentence templates with word slots that list only valid words.
5. More situations: directions, shopping, transport, phone calls, work.

## Later, only if testing supports it
Vosk speech recognition; a small on-device model for off-script input.
