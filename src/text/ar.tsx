// Numbers are written 1, 2, 3, as in the number fields. Names typed by the user
// can be in Latin letters, so they are kept apart from the text around them.
import type { Settings } from "../session";
import { SURAHS } from "../surahs";
import type { Text } from ".";

const apart = (name: string) => `\u2068${name}\u2069`;
const HIFZ = apart("Hifz"); // as under the icon on the Home Screen

const rules = new Intl.PluralRules("ar");
/** Arabic has a form for one, for two, for 3 to 10 and for the rest. */
function counted(n: number, one: string, two: string, few: string, many: string) {
  const form = rules.select(n);
  return form === "one" ? one : form === "two" ? two : `${n} ${form === "few" ? few : many}`;
}
const ayat = (n: number) => counted(n, "آية واحدة", "آيتان", "آيات", "آية");
const times = (n: number) => counted(n, "مرة واحدة", "مرتين", "مرات", "مرة");
const range = (first: number, last: number) =>
  first === last ? `الآية ${first}` : `الآيات من ${first} إلى ${last}`;
const voices = { abdul_basit: "عبد الباسط", husary: "الحصري" };
const memorized = (n: number) => `الآيات المحفوظة: ${n}`;
const surah = (number: number) => SURAHS[number - 1].arabic;

