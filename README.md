# Loop Loom

A browser-based chord looper with a 7-button pad, mod keys, synth instruments, play modes, effects, and synced multi-track recording.

## Features

- **7-button chord pad** (2-4-6 / 1-3-5-7 layout) — maps to diatonic chords in the selected key
- **Mod keys / joystick** — change voicing (maj/min, 7ths, sus, and more) while a chord is held
- **Play modes** — Play, Strum, Arp, Lead, Drone (mode settings are recorded into loops)
- **6 instruments** — Piano, FM E.Piano, Strings, Saw, Vibraphone, Harp (per track)
- **Effects** — Reverb toggle and delay (off / 1/4 / 1/8 / 1/16)
- **Multi-track looper** — up to 6 synced layers with count-in, bar-length loops, mute/volume per track
- **Live chord display** — current chord name shown above the timeline
- **Session persistence** — settings and loops saved to `localStorage` (survives refresh)
- **Quantize** — snap recordings to 1/8 or 1/16 grid (cycle in looper panel)
- **Replace track** — re-record one layer without clearing others
- **Undo** — one-step undo after record, clear, or import (`Cmd/Ctrl+Z`)
- **Export / import** — download or upload session JSON files
- **Mobile layout** — sticky play area, collapsible looper controls, larger touch targets

## Getting started

```bash
git clone <your-repo-url>
cd loop-loom
npm install
npm run dev
```

Open the URL shown in the terminal (usually http://localhost:5173). Click **Tap to Start** to unlock audio, then play.

## Play modes

Cycle modes from the **Mode** menu. Strum speed, arp pattern, and arp rate appear when relevant.

| Mode | Behavior |
|------|----------|
| **Play** | Full chord on press; release on button up. Hold multiple pad buttons for stacked chords. |
| **Strum** | Notes roll in like a guitar strum (slow / medium / fast). |
| **Arp** | Arpeggiated pattern synced to BPM (up, down, or up/down). |
| **Lead** | Root note only — one chord at a time; a new press replaces the previous. |
| **Drone** | Full chord sustains until you pick a new one — one active chord at a time. |

## Keyboard shortcuts

| Keys | Action |
|------|--------|
| `U I O` / `J K L ;` | Chord degrees 2-4-6 / 1-3-5-7 |
| `Q W E` / `A S D` / `Z X C` | Joystick mods (`S` = base voicing) |
| `1`–`6` | Select looper track |
| `Space` / joystick ● | Advance looper |
| `Cmd/Ctrl+Z` | Undo last looper change |

## Touch & mobile

- Tap **Tap to Start** once to unlock the Web Audio context.
- Hold multiple chord buttons with multitouch to stack chords (Play, Strum, and Arp modes).
- Use the collapsible looper panel for track controls on small screens.
- Keyboard shortcuts work on desktop; touch uses on-screen pad and joystick.

## How to loop

1. Press the joystick center (●) or **Space** — looper enters **WAITING**
2. Adjust bar count (+/−) — `0` = free length, `1`–`8` = fixed bars with count-in
3. Press ● again — count-in plays, then recording starts
4. Play chords on the pad (play mode and mods are recorded)
5. Press ● to stop — loop plays back
6. Change track sound (dropdown or **Next →**), press ● once to sync-record the next layer
7. **Replace track** to redo a single layer; use **Quantize** for tighter timing
8. **Export JSON** to back up or share sessions

Use **Clear track** / **Clear all** to reset. Saved loops reload after refresh when you tap **Tap to Start**.

## Tech

- React + TypeScript + Vite
- [Tone.js](https://tonejs.github.io/) for synthesis and transport-synced playback

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run oxlint |
