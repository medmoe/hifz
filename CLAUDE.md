# Hifz

Web app for memorizing the Quran: loop chosen ayat in two voices and colour a
mosaic, one tile per ayah, as the surah is memorized. Must work on iPhone,
Android and computers, and be shareable with others.

Status: step 1 done. On the user's iPhone both audio tests passed with the
screen locked, so the app plays one joined track per pass. Step 2 done and
merged: the user tried it and it works. Under discussion: a kid-friendlier look
and a dashboard with one gem per surah.

Commands: `npm run phone` (serve on home Wi-Fi, port 5173), `npm test`,
`npm run build` (includes the type check).

## Agreed requirements
- On screen, the user picks surah, first ayah, number of ayat, repeats of the
  range and repeats of each ayah, and can change them at any time.
- Each ayah: Abdul Basit (Murattal), then Al-Husary Muallim, with Arabic text.
- Al-Husary gets quieter each pass, silent on the last one.
- Optional switches, off by default: cumulative mode (1, 1-2, 1-2-3) and a
  silent turn to recite alone.
- An ayah is memorized only when the user marks it; this can be undone.
- Dome mosaic: tiles fill from the centre outward, lapis > turquoise > emerald
  > gold; centre star turns gold when the surah is complete.
- Review: a tile starts to fade after 7 days unreviewed. "Reviewed" restores it
  and lengthens the interval (7, 14, 30 days). Never fades completely.
- Progress syncs between devices. Usable without an account; sign-in is only
  for sync.

## Stack
- PWA: TypeScript, React, Vite; SVG mosaic; Web Audio
- IndexedDB and a service worker for offline use
- Supabase for sync, row-level security, sign-in by emailed code (links can
  open Safari instead of the installed app)
- Cloudflare Pages hosting; Capacitor only if the PWA audio is not reliable

## Build order
1. Audio test on the user's iPhone over home Wi-Fi: two voices, fade, locked screen
2. Full app on the computer: selection, text, mosaic, review
3. Offline use and installing on the phone
4. Accounts and sync
5. Hosting and sharing

## Notes
- Audio: https://everyayah.com/data/<folder>/SSSAAA.mp3 (CORS open, checked).
  Folders: Abdul_Basit_Murattal_192kbps, Husary_Muallim_128kbps.
  Muallim files contain pauses of about 4 s. On ayah 2:5 Abdul Basit measured
  2.7 dB louder.
- No usage terms found on the EveryAyah homepage: ask permission before sharing
  widely, and never commit audio.
- iPhone: web pages cannot set audio element volume, so fade with Web Audio.
  Main risk is playback stopping between tracks when locked; plan is to join
  each pass into one continuous track.
- Passes longer than 5 minutes are split between ayat to limit memory. The next
  track is prepared while the current one plays.
- Each clip is levelled to a common loudness: which voice is louder varies by
  surah.
- Progress and settings are in localStorage (`hifz.progress`, `hifz.settings`);
  undone ayat keep a record with a timestamp, for sync in step 4.
- Text: Tanzil Uthmani, bundled verbatim, with its copyright notice, credit and
  a link to tanzil.net.
- `reference/` (not in Git) has the Python drafts. `hifz.py` has the session
  plan, mosaic geometry, colours and ayah counts to port.

## Git
- One branch per build step, merged to `main` after the user has tried it.
- Private GitHub repository `hifz`, not created yet; the user must sign in first.
- Commit with a GitHub noreply address, never the user's personal email.
- No commits yet: set the noreply address first.
