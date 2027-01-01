import { useState } from "react";
import { onlyDigits } from "./digits";
import { useText } from "./text";

interface Props {
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
}

export default function NumberField({ label, value, min = 1, max, onChange }: Props) {
  const t = useText();
  // While typing, the text may be empty or out of range; it settles on leaving.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const typed = Number.parseInt(draft ?? "", 10);
    if (!Number.isNaN(typed)) onChange(Math.min(max, Math.max(min, typed)));
    setDraft(null);
  }

  return (
    <div className="field">
      <span>{label}</span>
      <div className="stepper">
        <button
          aria-label={t.less(label)}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <input
          aria-label={label}
          inputMode="numeric"
          value={draft ?? value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(onlyDigits(e.target.value))}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button
          aria-label={t.more(label)}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
