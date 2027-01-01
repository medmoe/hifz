// The spaces before : ; ? ! and inside « » are no-break spaces (U+00A0).
import type { Settings } from "../session";
import type { Text } from ".";

const SURAHS = `Al-Fatiha, Al-Baqara, Al-Imran, An-Nisa, Al-Ma'ida, Al-An'am, Al-A'raf, Al-Anfal,
At-Tawba, Yunus, Hud, Yusuf, Ar-Ra'd, Ibrahim, Al-Hijr, An-Nahl, Al-Isra, Al-Kahf, Maryam, Ta-Ha,
Al-Anbiya, Al-Hajj, Al-Mu'minun, An-Nur, Al-Furqan, Ash-Shu'ara, An-Naml, Al-Qasas, Al-Ankabut,
Ar-Rum, Luqman, As-Sajda, Al-Ahzab, Saba, Fatir, Ya-Sin, As-Saffat, Sad, Az-Zumar, Ghafir, Fussilat,
Ash-Shura, Az-Zukhruf, Ad-Dukhan, Al-Jathiya, Al-Ahqaf, Muhammad, Al-Fath, Al-Hujurat, Qaf,
Adh-Dhariyat, At-Tur, An-Najm, Al-Qamar, Ar-Rahman, Al-Waqi'a, Al-Hadid, Al-Mujadala, Al-Hashr,
Al-Mumtahana, As-Saff, Al-Jumu'a, Al-Munafiqun, At-Taghabun, At-Talaq, At-Tahrim, Al-Mulk, Al-Qalam,
Al-Haqqa, Al-Ma'arij, Nuh, Al-Jinn, Al-Muzzammil, Al-Muddaththir, Al-Qiyama, Al-Insan, Al-Mursalat,
An-Naba, An-Nazi'at, Abasa, At-Takwir, Al-Infitar, Al-Mutaffifin, Al-Inshiqaq, Al-Buruj, At-Tariq,
Al-A'la, Al-Ghashiya, Al-Fajr, Al-Balad, Ash-Shams, Al-Layl, Ad-Duha, Ash-Sharh, At-Tin, Al-Alaq,
Al-Qadr, Al-Bayyina, Az-Zalzala, Al-Adiyat, Al-Qari'a, At-Takathur, Al-Asr, Al-Humaza, Al-Fil,
Quraysh, Al-Ma'un, Al-Kawthar, Al-Kafirun, An-Nasr, Al-Masad, Al-Ikhlas, Al-Falaq, An-Nas`.split(
  /,\s+/,
);

// In French, 0 takes the singular.
const s = (n: number) => (n < 2 ? "" : "s");
const verses = (n: number) => `${n} verset${s(n)}`;
const range = (first: number, last: number) =>
  first === last ? `verset ${first}` : `versets ${first} à ${last}`;
const voices = { abdul_basit: "Abdul Basit", husary: "Al-Housary" };
const memorized = (n: number) => `${verses(n)} mémorisé${s(n)}`;

