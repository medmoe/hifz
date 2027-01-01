import Dialog from "./Dialog";
import NumberField from "./NumberField";
import { MAX_REPEATS, VOICE_NAMES, VOICES, type Settings } from "./session";
import { SURAHS } from "./surahs";

interface Props {
  settings: Settings;
  active: boolean;
  onChange: (part: Partial<Settings>) => void;
  onClose: () => void;
}

export default function SessionDialog({ settings, active, onChange, onClose }: Props) {
  const { ayat } = SURAHS[settings.surah - 1];
  return (
    <Dialog title="My session" onClose={onClose}>
      <fieldset className="choice">
        <legend>Reciter</legend>
        {(["both", ...VOICES] as const).map((reciter) => (
          <label key={reciter}>
            <input
              type="radio"
              name="reciter"
              checked={settings.reciter === reciter}
              onChange={() => onChange({ reciter })}
            />
            {reciter === "both" ? "Both" : VOICE_NAMES[reciter]}
          </label>
        ))}
      </fieldset>
      {settings.reciter === "both" && settings.repeats > 1 && (
        <p className="hint">
          Al-Husary gets quieter each time, and the last time you recite in his place.
        </p>
      )}
      <NumberField
        label="First ayah"
        value={settings.first}
        max={ayat}
        onChange={(first) => onChange({ first })}
      />
      <NumberField
        label="Number of ayat"
        value={settings.count}
        max={ayat - settings.first + 1}
        onChange={(count) => onChange({ count })}
      />
      <NumberField
        label="Repeat the range"
        value={settings.repeats}
        max={MAX_REPEATS}
        onChange={(repeats) => onChange({ repeats })}
      />
      <NumberField
        label="Repeat each ayah"
        value={settings.each}
        max={MAX_REPEATS}
        onChange={(each) => onChange({ each })}
      />
      <label className="field">
        <span>
          Cumulative
          <small>1, then 1-2, then 1-2-3</small>
        </span>
        <input
          type="checkbox"
          checked={settings.cumulative}
          onChange={(e) => onChange({ cumulative: e.target.checked })}
        />
      </label>
      <label className="field">
        <span>
          My turn
          <small>Silence after each ayah to recite alone</small>
        </span>
        <input
          type="checkbox"
          checked={settings.silentTurn}
          onChange={(e) => onChange({ silentTurn: e.target.checked })}
        />
      </label>
      {active && (
        <p className="hint">
          New ayat or cumulative mode start over. A new reciter takes over at once. Other changes begin with the next pass.
        </p>
      )}
    </Dialog>
  );
}
