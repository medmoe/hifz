import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import PlayerBar from "./PlayerBar";
import { Player } from "./player";
import {
  currentPerson,
  forgetData,
  loadProfiles,
  progressKey,
  rememberPerson,
  saveProfiles,
  settingsKey,
  type Profile,
  type Profiles,
} from "./profiles";
import ProfilesScreen from "./ProfilesScreen";
import { dueBySurah, loadProgress, saveProgress, type Progress } from "./progress";
import { DEFAULTS, lastAyah, tidy, type Settings } from "./session";
import SurahScreen from "./SurahScreen";
import Treasure from "./Treasure";

const player = new Player(DEFAULTS);

/** The address decides the screen, so the back button and swipe work. */
type Screen = "" | "surah" | "people";

function readScreen(): Screen {
  const hash = location.hash.slice(1);
  return hash === "surah" || hash === "people" ? hash : "";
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

  function update(next: Profiles) {
    setProfiles(next);
    saveProfiles(next);
  }

  function choose(id: string | null) {
    if (id !== personId) player.reset(DEFAULTS);
    setPersonId(id);
    rememberPerson(id);
  }

  if (!person || screen === "people") {
    return (
      <ProfilesScreen
        profiles={profiles}
        onChange={update}
        onRemove={(next, removed) => {
          update(next);
          forgetData(removed);
          if (removed !== personId) return;
          choose(next.list.length === 1 ? next.list[0].id : null);
          replace("");
        }}
        onChoose={(id) => {
          choose(id);
          // When asked on opening, go on to the screen that was opened.
          if (screen === "people") replace("");
        }}
        onBack={person ? () => replace("") : undefined}
      />
    );
  }
  return <Personal key={person.id} profile={person} screen={screen} go={go} />;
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
}

function Personal({ profile, screen, go }: PersonalProps) {
  const progressAt = progressKey(profile.id);
  const settingsAt = settingsKey(profile.id);
  const [settings, setSettings] = useState(() => loadSettings(settingsAt));
  const [progress, setProgress] = useState(() => loadProgress(progressAt));
  const [saved, setSaved] = useState(true);
  const [selected, setSelected] = useState<number | null>(null);
  const [now, refreshNow] = useNow();
  const playback = useSyncExternalStore(player.subscribe, player.getState);
  const due = useMemo(() => dueBySurah(progress, now), [progress, now]);

  // Does nothing to the sound if these are the settings it already has.
  useEffect(() => player.update(settings), [settings]);

  // Another tab may have changed the progress.
  useEffect(() => {
    const onStorage = () => setProgress(loadProgress(progressAt));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [progressAt]);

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
    setProgress(next);
    refreshNow();
    setSaved(saveProgress(progressAt, next));
  }

  function open(surah: number) {
    if (surah !== settings.surah) changeSettings({ surah, first: 1, count: 5 });
    go("surah");
  }

  const busy = playback.status !== "idle" && playback.status !== "finished";
  return (
    <>
      {!saved && (
        <p role="alert" className="alert">
          Your progress could not be saved in this browser. It will be lost when you close the page.
          Private browsing or full storage can cause this.
        </p>
      )}
      {screen === "surah" ? (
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
        />
      )}
      {(screen === "surah" || busy) && (
        <PlayerBar player={player} state={playback} onStart={startSelected} />
      )}
    </>
  );
}
