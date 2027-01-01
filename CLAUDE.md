# Hifz

Web app for memorizing the Quran: loop chosen ayat in two voices and colour a
mosaic, one tile per ayah, as the surah is memorized. Must work on iPhone,
Android and computers, and be shareable with others.

Status: steps 1 and 2 are done, tried by the user and merged: audio, full app,
gem dashboard, profiles, word highlighting, knock, the microphone test page
(`mic.html`) and solo mode, which works on the user's iPhone. Step 5 was done
early: the app is live at https://hifz.fixidz.com. Step 3 (offline, installing) is
built and published, not yet tried by the user on a phone. Step 4 (accounts and
sync) is done, tried by the user with a real emailed code, and merged. Keep that
address: progress is stored per address.

Commands: `npm run phone` (build, then serve on home Wi-Fi, port 5173), `npm test`,
`npm run build` (includes the type check), `npm run e2e` (Playwright, iPhone and
Android engines), `npm run test:db` (database rules, on a temporary local PostgreSQL),
`npm run dev` (this computer only).

## Testing
- Test first (the user asked for TDD): write a failing test for each bug or
  feature, see it fail, then make it pass. Run unit and e2e tests before
  handing over.
- `src/*.test.ts(x)`: Vitest and Testing Library. `e2e/`: Playwright against the
  built app, with a tone in place of the recitations.
- Never serve the development server to the user's phone: it reloads the page
  whenever code changes. Rebuild with `npm run phone` once tests pass.
- WebKit needs system libraries: `sudo npx playwright install-deps webkit`. On
  this computer the missing ones were copied into the Playwright browser folder
  instead, so run e2e with `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`.
- Service workers are blocked in e2e, because their requests escape `page.route`;
  `offline.spec.ts` allows them and has a server of its own (`e2e/server.ts`).
- Tests must stay muted: WebKit plays through the speakers (see `fixtures.ts`).
- The full e2e run is limited by the processor: use 4 workers in all on this
  4-core computer. With more, tests fail by running out of time. One run of
  both engines balances better than a run for each (2 min 20 s that way). It takes 2-3 min,
  so try a few tests with `-g` before the whole suite.

## Agreed requirements
- On screen, the user picks surah, first ayah, number of ayat, repeats of the
  range and repeats of each ayah, and can change them at any time. Choosing a
  surah selects all its ayat.
- Each ayah: Abdul Basit (Murattal), then Al-Husary Muallim, with Arabic text.
- Or one reciter only, chosen in "My session" (`reciter`, both by default). He
  then keeps full volume on every pass. Only his recitations are downloaded.
- With both, Al-Husary gets quieter each pass, silent on the last one.
- Optional switches, off by default: cumulative mode (1, 1-2, 1-2-3) and a
  silent turn to recite alone.
- An ayah is memorized when the user marks it ("I know it!") or recites it
  completely from memory in solo mode. Both can be undone.
- Solo mode: no reciter, the text is hidden, each word
  appears as it is heard, and tiles colour as the user goes. An ayah is marked
  automatically only if its text was hidden and no word was missed. A missed
  word gets a gentle "try again", never a red mark. The voice stays on the
  device. It checks words only, not vowels or tajweed; say so in the app.
- Dome mosaic: tiles fill from the centre outward, lapis > turquoise > emerald
  > gold; centre star turns gold when the surah is complete.
- Review: a tile starts to fade after 7 days unreviewed. "Reviewed" restores it
  and lengthens the interval (7, 14, 30 days). Never fades completely.
- For children and adults, in one cheerful design. Large friendly controls;
  the Quran text itself stays calm: plain page, no decoration.
- Dashboard "My treasure": gems grouped by the juz in which the surah begins,
  juz 30 first. Every surah has a gem shape of its own (`cuts.ts`), bigger and
  richer for longer surahs: more facets, a second colour, gold beads. Gems fill
  with colour, dusty when review is due, in a gold setting when complete.
- Several people can share a device, each with their own progress. With more
  than one, the app asks who is memorizing when it opens, not after a reload.
- The word being recited is highlighted, except while Al-Husary is silent.
- Two soft knocks tell the user it is their turn to recite alone.
- Choosing another ayah takes the reciter along; outside the range he stops.
- Reciting a whole surah correctly in solo mode is congratulated every time: a
  short melody of bells (computed in `congratulations.ts`) once the microphone is
  off, then the dashboard opens by itself. All other celebrations are visual
  only, and no sound ever plays over a recitation. No streaks, points,
  leaderboards or cartoon figures.
- Progress syncs between devices. Usable without an account; sign-in is only
  for sync. One account per family; everyone in it sees all its people.

- In English, French and Arabic (right to left). It starts in the language of the
  phone; a globe on the dashboard changes it, for the device, not per person.

## Stack
- PWA: TypeScript, React, Vite; SVG mosaic; Web Audio
- IndexedDB and a service worker for offline use
- Supabase for sync, row-level security, sign-in by emailed code (links can
  open Safari instead of the installed app)
