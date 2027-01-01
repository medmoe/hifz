import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { bringIn, readCarried, type Carried } from "./carry";
import CarryScreen from "./CarryScreen";
import PlayerBar from "./PlayerBar";
import { Player } from "./player";
import {
  currentPerson,
  forgetData,
  loadProfiles,
  progressKey,
  rememberPerson,
  renameUnused,
  saveProfiles,
  settingsKey,
  type Profile,
  type Profiles,
} from "./profiles";
import ProfilesScreen from "./ProfilesScreen";
import {
  ayahKey,
  dueBySurah,
  loadProgress,
  saveProgress,
  withRecited,
  type Progress,
} from "./progress";
import { DEFAULTS, lastAyah, tidy, wholeSurah, type Settings } from "./session";
import { createListener } from "./solo/listener";
import SoloScreen from "./solo/SoloScreen";
import SurahScreen from "./SurahScreen";
import { onNews, personRemoved, sendEverything, syncSoon } from "./sync";
import { useText } from "./text";
import Treasure from "./Treasure";

const player = new Player(DEFAULTS);

/** The address decides the screen, so the back button and swipe work. */
type Screen = "" | "surah" | "solo" | "people";
const SCREENS: string[] = ["surah", "solo", "people"] satisfies Screen[];

function readScreen(): Screen {
  const hash = location.hash.slice(1);
  return SCREENS.includes(hash) ? (hash as Screen) : "";
}

