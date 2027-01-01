import Icon from "./Icon";
import { language, LANGUAGES, setLanguage, type Language } from "./language";
import { useStore } from "./store";

/** A globe, so that it can be found in any language. */
export default function LanguagePicker({ onChange }: { onChange?: () => void }) {
  return (
    <span className="language">
      <Icon name="globe" />
      <select
        aria-label="Language, langue, اللغة"
        value={useStore(language)}
        onChange={(e) => {
          setLanguage(e.target.value as Language);
          onChange?.();
        }}
      >
        {Object.entries(LANGUAGES).map(([key, name]) => (
          <option key={key} value={key} lang={key}>
            {name}
          </option>
        ))}
      </select>
    </span>
  );
}