- GitHub Pages hosting at https://hifz.fixidz.com (chosen over
  Cloudflare Pages, whose 25 MiB file limit the speech model exceeds); Capacitor
  only if the PWA audio is not reliable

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
- localStorage: `hifz.profiles`, and per person `hifz.progress.<id>` and
  `hifz.settings.<id>`;
  undone ayat keep a record with a timestamp, for sync in step 4.
- Word timings: quran-align (CC BY 4.0, credit Colin Fair), converted by
  `scripts/build_timings.py` into `public/timings/`. A few ayat are only partly
  timed in the source; those words are not highlighted.
- Text: Tanzil Uthmani, bundled verbatim, with its copyright notice, credit and
  a link to tanzil.net.
- `reference/` (not in Git) has the Python drafts. `hifz.py` has the session
  plan, mosaic geometry, colours and ayah counts to port.
- Offline: `scripts/sw_plugin.ts` writes `sw.js` from `scripts/sw.js` with the
  hash of every built file. The app is stored on the first visit, the speech
  model once solo mode is used. A new version waits for "Update now".
- Recitations are stored by the page (`library.ts`), not the service worker:
  everything played, and ranges saved with "Listen offline". Needs https.
- Content security policy: in `vite.config.ts`, added to the built pages only. A new
  outside address must be allowed there. Any violation
  fails the e2e tests.
- Progress from a link is checked in `carry.ts`: dates in the future become now,
  because the newest record wins. The database does the same when syncing.
- Sync: `cloud.ts` (Supabase over fetch, no library), `sync.ts`, `AccountDialog.tsx`,
  `supabase/migrations/` (pasted by the user into the SQL editor; add a new file
  for each change). Devices call one function, `sync`: send what changed, get what
  changed since a number. The newest entry of an ayah wins; a deleted person never
  returns. Session settings are not synced.
- On first sign-in the app asks who the people on the device are in the account,
  because "Me" on two devices has two ids. Nothing is sent before the answer.
- localStorage `hifz.account` (sign-in and sync position), `hifz.signin` (address a
  code was sent to, since phones reload the app while the user reads the email).
- `e2e/cloud.ts` stands in for Supabase in unit and e2e tests. Tests must never use
  the real project.
- Sign-in codes are sent by Mailjet from `fixidz.com` (shared with the user's Fixi
  project, and its sending limit). The free Supabase plan pauses after a week unused.
- Languages: everything the app says is in `src/text/` (`en.tsx` defines it, the
  build fails if `fr.tsx` or `ar.tsx` misses something); `useText()` in screens,
  `text()` elsewhere. In CSS use start/end instead of left/right. Arabic uses the
  digits 1, 2, 3 and "تم" for Save, because حفظ also means memorizing. French
  needs no-break spaces before : ; ? ! (tested). `mic.html` is English only.
- The first person is called "Me", "Moi" or "أنا" until named (`isUnused`).
- GitHub: `main` cannot be force-pushed or deleted; actions are pinned to commits.
- An installed iPhone app has storage of its own and starts empty, so progress is
  copied in the browser and pasted in the app (`Install.tsx`, `carry.ts`).
- Icons: `node scripts/make_icons.mjs`.
- Solo recitation: `src/solo/`. `npm run phone:mic` fetches TinyASR into
  `public/asr/` (not in Git), makes a home certificate in `certs/` (never
  commit) and serves https on port 5174. `follow.ts` compares words; opening
  letters count when any of them is heard. `recitation.ts` decides which ayat
  are done; `SoloScreen.tsx` is the screen (`#solo`).
- The recognizer corrects itself up to 5 s later (measured on three reciters)
  and calls words final only after 20-30 s. So a complete ayah counts after 1 s,
  but a word is called missed only after 6 s, or when the microphone stops.
- Solo mode needs https, and browsers keep separate storage per address. On the
  http address the solo screen therefore links to https://…:5174 with everyone's
  progress in the part after # (`carry.ts`); the app there asks before taking
  it. Both servers must be running for that.
- Speech recognition trial (Dec 2026, studio recordings on a computer): Telegram's
  TinyASR Arabic (github.com/dkaraush/tinyasr, Apache 2.0, 31 MB, runs in the
  browser, live words) and `Rayen0/whisper-base-ar-quran-onnx` (76 MB, one clip
  at a time) both heard short ayat almost perfectly and noticed 8 of 8 removed
  words. Untested: children, phone microphone, iPhone speed (TinyASR ran at
  0.4-1.2x real time here on one thread). Neither checks tajweed or harakat.
  The microphone needs HTTPS.

## Git
- One branch per build step, merged to `main` after the user has tried it.
- Public GitHub repository `medmoe/hifz` (the user agreed to public). Never commit
  personal details. `.github/workflows/deploy.yml` tests, builds and publishes
  every push to `main`.
- Commit with a GitHub noreply address, never the user's personal email.
