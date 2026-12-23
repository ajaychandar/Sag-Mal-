# Sag mal

A free, offline app that helps adults moving to Germany speak practical German.
Learners use English. Read `SPEC.md` before writing code.

## Rules
- Vite + TypeScript. No backend, accounts, ads, analytics, external APIs or CDNs.
- No AI models in the app. No Vosk, WebLLM, Gemma or Piper for now.
- Mobile first. The test device is an Oppo F27 (Android, Chrome).
- Voice: the phone's offline `de-DE` voice, behind a `speak()` interface.
- Content lives in `data/`. Never hard-code German in components.
- Never change an existing `id`; saved progress depends on it.
- Don't write or edit German without listing the changes for review.
  None of the current content has been checked by a native speaker.
- Keep a `LICENSES` file for everything bundled.
- New ideas go in `later.md`, not into the code.

## Working style
- Show a short plan before coding, then build one milestone at a time.
- Run tests and a production build before saying something is done.
- Say what you could not test (voice and mic need the real phone).

## Thorsten voice (when added)
- Credit him in `LICENSES` and visibly in the app, in the same change that adds the clips:
  "German male voice: Thorsten-Voice by Thorsten Müller (thorsten-voice.de)".
- Before generating, keep a copy of the exact `MODEL_CARD`; require CC0 data and no lessac base.