function useScreen() {
  const [screen, setScreen] = useState<Screen>(readScreen);
  useEffect(() => {
    const onHash = () => {
      setScreen(readScreen());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return {
    screen,
    go: (next: Screen) => void (location.hash = next),
    /** Like go, but the back button skips the screen being left. */
    replace: (next: Screen) => location.replace(`#${next}`),
  };
}

export default function App() {
  const [profiles, setProfiles] = useState(loadProfiles);
  // Null until someone is chosen. On a shared device the app asks first, so
  // nobody adds to someone else's treasure.
  const [personId, setPersonId] = useState(() => currentPerson(profiles));
  const { screen, go, replace } = useScreen();
  const person = profiles.list.find((p) => p.id === personId);
  const [carried, setCarried] = useState(() => readCarried(location.hash));
  const [carryFailed, setCarryFailed] = useState(false);

  function update(next: Profiles) {
    setProfiles(next);
    saveProfiles(next);
    syncSoon();
  }

  // People can be added, renamed or deleted on another device, or in another tab.
  useEffect(() => {
    const refresh = () => {
      const next = loadProfiles();
      setProfiles(next);
      if (!next.list.some((p) => p.id === personId)) choose(currentPerson(next));
    };
    window.addEventListener("storage", refresh);
    const stop = onNews(refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      stop();
    };
  });

  const onLanguage = () => update(renameUnused(profiles));

  function choose(id: string | null) {
    if (id !== personId) player.reset(DEFAULTS);
    setPersonId(id);
    rememberPerson(id);
  }

  if (carried) {
    const leave = () => {
      setCarried(null);
      // Also takes the progress out of the address and the browser history.
      history.replaceState(null, "", location.pathname);
    };
    return (
      <CarryScreen
        carried={carried}
        failed={carryFailed}
        onAccept={() => {
          if (!bringIn(carried)) return setCarryFailed(true);
          const next = loadProfiles();
          setProfiles(next);
          choose(currentPerson(next));
          sendEverything();
          syncSoon();
          leave();
        }}
        onDecline={leave}
      />
    );
  }
  if (!person || screen === "people") {
    return (
      <ProfilesScreen
        profiles={profiles}
        onChange={update}
        onRemove={(next, removed) => {
          update(next);
          forgetData(removed);
          personRemoved(removed);
          if (removed !== personId) return;
          choose(next.list.length === 1 ? next.list[0].id : null);
          replace("");
        }}
        onChoose={(id) => {
          choose(id);
          // When asked on opening, go on to the screen that was opened.
          if (screen === "people") replace("");
        }}
        onLanguage={onLanguage}
        onBack={person ? () => replace("") : undefined}
      />
    );
  }
  return (
    <Personal
      key={person.id}
      profile={person}
      screen={screen}
      go={go}
      onLanguage={onLanguage}
      onBring={setCarried}
    />
  );
}

function loadSettings(key: string): Settings {
  try {
    const stored = localStorage.getItem(key);
    return stored ? tidy(JSON.parse(stored)) : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

/** The time, refreshed when the app is reopened, so tiles fade on the right day. */
function useNow(): [number, () => void] {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => void (!document.hidden && setNow(Date.now()));
    const timer = setInterval(refresh, 60 * 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return [now, () => setNow(Date.now())];
}

interface PersonalProps {
  profile: Profile;
  screen: Screen;
  go: (screen: Screen) => void;
  onLanguage: () => void;
  onBring: (carried: Carried) => void;
}

function Personal({ profile, screen, go, onLanguage, onBring }: PersonalProps) {
  const t = useText();
  const progressAt = progressKey(profile.id);
  const settingsAt = settingsKey(profile.id);
  const [settings, setSettings] = useState(() => loadSettings(settingsAt));
  const [progress, setProgress] = useState(() => loadProgress(progressAt));
  const latestProgress = useRef(progress); // also right between two renderings
  const [saved, setSaved] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [now, refreshNow] = useNow();
  const playback = useSyncExternalStore(player.subscribe, player.getState);
  const due = useMemo(() => dueBySurah(progress, now), [progress, now]);

  // Does nothing to the sound if these are the settings it already has.
  useEffect(() => player.update(settings), [settings]);

  // Another tab or device may have changed the progress.
  useEffect(() => {
    const onStorage = () => setProgress((latestProgress.current = loadProgress(progressAt)));
    window.addEventListener("storage", onStorage);
    const stop = onNews(onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      stop();
    };
  }, [progressAt]);

  // The microphone must not hear the reciter.
  useEffect(() => {
    if (screen === "solo") player.pause();
  }, [screen]);

  const inRange = (ayah: number) => ayah >= settings.first && ayah <= lastAyah(settings);
  const playing = playback.status === "playing" ? playback.segment?.step.ayah : undefined;

  // Once the recitation has arrived at the chosen ayah, follow it again.
  useEffect(() => {
    if (playing !== undefined && playing === selected) setSelected(null);
  }, [playing, selected]);

  /** Choosing an ayah takes the reciter along. Outside the range he stops. */
  function select(ayah: number | null) {
    setSelected(ayah);
    if (ayah === null || (playback.status !== "playing" && playback.status !== "loading")) return;
    if (inRange(ayah)) player.playAyah(ayah);
    else player.pause();
  }

  /** Play begins at the ayah on screen, if it is part of the session. */
  function startSelected(): boolean {
    const ayah = screen === "surah" ? selected : null;
    if (ayah !== null && inRange(ayah)) {
      player.playAyah(ayah);
      return true;
    }
    setSelected(null);
    return false;
  }

  function changeSettings(part: Partial<Settings>) {
    const next = tidy({ ...settings, ...part });
    if (["surah", "first", "count", "cumulative"].some((k) => k in part)) setSelected(null);
    setSettings(next);
    try {
      localStorage.setItem(settingsAt, JSON.stringify(next));
    } catch {
      // Only the convenience of remembering the selection is lost.
    }
  }

  function changeProgress(next: Progress) {
    latestProgress.current = next;
    setProgress(next);
    refreshNow();
    setSaved(saveProgress(progressAt, next));
    syncSoon();
  }

  function open(surah: number) {
    if (surah !== settings.surah) changeSettings(wholeSurah(surah));
    go("surah");
  }

  const busy = playback.status !== "idle" && playback.status !== "finished";
  return (
    <>
      {!saved && (
        <p role="alert" className="alert">
          {t.notSaved}
        </p>
      )}
      {screen === "solo" ? (
        <SoloScreen
          settings={settings}
          progress={progress}
          now={now}
          createListener={createListener}
          onRecited={(ayat) => {
            const keys = ayat.map((ayah) => ayahKey(settings.surah, ayah));
            changeProgress(withRecited(latestProgress.current, keys, Date.now()));
          }}
          onBack={() => go("surah")}
          onHome={() => go("")}
        />
      ) : screen === "surah" ? (
        <SurahScreen
          settings={settings}
          progress={progress}
          now={now}
          due={due.get(settings.surah) ?? []}
          player={player}
          playback={playback}
          selected={selected}
          onSelect={select}
          onSettings={changeSettings}
          onProgress={changeProgress}
          onSolo={() => go("solo")}
          onHome={() => go("")}
        />
      ) : (
        <Treasure
          profile={profile}
          settings={settings}
          progress={progress}
          due={due}
          onOpen={open}
          onReview={(surah) => {
            const first = due.get(surah)![0];
            if (surah === settings.surah) setSelected(first);
            else changeSettings({ surah, first, count: 1 });
            go("surah");
          }}
          onContinue={() => go("surah")}
          onProfiles={() => go("people")}
          onLanguage={onLanguage}
          onBring={onBring}
        />
      )}
      {(screen === "surah" || (busy && screen !== "solo")) && (
        <PlayerBar player={player} state={playback} onStart={startSelected} />
      )}
    </>
  );
}
