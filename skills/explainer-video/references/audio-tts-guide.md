# Audio, Voiceover & `-14 LUFS` Sound Design Guide

## 1. Voiceover Options (Reels Studio)
1. **Reels Studio TTS (VieNeu / Gemini 48kHz)**: run `reels tts` (or `reels voice-direct` for the full voice chain) to produce a 48 kHz stereo WAV plus word-aligned captions, then align on-screen timestamps to that cue sheet.
2. **Bring Your Own Voiceover**: pass any recorded `.wav` or `.mp3` to `reels audio-enhance`, `reels compose` or `reels deliver`.
3. **No narration**: the demo films are designed to read silently; keep the Foley + BGM bed only.

## 2. Procedural Foley SFX (14 built-in event names)
Every demo declares sound events as `events: [{ t, sfx, gain }]` (also stored in `st.meta.events`).
The 14 cue names are:

`whoosh`, `pop`, `click`, `keystroke`, `marker`, `riser`, `sub_drop`, `chime`, `radar_ping`, `paper_flip`, `data_tick`, `glitch`, `shutter`, `stamp`.

## 3. Procedural Ambient BGM Beds
6 low-pass-filtered underscore beds engineered to sit cleanly underneath speech without masking vocal frequencies (`200Hz–4kHz`):

- `editorial_pulse`: warm rhythmic pluck + chord progression (Vox / NYT / Swiss styles)
- `minimal_pad`: deep contemplative ambient fifths (Dan Koe / Zen / Math styles)
- `cyber_grid`: crisp synth pulse (AI pipelines / CLI / Blueprint / 3D Globe)
- `docu_drone`: cinematic investigative tension (Dossiers / Maps / Chronicles)
- `bento_warm`: bright modern product chords (Bento / Kurzgesagt / SaaS UI)
- `finance_drive`: propulsive minor-seventh pulse (Bloomberg / Wealth / Leaderboard races)

## 4. Mixing & Broadcast Loudness
- Build the bed/SFX with Reels Studio audio tools (`reels tonal-auto`, `reels audio-enhance`, `reels compose`) or any local DAW.
- Duck the BGM by `-9 dB` whenever the narrator speaks; keep the voice 12–18 dB above the bed.
- Target the master at **`-14 LUFS` / `<= -1.5 dBTP`** and verify with `reels check <out.mp4>` (or `reels deliver`).

> The upstream procedural audio scripts (`tts_align.py`, `synth_audio.py`, `mix_master.py`, `openspeaker-tts.mjs`) are **not** bundled in this cleaned pack: they depend on external services or on `numpy`/`scipy`. Use the Reels Studio audio chain above instead.
