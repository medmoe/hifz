import Dialog from "./Dialog";
import NumberField from "./NumberField";
import { MAX_REPEATS, VOICES, type Settings } from "./session";
import { SURAHS } from "./surahs";
import { useText } from "./text";

interface Props {
  settings: Settings;
  active: boolean;
  onChange: (part: Partial<Settings>) => void;
  onClose: () => void;
}

export default function SessionDialog({ settings, active, onChange, onClose }: Props) {
  const t = useText();
  const { ayat } = SURAHS[settings.surah - 1];
  return (
    <Dialog title={t.mySession} onClose={onClose}>
      <fieldset className="choice">
        <legend>{t.reciter}</legend>
        {(["both", ...VOICES] as const).map((reciter) => (
          <label key={reciter}>
            <input
              type="radio"
              name="reciter"
              checked={settings.reciter === reciter}
              onChange={() => onChange({ reciter })}
            />
            {reciter === "both" ? t.both : t.voices[reciter]}
          </label>
        ))}
      </fieldset>
      {settings.reciter === "both" && settings.repeats > 1 && (
        <p className="hint">
          {t.fadeHint}
        </p>
      )}
      <NumberField
        label={t.firstAyah}
        value={settings.first}
        max={ayat}
        onChange={(first) => onChange({ first })}
      />
      <NumberField
        label={t.count}
        value={settings.count}
        max={ayat - settings.first + 1}
        onChange={(count) => onChange({ count })}
      />
      <NumberField
        label={t.repeats}
        value={settings.repeats}
        max={MAX_REPEATS}
        onChange={(repeats) => onChange({ repeats })}
      />
      <NumberField
        label={t.each}
        value={settings.each}
        max={MAX_REPEATS}
        onChange={(each) => onChange({ each })}
      />
      <label className="field">
        <span>
          {t.cumulative}
          <small>{t.cumulativeHint}</small>
        </span>
        <input
          type="checkbox"
          checked={settings.cumulative}
          onChange={(e) => onChange({ cumulative: e.target.checked })}
        />
      </label>
      <label className="field">
        <span>
          {t.myTurn}
          <small>{t.myTurnHint}</small>
        </span>
        <input
          type="checkbox"
          checked={settings.silentTurn}
          onChange={(e) => onChange({ silentTurn: e.target.checked })}
        />
      </label>
      {active && (
        <p className="hint">
          {t.changeHint}
        </p>
      )}
    </Dialog>
  );
}