const ar: Text = {
  // General
  locale: "ar-u-nu-latn",
  surah,
  ayah: (ayah) => `الآية ${ayah}`,
  voices,
  memorized,
  me: "أنا",
  names: (names) => names.map(apart).join("، "),
  surahLabel: "السورة",
  myTreasure: "كنزي",
  tryAgain: "حاول مرة أخرى",
  close: "إغلاق",
  notSaved:
    "تعذّر تخزين تقدّمك في هذا المتصفح، وسيضيع عند إغلاق الصفحة. قد يكون السبب التصفح الخاص أو امتلاء مساحة التخزين.",
  noText: "تعذّر تحميل النص القرآني.",

  // Dashboard
  changePerson: "تغيير الشخص:",
  updateReady: "نسخة جديدة من التطبيق جاهزة.",
  updateNow: "حدّث الآن",
  continue: "متابعة",
  start: "ابدأ",
  session: (name, first, last) => `سورة ${name}، ${range(first, last)}`,
  totalAyat: (n) => (
    <>
      الآيات المحفوظة: <strong>{n}</strong>
    </>
  ),
  totalGems: (n) => (
    <>
      الجواهر المكتملة: <strong>{n}</strong> من 114
    </>
  ),
  gemsToPolish: "جواهر تحتاج إلى تلميع",
  polishGems: "لمّع جواهرك",
  polishGemsHint: "تجمّع على هذه الجواهر بعض الغبار. اتلُ آياتها لتعود إليها لمعتها.",
  toPolish: (n) => `للمراجعة: ${ayat(n)}`,
  juz: (first, last) => {
    const known: Record<number, string> = { 29: " (تبارك)", 30: " (عمّ)" };
    return last > first ? `الجزءان ${first} و${last}` : `الجزء ${first}${known[first] ?? ""}`;
  },
  gems: (complete, all) => `اكتمل ${complete} من ${all}`,
  complete: "مكتملة",
  of: (n, all) => `${n} من ${all}`,
  credits: (notice) => (
    <>
      نص القرآن: <a href="https://tanzil.net">مشروع تنزيل</a> (الرسم العثماني 1.1،{" "}
      <a href={notice}>النص وإشعار حقوق النشر</a>). التلاوات:{" "}
      <a href="https://everyayah.com">EveryAyah</a>. توقيت الكلمات محوَّل من{" "}
      <a href="https://github.com/cpfair/quran-align">quran-align</a> من إعداد Colin Fair (
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
    </>
  ),
  usedBefore: `هل استخدمت ${HIFZ} في المتصفح من قبل؟`,
  nothingToPaste: `لا يوجد تقدّم للصقه. في المتصفح، اضغط على «أضف ${HIFZ} إلى الشاشة الرئيسية»، ثم «انسخ تقدّمي»، وعُد إلى هنا.`,
  paste: "الصق تقدّمي",

  // Installing
  install: `أضف ${HIFZ} إلى الشاشة الرئيسية`,
  installHint: "يفتح كأي تطبيق، حتى دون اتصال بالإنترنت",
  installTitle: "على شاشتك الرئيسية",
  copyFirst: "تقدّمك لا ينتقل وحده. انسخه أولًا:",
  copy: "انسخ تقدّمي",
  copied: "تم النسخ. لا تنسخ شيئًا آخر قبل الخطوة الأخيرة.",
  notCopied: "لم ينجح النسخ. اسمح به عندما يُطلب منك، ثم حاول مرة أخرى.",
  tapShare: (icon) => (
    <>اضغط على زر المشاركة في المتصفح {icon}، ثم «إضافة إلى الشاشة الرئيسية».</>
  ),
  tapPaste: `افتح ${HIFZ} من شاشتك الرئيسية واضغط على «الصق تقدّمي».`,
  installAfter:
    "بعد ذلك استخدم التطبيق من شاشتك الرئيسية: لكلٍّ منهما تقدّمه الخاص، إلا إذا سجّلت الدخول في كليهما.",

  // People
  who: "من الذي يحفظ؟",
  edit: "تعديل",
  editPerson: (name) => `تعديل ${apart(name)}`,
  addPerson: "إضافة شخص",
  name: "الاسم",
  jewel: "الجوهرة",
  jewels: ["ياقوت", "كهرمان", "زمرد", "فيروز", "ياقوت أزرق", "جمشت", "وردي"],
  save: "تم", // the usual word, حفظ, also means memorizing
  deletePerson: "حذف هذا الشخص",
  deleteQuestion: (name, count, everywhere) =>
    `هل تريد حذف ${apart(name)} وكل تقدّمه (${memorized(count)})${
      everywhere ? " من جميع أجهزتك" : ""
    }؟ لا يمكن التراجع عن ذلك.`,
  deleteName: (name) => `حذف ${apart(name)}`,
  keep: "إبقاء",

  // Progress from a link
  bringTitle: "هل تريد نقل تقدّمك إلى هنا؟",
  bringHint:
    "من الآن فصاعدًا استخدم التطبيق هنا. يبقى التقدّم الموجود هنا، ولكل آية يُعتمد أحدث تسجيل.",
  bringFailed:
    "تعذّر تخزين تقدّمك في هذا المتصفح. قد يكون السبب التصفح الخاص أو امتلاء مساحة التخزين. ما زال تقدّمك محفوظًا في مكانه الأصلي.",
  bring: "انقله إلى هنا",
  noThanks: "لا، شكرًا",

  // One surah
  mosaic: (name, n, all) => `سورة ${name}: الآيات المحفوظة ${n} من ${all}`,
  tally: (n, all) =>
    n === all ? `حُفظت جميع الآيات (${all})` : `الآيات المحفوظة: ${n} من ${all}`,
  ayahLabel: "الآية",
  showPrevious: "عرض الآية السابقة",
  showNext: "عرض الآية التالية",
  notMemorized: "لم تُحفظ بعد",
  timeToPolishAyah: "محفوظة، حان وقت مراجعتها",
  polishIn: (days) =>
    `محفوظة، تُراجَع بعد ${counted(days, "يوم واحد", "يومين", "أيام", "يومًا")}`,
  stillKnow: "ما زلت أحفظها!",
  know: "حفظتها!",
  notAfterAll: "لم أحفظها بعد",
  startHere: "ابدأ من هنا",
  backTo: (ayah) => `العودة إلى الآية ${ayah}`,
  sessionRange: range,
  sessionSummary: (s: Settings) =>
    [
      times(s.repeats),
      s.each > 1 && `كل آية ${times(s.each)}`,
      s.cumulative && "تراكمي",
      s.silentTurn && "مع دوري",
      s.reciter !== "both" && `${voices[s.reciter]} فقط`,
    ]
      .filter(Boolean)
      .join("، "),
  change: "تغيير",
  fromMemory: "التسميع من الذاكرة",
  fromMemoryHint: "النص مخفي، وتظهر الكلمات عندما تنطقها",
  ayatToPolish: "آيات للمراجعة",
  timeToPolish: "حان وقت المراجعة",
  timeToPolishHint: "اتلُ هذه الآيات مرة أخرى لتعود إليها لمعتها",

  // My session
  mySession: "جلستي",
  reciter: "القارئ",
  both: "كلاهما",
  fadeHint: "ينخفض صوت الحصري في كل مرة، وفي المرة الأخيرة تتلو أنت مكانه.",
  firstAyah: "الآية الأولى",
  count: "عدد الآيات",
  repeats: "تكرار المقطع",
  each: "تكرار كل آية",
  less: (label) => `${label}: أقل`,
  more: (label) => `${label}: أكثر`,
  cumulative: "تراكمي",
  cumulativeHint: "الآية 1، ثم من 1 إلى 2، ثم من 1 إلى 3",
  myTurn: "دوري",
  myTurnHint: "صمت بعد كل آية لتتلوها وحدك",
  changeHint:
    "تغيير الآيات أو الوضع التراكمي يبدأ من جديد. القارئ الجديد يبدأ فورًا. التغييرات الأخرى تبدأ مع الدورة التالية.",

  // Listening offline
  offline: "الاستماع دون اتصال",
  saving: (percent) => `جارٍ التنزيل، ${percent}%`,
  savingSurah: (name, percent) => `جارٍ تنزيل سورة ${name}، ${percent}%`,
  onDevice: "على هذا الجهاز",
  partlyOnDevice: (n, all) => `الآيات على هذا الجهاز: ${n} من ${all}`,
  saveAyat: "نزّل هذه الآيات على هذا الجهاز",
  offlineState: (what, here, all, reciter) =>
    `${what}: ${
      here === all
        ? reciter === "both"
          ? "يمكن الاستماع إلى القارئين دون اتصال."
          : `يمكن الاستماع إلى ${voices[reciter]} دون اتصال.`
        : here
          ? `على هذا الجهاز ${here} من ${all}.`
          : "ليست على هذا الجهاز بعد."
    }`,
  keepOpen: "أبقِ التطبيق مفتوحًا حتى ينتهي التنزيل. يمكنك الاستماع في هذه الأثناء.",
  stop: "إيقاف",
  saveOffline: "تنزيل",
  megabytes: (n) => `حوالي ${n} ميغابايت`,
  remove: "إزالة من هذا الجهاز",
  offlineHint:
    "الآيات التي تستمع إليها تبقى على الجهاز أيضًا. الإزالة تحذف تلاوات هذه السورة، ولا تمس تقدّمك أبدًا.",

  // Player
  stopped: "توقف التشغيل",
  sessionComplete: "انتهت الجلسة",
  playAgain: "اضغط على زر التشغيل للإعادة",
  ready: "جاهز",
  pressPlay: "اضغط على زر التشغيل للاستماع",
  loading: "جارٍ تحميل التلاوة…",
  yourTurn: "دورك: اتلُ وحدك",
  nowPlaying: (ayah, who) => `الآية ${ayah} · ${who}`,
  pass: (pass, passes) => `الدورة ${pass} من ${passes}`,
  previousAyah: "الآية السابقة",
  nextAyah: "الآية التالية",
  play: "تشغيل",
  pause: "إيقاف مؤقت",
  stopLoading: "إيقاف التحميل",

  // Celebrations
  congratulations: "ما شاء الله!",
  recitedAll: (name) => (
    <>
      تلوت سورة <strong>{name}</strong> كاملة من الذاكرة!
    </>
  ),
  memorizedAll: (name) => (
    <>
      حفظت سورة <strong>{name}</strong> كاملة. جوهرتها لك!
    </>
  ),
  opensSoon: "سيُفتح كنزك بعد لحظات.",
  seeTreasure: "شاهد كنزي",

  // Reciting alone
  soloBack: "العودة إلى السورة",
  soloRange: (first, last) => `من الذاكرة، ${range(first, last)}`,
  recitation: "التلاوة",
  tryAyah: (ayah) => `أعد محاولة الآية ${ayah}`,
  reciteAgain: "اتلُ مرة أخرى",
  startReciting: "ابدأ التلاوة",
  goOn: (ayah) => `تابع من الآية ${ayah}`,
  wordsOnly:
    "يتحقق التطبيق من الكلمات فقط، لا من التشكيل ولا من أحكام التجويد: لذلك اتلُ على معلّم. يبقى صوتك على هذا الجهاز ولا يُسجَّل.",
  voiceCredits: () => (
    <>
      التعرف على الصوت: <a href="https://github.com/dkaraush/tinyasr">TinyASR</a>{" "}
      <bdi>(Apache 2.0)</bdi> مع <a href="https://github.com/snakers4/silero-vad">Silero VAD</a>{" "}
      <bdi>(MIT)</bdi>.
    </>
  ),
  hide: "أخفِها وحاول مرة أخرى",
  show: (ayah) => `أظهر الآية ${ayah}`,
  gettingReady: (percent) => `جارٍ التحضير ${percent}%`,
  oneMoment: "لحظة…",
  soloFailed: "توقف التعرف على الصوت",
  safe: "تقدّمك في أمان",
  wordMissing: (ayah) => `هناك كلمة ناقصة: اتلُ الآية ${ayah} مرة أخرى`,
  readThenHide: "اقرأها، ثم أخفِها واتلُها",
  listening: "أنا أستمع إليك",
  recitedCount: "تُليت من الذاكرة",
  soloHint: "تظهر كل كلمة عند سماعها",
  doneFromMemory: "✓ من الذاكرة",
  secureTitle: "خطوة واحدة قبل التلاوة",
  secureWhy:
    "لا تسمح الهواتف باستخدام الميكروفون إلا في عنوان آمن، وهذا العنوان ليس كذلك. للتطبيق عنوان آمن أيضًا. ينتقل تقدّمك معك، ويبقى هنا كذلك.",
  secureWarning:
    "قد ينبّهك الهاتف إلى أنه لا يعرف الشهادة. لقد أنشأها حاسوبك في المنزل.",
  secureGo: "انتقل إليه مع تقدّمي",

  // Account
  account: "جواهرك على جميع أجهزتك",
  accountInvite: `هل تستخدم ${HIFZ} على جهاز آخر؟`,
  accountInviteHint: "سجّل الدخول لنقل تقدّمك إلى هنا",
  enterCode: "أدخل الرمز",
  signInToSync: "سجّل الدخول لمزامنتها",
  signInAgain: "يُرجى تسجيل الدخول مرة أخرى",
  oneQuestion: "بقي سؤال واحد",
  syncing: "جارٍ المزامنة…",
  syncLater: "ستتم المزامنة عند توفر اتصال",
  syncFailed: "لم تنجح المزامنة، وستُعاد المحاولة",
  syncedToday: (time) => `تمت المزامنة اليوم في ${time}`,
  syncedOn: (date) => `تمت المزامنة في ${date}`,
  signedIn: "تم تسجيل الدخول",
  allDevices: "جميع أجهزتك",
  signInWhy:
    "سجّل الدخول على كل جهاز من أجهزتك بالبريد الإلكتروني نفسه، فيكون تقدّم الجميع واحدًا عليها كلها. يكفي عنوان واحد للعائلة كلها. لا توجد كلمة مرور: يصلك رمز بالبريد الإلكتروني.",
  email: "البريد الإلكتروني",
  sending: "جارٍ الإرسال…",
  sendCode: "أرسل لي رمزًا",
  willSync: (names) => `ستتم مزامنة: ${names}.`,
  codeSent: (email) => (
    <>
      أرسلنا رمزًا إلى {email}. قد يستغرق وصوله دقيقة. ابحث عنه في مجلد الرسائل غير المرغوب فيها
      أيضًا.
    </>
  ),
  code: "الرمز",
  signingIn: "جارٍ تسجيل الدخول…",
  signIn: "تسجيل الدخول",
  newCode: "إرسال رمز جديد أو تغيير العنوان",
  whoIsHere: "تم تسجيل الدخول. من هم الأشخاص على هذا الجهاز؟",
  personIs: (name) => `${apart(name)} على هذا الجهاز هو`,
  someoneNew: "شخص جديد",
  putTogether: "يُجمع تقدّم الشخص نفسه معًا، ولا يضيع شيء.",
  signedInAs: (email) => <>الحساب: {email}</>,
  syncNow: "زامن الآن",
  signOut: "تسجيل الخروج",
  deleteAccount: "حذف الحساب",
  signOutQuestion: "هل يبقى التقدّم على هذا الجهاز؟ سيبقى في حسابك في كل الأحوال.",
  signOutKeep: "تسجيل الخروج وإبقاؤه هنا",
  signOutRemove: "تسجيل الخروج وإزالته من هنا",
  staySignedIn: "عدم تسجيل الخروج",
  deleteAccountQuestion:
    "هل تريد حذف الحساب وكل ما هو مخزّن على الإنترنت؟ ستتوقف المزامنة على جميع الأجهزة، ويبقى على كل جهاز ما فيه من تقدّم.",
  keepAccount: "إبقاء الحساب",
  whatIsStored: "ما الذي يُخزَّن على الإنترنت؟",
  stored:
    "فقط إذا سجّلت الدخول: بريدك الإلكتروني، وأسماء الأشخاص في التطبيق وجواهرهم، والآيات التي حفظها كل منهم وراجعها، ومتى. لا يُخزَّن صوتك أبدًا. وتُستخدم هذه البيانات للمزامنة فقط.",
  storedWhere: () => (
    <>
      تُخزَّن البيانات لدى <a href="https://supabase.com/privacy">Supabase</a>، وتُرسَل رسائل الرموز
      عبر <a href="https://www.mailjet.com/legal/privacy-policy/">Mailjet</a>. تكفي الأسماء الأولى أو
      الألقاب. حذف الحساب يحذفها كلها من قاعدة بيانات التطبيق فورًا.
    </>
  ),

  // What can go wrong
  errors: {
    noConnection: "لا يوجد اتصال بالإنترنت. حاول لاحقًا.",
    tooOften: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.",
    signInAgain: "يُرجى تسجيل الدخول مرة أخرى.",
    later: "لم ينجح ذلك. حاول لاحقًا.",
    unknown: "لم ينجح ذلك. حاول مرة أخرى.",
    codeNotSent: "تعذّر إرسال الرمز. تحقق من العنوان.",
    wrongCode: "هذا الرمز غير صحيح، أو انتهت صلاحيته.",
    askNewCode: "اطلب رمزًا جديدًا.",
    noSpace: "لا توجد مساحة كافية على هذا الجهاز.",
    notSent: "تعذّر إرسال أحدث تقدّمك، لذلك لم يُحذف شيء. تحقق من اتصالك.",
    cannotPlay: "تعذّر على هذا الجهاز تشغيل التلاوة.",
    damaged: "ملف هذه التلاوة تالف. حاول لاحقًا.",
    notDownloaded: "تعذّر تنزيل التلاوة. تحقق من اتصالك.",
    notAllDownloaded: "تعذّر تنزيل بعض الملفات. تحقق من اتصالك.",
    noVoiceFiles: "تعذّر تنزيل ملفات التعرف على الصوت.",
    oldBrowser: "هذا المتصفح قديم ولا يدعم التعرف على الصوت.",
    recognitionStopped: "توقف التعرف على الصوت بشكل غير متوقع.",
    needsSecure: "تحتاج هذه الصفحة إلى اتصال آمن.",
    recitationStopped: "أُوقفت التلاوة.",
    microphoneDenied: "الميكروفون غير مسموح به. اسمح به لهذه الصفحة، ثم حاول مرة أخرى.",
    microphone: (why) => `تعذّر استخدام الميكروفون: ${apart(why)}`,
  },
};
export default ar;