const fr: Text = {
  // General
  locale: "fr",
  surah: (surah) => SURAHS[surah - 1],
  ayah: (ayah) => `Verset ${ayah}`,
  voices,
  memorized,
  me: "Moi",
  names: (names) => names.join(", "),
  surahLabel: "Sourate",
  myTreasure: "Mon trésor",
  tryAgain: "Réessayer",
  close: "Fermer",
  notSaved:
    "Ta progression n’a pas pu être enregistrée dans ce navigateur. Elle sera perdue à la fermeture de la page. La navigation privée ou un espace de stockage plein peuvent en être la cause.",
  noText: "Le texte arabe ne s’est pas chargé.",

  // Dashboard
  changePerson: "Changer de personne :",
  updateReady: "Une nouvelle version de l’application est prête.",
  updateNow: "Mettre à jour",
  continue: "Continuer",
  start: "Commencer",
  session: (surah, first, last) => `${surah}, ${range(first, last)}`,
  totalAyat: (n) => (
    <>
      <strong>{n}</strong> verset{s(n)} mémorisé{s(n)}
    </>
  ),
  totalGems: (n) => (
    <>
      <strong>{n}</strong> joyau{n < 2 ? "" : "x"} sur 114 complet{s(n)}
    </>
  ),
  gemsToPolish: "Joyaux à polir",
  polishGems: "Fais briller tes joyaux",
  polishGemsHint: "Ceux-ci ont pris un peu de poussière. Récite-les pour les faire briller.",
  toPolish: (n) => `${verses(n)} à polir`,
  juz: (first, last) => {
    const known: Record<number, string> = { 29: " (Tabarak)", 30: " (Amma)" };
    return `Juz ${first}${last > first ? `-${last}` : ""}${known[first] ?? ""}`;
  },
  gems: (complete, all) => `${complete} joyau${complete < 2 ? "" : "x"} sur ${all}`,
  complete: "Complète",
  of: (n, all) => `${n} sur ${all}`,
  credits: (notice) => (
    <>
      Texte du Coran : <a href="https://tanzil.net">Tanzil Project</a> (Uthmani 1.1,{" "}
      <a href={notice}>texte et mention de copyright</a>). Récitations :{" "}
      <a href="https://everyayah.com">EveryAyah</a>. Minutage des mots adapté de{" "}
      <a href="https://github.com/cpfair/quran-align">quran-align</a> de Colin Fair (
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
    </>
  ),
  usedBefore: "As-tu déjà utilisé Hifz dans le navigateur ?",
  nothingToPaste:
    "Il n’y avait aucune progression à coller. Dans le navigateur, touche « Mettre Hifz sur l’écran d’accueil », puis « Copier ma progression », et reviens ici.",
  paste: "Coller ma progression",

  // Installing
  install: "Mettre Hifz sur l’écran d’accueil",
  installHint: "S’ouvre comme une application, même sans connexion",
  installTitle: "Sur ton écran d’accueil",
  copyFirst: "Ta progression ne suit pas toute seule. Copie-la d’abord :",
  copy: "Copier ma progression",
  copied: "Copié. Ne copie rien d’autre avant la dernière étape.",
  notCopied: "La copie n’a pas marché. Autorise-la quand on te le demande, puis réessaie.",
  tapShare: (icon) => (
    <>Touche le bouton Partager du navigateur {icon}, puis « Sur l’écran d’accueil ».</>
  ),
  tapPaste: "Ouvre Hifz depuis ton écran d’accueil et touche « Coller ma progression ».",
  installAfter:
    "Ensuite, utilise l’application de ton écran d’accueil : chacune garde sa propre progression, sauf si tu te connectes sur les deux.",

  // People
  who: "Qui mémorise ?",
  edit: "Modifier",
  editPerson: (name) => `Modifier ${name}`,
  addPerson: "Ajouter une personne",
  name: "Prénom",
  jewel: "Joyau",
  jewels: ["Rubis", "Ambre", "Émeraude", "Turquoise", "Saphir", "Améthyste", "Rose"],
  save: "Enregistrer",
  deletePerson: "Supprimer cette personne",
  deleteQuestion: (name, count, everywhere) =>
    `Supprimer ${name} et toute sa progression (${memorized(count)})${
      everywhere ? " sur tous tes appareils" : ""
    } ? C’est définitif.`,
  deleteName: (name) => `Supprimer ${name}`,
  keep: "Garder",

  // Progress from a link
  bringTitle: "Amener ta progression ici ?",
  bringHint:
    "Désormais, utilise l’application ici. La progression déjà présente est conservée, et pour chaque verset c’est l’entrée la plus récente qui compte.",
  bringFailed:
    "Ta progression n’a pas pu être enregistrée dans ce navigateur. La navigation privée ou un espace de stockage plein peuvent en être la cause. Elle est toujours en sécurité là d’où elle vient.",
  bring: "L’amener ici",
  noThanks: "Non merci",

  // One surah
  mosaic: (surah, n, all) => `${surah} : ${n} verset${s(n)} sur ${all} mémorisé${s(n)}`,
  tally: (n, all) =>
    n === all
      ? `Les ${all} versets sont mémorisés`
      : `${n} verset${s(n)} sur ${all} mémorisé${s(n)}`,
  ayahLabel: "Verset",
  showPrevious: "Afficher le verset précédent",
  showNext: "Afficher le verset suivant",
  notMemorized: "Pas encore mémorisé",
  timeToPolishAyah: "Mémorisé, à faire briller",
  polishIn: (days) => `Mémorisé, à revoir dans ${days} jour${s(days)}`,
  stillKnow: "Je le sais toujours !",
  know: "Je le sais !",
  notAfterAll: "Finalement, pas mémorisé",
  startHere: "Commencer ici",
  backTo: (ayah) => `Revenir au verset ${ayah}`,
  sessionRange: (first, last) =>
    first === last ? `Verset ${first}` : `Versets ${first} à ${last}`,
  sessionSummary: (session: Settings) =>
    [
      `${session.repeats} fois`,
      session.each > 1 && `chaque verset ${session.each} fois`,
      session.cumulative && "cumulatif",
      session.silentTurn && "avec mon tour",
      session.reciter !== "both" && `${voices[session.reciter]} seul`,
    ]
      .filter(Boolean)
      .join(", "),
  change: "Changer",
  fromMemory: "Réciter de mémoire",
  fromMemoryHint: "Le texte est caché, et les mots apparaissent quand tu les dis",
  ayatToPolish: "Versets à polir",
  timeToPolish: "C’est l’heure de polir",
  timeToPolishHint: "Récite à nouveau ces versets pour les faire briller",

  // My session
  mySession: "Ma séance",
  reciter: "Récitateur",
  both: "Les deux",
  fadeHint:
    "Al-Housary baisse la voix à chaque fois, et la dernière fois tu récites à sa place.",
  firstAyah: "Premier verset",
  count: "Nombre de versets",
  repeats: "Répéter le passage",
  each: "Répéter chaque verset",
  less: (label) => `${label} : moins`,
  more: (label) => `${label} : plus`,
  cumulative: "Cumulatif",
  cumulativeHint: "1, puis 1-2, puis 1-2-3",
  myTurn: "Mon tour",
  myTurnHint: "Un silence après chaque verset pour réciter seul",
  changeHint:
    "De nouveaux versets ou le mode cumulatif font recommencer. Un nouveau récitateur prend le relais aussitôt. Les autres changements commencent au prochain passage.",

  // Listening offline
  offline: "Écouter hors connexion",
  saving: (percent) => `Téléchargement, ${percent} %`,
  savingSurah: (surah, percent) => `Téléchargement de ${surah}, ${percent} %`,
  onDevice: "Sur cet appareil",
  partlyOnDevice: (n, all) => `${n} verset${s(n)} sur ${all} sur cet appareil`,
  saveAyat: "Télécharger ces versets sur cet appareil",
  offlineState: (what, here, all, reciter) =>
    `${what} : ${
      here === all
        ? reciter === "both"
          ? "les deux voix s’écoutent sans connexion."
          : `${voices[reciter]} s’écoute sans connexion.`
        : here
          ? `${here} verset${s(here)} sur ${all} ${here < 2 ? "est" : "sont"} sur cet appareil.`
          : "pas encore sur cet appareil."
    }`,
  keepOpen: "Garde l’application ouverte jusqu’à la fin. Tu peux écouter en attendant.",
  stop: "Arrêter",
  saveOffline: "Télécharger",
  megabytes: (n) => `environ ${n} Mo`,
  remove: "Retirer de cet appareil",
  offlineHint:
    "Les versets que tu écoutes sont aussi conservés. Retirer efface les récitations de cette sourate, jamais ta progression.",

  // Player
  stopped: "Lecture interrompue",
  sessionComplete: "Séance terminée",
  playAgain: "Appuie sur lecture pour recommencer",
  ready: "Prêt",
  pressPlay: "Appuie sur lecture pour écouter",
  loading: "Chargement de la récitation…",
  yourTurn: "À toi : récite seul",
  nowPlaying: (ayah, who) => `Verset ${ayah} · ${who}`,
  pass: (pass, passes) => `Passage ${pass} sur ${passes}`,
  previousAyah: "Verset précédent",
  nextAyah: "Verset suivant",
  play: "Lecture",
  pause: "Pause",
  stopLoading: "Arrêter le chargement",

  // Celebrations
  congratulations: "Macha’Allah !",
  recitedAll: (surah) => (
    <>
      Tu as récité toute la sourate <strong>{surah}</strong> de mémoire !
    </>
  ),
  memorizedAll: (surah) => (
    <>
      Tu as mémorisé toute la sourate <strong>{surah}</strong>. Son joyau est à toi !
    </>
  ),
  opensSoon: "Ton trésor s’ouvre dans un instant.",
  seeTreasure: "Voir mon trésor",

  // Reciting alone
  soloBack: "Retour à la sourate",
  soloRange: (first, last) => `De mémoire, ${range(first, last)}`,
  recitation: "Récitation",
  tryAyah: (ayah) => `Réessayer le verset ${ayah}`,
  reciteAgain: "Réciter encore",
  startReciting: "Commencer à réciter",
  goOn: (ayah) => `Reprendre au verset ${ayah}`,
  wordsOnly:
    "Seuls les mots sont vérifiés, pas les voyelles ni le tajwid : pour cela, récite devant un enseignant. Ta voix reste sur cet appareil et n’est pas enregistrée.",
  voiceCredits: () => (
    <>
      Reconnaissance vocale : <a href="https://github.com/dkaraush/tinyasr">TinyASR</a> (Apache 2.0)
      avec <a href="https://github.com/snakers4/silero-vad">Silero VAD</a> (MIT).
    </>
  ),
  hide: "Le cacher et réessayer",
  show: (ayah) => `Montrer le verset ${ayah}`,
  gettingReady: (percent) => `Préparation ${percent} %`,
  oneMoment: "Un instant…",
  soloFailed: "La reconnaissance vocale s’est arrêtée",
  safe: "Ta progression est en sécurité",
  wordMissing: (ayah) => `Il manque un mot : récite encore une fois le verset ${ayah}`,
  readThenHide: "Lis-le, puis cache-le et récite",
  listening: "Je t’écoute",
  recitedCount: "récités de mémoire",
  soloHint: "Chaque mot apparaît quand il est entendu",
  doneFromMemory: "✓ de mémoire",
  secureTitle: "Encore une étape avant de réciter",
  secureWhy:
    "Les téléphones n’autorisent le microphone qu’à une adresse sécurisée, et celle-ci ne l’est pas. L’application a aussi une adresse sécurisée. Ta progression t’y suit, et reste ici aussi.",
  secureWarning:
    "Le téléphone peut avertir qu’il ne connaît pas le certificat. Il a été créé par ton propre ordinateur, à la maison.",
  secureGo: "Y aller avec ma progression",

  // Account
  account: "Tes joyaux sur tous tes appareils",
  accountInvite: "Tu utilises déjà Hifz sur un autre appareil ?",
  accountInviteHint: "Connecte-toi pour retrouver ta progression ici",
  enterCode: "Saisis ton code",
  signInToSync: "Connecte-toi pour les synchroniser",
  signInAgain: "Reconnecte-toi, s’il te plaît",
  oneQuestion: "Encore une question",
  syncing: "Synchronisation…",
  syncLater: "Synchronisation dès qu’il y aura une connexion",
  syncFailed: "La synchronisation n’a pas marché, un nouvel essai suivra",
  syncedToday: (time) => `Synchronisé aujourd’hui à ${time}`,
  syncedOn: (date) => `Synchronisé le ${date}`,
  signedIn: "Compte connecté",
  allDevices: "Tous tes appareils",
  signInWhy:
    "Connecte-toi sur chacun de tes appareils avec la même adresse e-mail, et la progression de chacun sera la même partout. Une seule adresse suffit pour toute la famille. Il n’y a pas de mot de passe : tu reçois un code par e-mail.",
  email: "Adresse e-mail",
  sending: "Envoi…",
  sendCode: "Envoie-moi un code",
  willSync: (names) => `À synchroniser : ${names}.`,
  codeSent: (email) => (
    <>
      Un code a été envoyé à {email}. Il peut mettre une minute. Regarde aussi dans les courriers
      indésirables.
    </>
  ),
  code: "Code",
  signingIn: "Connexion…",
  signIn: "Se connecter",
  newCode: "Envoyer un nouveau code ou changer l’adresse",
  whoIsHere: "La connexion est faite. Qui sont les personnes sur cet appareil ?",
  personIs: (name) => `Sur cet appareil, ${name} est`,
  someoneNew: "Quelqu’un de nouveau",
  putTogether: "Les progressions d’une même personne sont réunies. Rien n’est perdu.",
  signedInAs: (email) => <>Compte : {email}.</>,
  syncNow: "Synchroniser",
  signOut: "Se déconnecter",
  deleteAccount: "Supprimer le compte",
  signOutQuestion:
    "La progression doit-elle rester sur cet appareil ? Dans tous les cas, elle reste dans ton compte.",
  signOutKeep: "Se déconnecter et la garder ici",
  signOutRemove: "Se déconnecter et la retirer d’ici",
  staySignedIn: "Rester connecté",
  deleteAccountQuestion:
    "Supprimer le compte et tout ce qui est stocké en ligne ? La synchronisation s’arrête sur tous les appareils. La progression présente sur chaque appareil y reste.",
  keepAccount: "Le garder",
  whatIsStored: "Qu’est-ce qui est stocké en ligne ?",
  stored:
    "Seulement si tu te connectes : ton adresse e-mail, les prénoms et joyaux des personnes dans l’application, et quels versets chacune a mémorisés et revus, et quand. Jamais ta voix. Ces données servent uniquement à la synchronisation.",
  storedWhere: () => (
    <>
      Elles sont stockées par <a href="https://supabase.com/privacy">Supabase</a>. Les e-mails avec
      les codes sont envoyés par{" "}
      <a href="https://www.mailjet.com/legal/privacy-policy/">Mailjet</a>. Des prénoms ou des surnoms
      suffisent. Supprimer le compte efface aussitôt le tout de la base de données de l’application.
    </>
  ),

  // What can go wrong
  errors: {
    noConnection: "Il n’y a pas de connexion. Réessaie plus tard.",
    tooOften: "Trop d’essais. Attends quelques minutes et réessaie.",
    signInAgain: "Reconnecte-toi, s’il te plaît.",
    later: "Cela n’a pas marché. Réessaie plus tard.",
    unknown: "Cela n’a pas marché. Réessaie.",
    codeNotSent: "Le code n’a pas pu être envoyé. Vérifie l’adresse.",
    wrongCode: "Ce code n’est pas le bon, ou il est trop ancien.",
    askNewCode: "Demande un nouveau code.",
    noSpace: "Il n’y a pas assez de place sur cet appareil.",
    notSent:
      "Ta progression la plus récente n’a pas pu être envoyée, donc rien n’a été retiré. Vérifie ta connexion.",
    cannotPlay: "Cet appareil n’a pas pu lire la récitation.",
    damaged: "Cette récitation est abîmée. Réessaie plus tard.",
    notDownloaded: "La récitation n’a pas pu être téléchargée. Vérifie ta connexion.",
    notAllDownloaded: "Tout n’a pas pu être téléchargé. Vérifie ta connexion.",
    noVoiceFiles: "Les fichiers de reconnaissance vocale n’ont pas pu être téléchargés.",
    oldBrowser: "Ce navigateur est trop ancien pour la reconnaissance vocale.",
    recognitionStopped: "La reconnaissance vocale s’est arrêtée de façon inattendue.",
    needsSecure: "Cette page a besoin d’une connexion sécurisée.",
    recitationStopped: "La récitation a été arrêtée.",
    microphoneDenied: "Le microphone n’est pas autorisé. Autorise-le pour cette page, puis réessaie.",
    microphone: (why) => `Le microphone n’a pas pu être utilisé : ${why}`,
  },
};
export default fr;
