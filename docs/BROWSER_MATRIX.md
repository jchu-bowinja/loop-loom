# Browser support matrix (public beta)

Loop Loom targets modern browsers with Web Audio API support. This matrix reflects manual and automated checks for the public beta.

## Supported (primary)

| Browser | Version | Notes |
|---------|---------|-------|
| Chrome (desktop) | Current | Full support; recommended for development |
| Edge (desktop) | Current | Full support |
| Firefox (desktop) | Current | Full support |
| Safari (macOS) | 17+ | Requires user gesture to start audio; background resume may need tap |
| Safari (iOS / iPadOS) | 17+ | Multitouch pads work; show "Tap to Resume" after backgrounding |

## Capabilities

| Feature | Chrome / Edge | Firefox | Safari (desktop) | Safari (iOS) |
|---------|---------------|---------|------------------|--------------|
| Web Audio | Yes | Yes | Yes | Yes |
| localStorage projects | Yes | Yes | Yes | Yes (quota limits apply) |
| Install as PWA | Yes | Limited | Yes (Add to Home Screen) | Yes |
| Web MIDI (live hardware) | Yes | Yes | No | No — deferred post-beta |
| Share links (`#s=…`) | Yes | Yes | Yes | Yes (length limit ~1800 chars) |
| MIDI file export | Yes | Yes | Yes | Yes |

## Beta verification checklist

Run on real hardware where possible:

- [ ] Tap to Start unlocks audio
- [ ] First-loop onboarding (play → mod → record) completable in under 2 minutes
- [ ] Multitouch chord stacking on phone/tablet
- [ ] Count-in aligns with loop wrap
- [ ] Background tab → return → tap to resume (iOS Safari)
- [ ] Screen rotation does not lose session
- [ ] Clear Track 1 does not erase other tracks
- [ ] Named project save / load / rename
- [ ] Share link round-trip for small sessions
- [ ] MIDI export opens in a DAW
- [ ] Drum mode records and plays back
- [ ] Keyboard shortcuts and focus-visible styles

## Known limitations

- **Share links** — only sessions that encode to URLs under ~1800 characters.
- **Offline** — app shell works offline; user projects stay in localStorage (not cached by the service worker).
- **WAV / stem export** — post-beta pending offline render reliability on iOS Safari.
- **Live MIDI input** — not in beta (Safari/iOS gap).

## Feedback

Use the in-app **Help & shortcuts** panel (? button) to report issues via GitHub.
