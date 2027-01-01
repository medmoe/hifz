import type { ReactNode } from "react";
import type { Settings } from "../session";
import { SURAHS } from "../surahs";

const ayat = (n: number) => `${n} ${n === 1 ? "ayah" : "ayat"}`;
const range = (first: number, last: number) =>
  first === last ? `ayah ${first}` : `ayat ${first} to ${last}`;
const voices = { abdul_basit: "Abdul Basit", husary: "Al-Husary" };
const memorized = (n: number) => `${ayat(n)} memorized`;

export default {
  // General
  locale: undefined as string | undefined, // for dates: as set on the device
  surah: (surah: number) => SURAHS[surah - 1].name,
  ayah: (ayah: number) => `Ayah ${ayah}`,
  voices,
  memorized,
  me: "Me", // the first person, until someone gives a name
  names: (names: string[]) => names.join(", "),
  surahLabel: "Surah",
  myTreasure: "My treasure",
  tryAgain: "Try again",
  close: "Close",
  notSaved:
    "Your progress could not be saved in this browser. It will be lost when you close the page. Private browsing or full storage can cause this.",
  noText: "The Arabic text did not load.",

  // Dashboard
  changePerson: "Change person:",
  updateReady: "A new version of the app is ready.",
  updateNow: "Update now",
  continue: "Continue",
  start: "Start",
  session: (surah: string, first: number, last: number) => `${surah}, ${range(first, last)}`,
  totalAyat: (n: number): ReactNode => (
    <>
      <strong>{n}</strong> {n === 1 ? "ayah" : "ayat"} memorized
    </>
  ),
  totalGems: (n: number): ReactNode => (
    <>
      <strong>{n}</strong> of 114 gems complete
    </>
  ),
  gemsToPolish: "Gems to polish",
  polishGems: "Polish your gems",
  polishGemsHint: "These have gathered some dust. Recite them to make them shine.",
  toPolish: (n: number) => `${ayat(n)} to polish`,
  juz: (first: number, last: number) => {
    const known: Record<number, string> = { 29: " (Tabarak)", 30: " (Amma)" };
    return `Juz ${first}${last > first ? `-${last}` : ""}${known[first] ?? ""}`;
  },
  gems: (complete: number, all: number) => `${complete} of ${all} ${all === 1 ? "gem" : "gems"}`,
  complete: "Complete",
  of: (n: number, all: number) => `${n} of ${all}`,
  credits: (notice: string): ReactNode => (
    <>
      Quran text: <a href="https://tanzil.net">Tanzil Project</a> (Uthmani 1.1,{" "}
      <a href={notice}>text and copyright notice</a>). Recitations:{" "}
      <a href="https://everyayah.com">EveryAyah</a>. Word timings converted from{" "}
      <a href="https://github.com/cpfair/quran-align">quran-align</a> by Colin Fair (
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
    </>
  ),
  usedBefore: "Did you use Hifz in the browser before?",
  nothingToPaste:
    "There was no progress to paste. In the browser, tap “Put Hifz on your Home Screen”, then “Copy my progress”, and come back here.",
  paste: "Paste my progress",

  // Installing
  install: "Put Hifz on your Home Screen",
  installHint: "It opens like an app, also without a connection",
  installTitle: "On your Home Screen",
  copyFirst: "Your progress does not move by itself. Copy it first:",
  copy: "Copy my progress",
  copied: "Copied. Do not copy anything else before the last step.",
  notCopied: "Copying did not work. Allow it when asked, then try again.",
  tapShare: (icon: ReactNode): ReactNode => (
    <>Tap the Share button of the browser {icon}, then “Add to Home Screen”.</>
  ),
  tapPaste: "Open Hifz from your Home Screen and tap “Paste my progress”.",
  installAfter:
    "From then on use the app on your Home Screen: each keeps its own progress, unless you sign in on both.",

  // People
  who: "Who is memorizing?",
  edit: "Edit",
  editPerson: (name: string) => `Edit ${name}`,
  addPerson: "Add a person",
  name: "Name",
  jewel: "Jewel",
  jewels: ["Ruby", "Amber", "Emerald", "Turquoise", "Sapphire", "Amethyst", "Rose"],
  save: "Save",
  deletePerson: "Delete this person",
  deleteQuestion: (name: string, count: number, everywhere: boolean) =>
    `Delete ${name} and all their progress (${memorized(count)})${
      everywhere ? " on all your devices" : ""
    }? This cannot be undone.`,
  deleteName: (name: string) => `Delete ${name}`,
  keep: "Keep",

  // Progress from a link
  bringTitle: "Bring your progress here?",
  bringHint:
    "From now on, use the app here. Progress that is already here is kept, and for each ayah the newest entry counts.",
  bringFailed:
    "Your progress could not be saved in this browser. Private browsing or full storage can cause this. It is still safe where it came from.",
  bring: "Bring it here",
  noThanks: "No, thank you",

  // One surah
  mosaic: (surah: string, n: number, all: number) => `${surah}: ${n} of ${all} ayat memorized`,
  tally: (n: number, all: number) =>
    n === all ? `All ${all} ayat memorized` : `${n} of ${all} ayat memorized`,
  ayahLabel: "Ayah",
  showPrevious: "Show previous ayah",
  showNext: "Show next ayah",
  notMemorized: "Not memorized yet",
  timeToPolishAyah: "Memorized, time to polish",
  polishIn: (days: number) => `Memorized, polish in ${days} ${days === 1 ? "day" : "days"}`,
  stillKnow: "I still know it!",
  know: "I know it!",
  notAfterAll: "Not memorized after all",
  startHere: "Start from here",
  backTo: (ayah: number) => `Back to ayah ${ayah}`,
  sessionRange: (first: number, last: number) =>
    first === last ? `Ayah ${first}` : `Ayat ${first} to ${last}`,
  sessionSummary: (s: Settings) =>
    [
      s.repeats === 1 ? "once" : `${s.repeats} times`,
      s.each > 1 && `each ayah ${s.each} times`,
      s.cumulative && "cumulative",
      s.silentTurn && "with my turn",
      s.reciter !== "both" && `${voices[s.reciter]} only`,
    ]
      .filter(Boolean)
      .join(", "),
  change: "Change",
  fromMemory: "Recite from memory",
  fromMemoryHint: "The text is hidden, and words appear as you say them",
  ayatToPolish: "Ayat to polish",
  timeToPolish: "Time to polish",
  timeToPolishHint: "Recite these ayat again to make them shine",

  // My session
  mySession: "My session",
  reciter: "Reciter",
  both: "Both",
  fadeHint: "Al-Husary gets quieter each time, and the last time you recite in his place.",
  firstAyah: "First ayah",
  count: "Number of ayat",
  repeats: "Repeat the range",
  each: "Repeat each ayah",
  less: (label: string) => `${label}: less`,
  more: (label: string) => `${label}: more`,
  cumulative: "Cumulative",
  cumulativeHint: "1, then 1-2, then 1-2-3",
  myTurn: "My turn",
  myTurnHint: "Silence after each ayah to recite alone",
  changeHint:
    "New ayat or cumulative mode start over. A new reciter takes over at once. Other changes begin with the next pass.",

  // Listening offline
  offline: "Listen offline",
  saving: (percent: number) => `Saving, ${percent}%`,
  savingSurah: (surah: string, percent: number) => `Saving ${surah}, ${percent}%`,
  onDevice: "On this device",
  partlyOnDevice: (n: number, all: number) => `${n} of ${all} ayat on this device`,
  saveAyat: "Save these ayat on this device",
  offlineState: (what: string, here: number, all: number, reciter: Settings["reciter"]) =>
    `${what}: ${
      here === all
        ? reciter === "both"
          ? "both voices play without a connection."
          : `${voices[reciter]} plays without a connection.`
        : here
          ? `${here} of ${all} ayat are on this device.`
          : "not on this device yet."
    }`,
  keepOpen: "Keep the app open until it is done. You can listen meanwhile.",
  stop: "Stop",
  saveOffline: "Save for offline",
  megabytes: (n: number) => `about ${n} MB`,
  remove: "Remove from this device",
  offlineHint:
    "Ayat you listen to are kept as well. Removing takes away the recitations of this surah, never your progress.",

  // Player
  stopped: "Playback stopped",
  sessionComplete: "Session complete",
  playAgain: "Press play to go again",
  ready: "Ready",
  pressPlay: "Press play to listen",
  loading: "Loading the recitation…",
  yourTurn: "Your turn: recite alone",
  nowPlaying: (ayah: number, who: string) => `Ayah ${ayah} · ${who}`,
  pass: (pass: number, passes: number) => `Pass ${pass} of ${passes}`,
  previousAyah: "Previous ayah",
  nextAyah: "Next ayah",
  play: "Play",
  pause: "Pause",
  stopLoading: "Stop loading",

  // Celebrations
  congratulations: "Masha'Allah!",
  recitedAll: (surah: string): ReactNode => (
    <>
      You recited all of <strong>{surah}</strong> from memory!
    </>
  ),
  memorizedAll: (surah: string): ReactNode => (
    <>
      You memorized all of <strong>{surah}</strong>. Its gem is yours!
    </>
  ),
  opensSoon: "Your treasure opens in a moment.",
  seeTreasure: "See my treasure",

  // Reciting alone
  soloBack: "Back to the surah",
  soloRange: (first: number, last: number) => `From memory, ${range(first, last)}`,
  recitation: "Recitation",
  tryAyah: (ayah: number) => `Try ayah ${ayah} again`,
  reciteAgain: "Recite again",
  startReciting: "Start reciting",
  goOn: (ayah: number) => `Go on from ayah ${ayah}`,
  wordsOnly:
    "This checks the words only, not vowels or tajweed: for those, recite to a teacher. Your voice stays on this device and is not saved.",
  voiceCredits: (): ReactNode => (
    <>
      Voice recognition: <a href="https://github.com/dkaraush/tinyasr">TinyASR</a> (Apache 2.0) with{" "}
      <a href="https://github.com/snakers4/silero-vad">Silero VAD</a> (MIT).
    </>
  ),
  hide: "Hide it and try again",
  show: (ayah: number) => `Show ayah ${ayah}`,
  gettingReady: (percent: number) => `Getting ready ${percent}%`,
  oneMoment: "One moment…",
  soloFailed: "Voice recognition stopped",
  safe: "Your progress is safe",
  wordMissing: (ayah: number) => `A word is missing: recite ayah ${ayah} once more`,
  readThenHide: "Read it, then hide it and recite",
  listening: "I am listening",
  recitedCount: "recited from memory",
  soloHint: "Each word appears when it is heard",
  doneFromMemory: "✓ from memory",
  secureTitle: "One step before you can recite",
  secureWhy:
    "Phones only allow the microphone at a secure address, and this one is not. The app has a secure address too. Your progress comes along, and stays here as well.",
  secureWarning:
    "The phone may warn that it does not know the certificate. It was made by your own computer at home.",
  secureGo: "Go there with my progress",

  // Account
  account: "Your gems on all your devices",
  accountInvite: "Already using Hifz on another device?",
  accountInviteHint: "Sign in to bring your progress here",
  enterCode: "Enter your code",
  signInToSync: "Sign in to sync them",
  signInAgain: "Please sign in again",
  oneQuestion: "One more question",
  syncing: "Syncing…",
  syncLater: "Will sync when there is a connection",
  syncFailed: "Syncing did not work, it will be tried again",
  syncedToday: (time: string) => `Synced today at ${time}`,
  syncedOn: (date: string) => `Synced on ${date}`,
  signedIn: "Signed in",
  allDevices: "All your devices",
  signInWhy:
    "Sign in on each of your devices with the same email address, and everyone’s progress is the same on all of them. One address is enough for the whole family. There is no password: you get a code by email.",
  email: "Email address",
  sending: "Sending…",
  sendCode: "Send me a code",
  willSync: (names: string) => `This will sync: ${names}.`,
  codeSent: (email: ReactNode): ReactNode => (
    <>We sent a code to {email}. It can take a minute. Look in the spam folder too.</>
  ),
  code: "Code",
  signingIn: "Signing in…",
  signIn: "Sign in",
  newCode: "Send a new code or change the address",
  whoIsHere: "You are signed in. Who are the people on this device?",
  personIs: (name: string) => `${name} on this device is`,
  someoneNew: "Someone new",
  putTogether: "The progress of the same person is put together. Nothing is lost.",
  signedInAs: (email: ReactNode): ReactNode => <>Signed in as {email}.</>,
  syncNow: "Sync now",
  signOut: "Sign out",
  deleteAccount: "Delete the account",
  signOutQuestion:
    "Should the progress stay on this device? It stays in your account either way.",
  signOutKeep: "Sign out and keep it here",
  signOutRemove: "Sign out and remove it from here",
  staySignedIn: "Stay signed in",
  deleteAccountQuestion:
    "Delete the account with everything stored online? Syncing stops on all devices. The progress on each device stays there.",
  keepAccount: "Keep it",
  whatIsStored: "What is stored online?",
  stored:
    "Only if you sign in: your email address, the names and jewels of the people in the app, and which ayat each of them memorized and reviewed, and when. Never your voice. It is used for syncing only.",
  storedWhere: (): ReactNode => (
    <>
      It is stored by <a href="https://supabase.com/privacy">Supabase</a>. The emails with the codes
      are sent by <a href="https://www.mailjet.com/legal/privacy-policy/">Mailjet</a>. First names or
      nicknames are enough. Deleting the account deletes all of it from the app’s database right
      away.
    </>
  ),

  // What can go wrong
  errors: {
    noConnection: "There is no connection. Please try again later.",
    tooOften: "That was too often. Please wait a few minutes and try again.",
    signInAgain: "Please sign in again.",
    later: "That did not work. Please try again later.",
    unknown: "That did not work. Please try again.",
    codeNotSent: "The code could not be sent. Please check the address.",
    wrongCode: "That code is not right, or it is too old.",
    askNewCode: "Please ask for a new code.",
    noSpace: "There is not enough space on this device.",
    notSent:
      "Your newest progress could not be sent, so nothing was removed. Check your connection.",
    cannotPlay: "This device could not play the recitation.",
    damaged: "This recitation is damaged. Please try again later.",
    notDownloaded: "The recitation could not be downloaded. Check your connection.",
    notAllDownloaded: "Not everything could be downloaded. Check your connection.",
    noVoiceFiles: "The voice recognition files could not be downloaded.",
    oldBrowser: "This browser is too old for voice recognition.",
    recognitionStopped: "Voice recognition stopped unexpectedly.",
    needsSecure: "This page needs a secure connection.",
    recitationStopped: "The recitation was stopped.",
    microphoneDenied: "The microphone is not allowed. Allow it for this page, then try again.",
    microphone: (why: string) => `The microphone could not be used: ${why}`,
  },
};
