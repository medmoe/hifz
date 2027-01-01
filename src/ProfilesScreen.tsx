import { useState, type FormEvent } from "react";
import Dialog from "./Dialog";
import { Avatar } from "./Gem";
import { JEWELS } from "./gems";
import Icon from "./Icon";
import { css } from "./mosaic";
import { addProfile, editProfile, progressKey, removeProfile, type Profile, type Profiles } from "./profiles";
import { loadProgress } from "./progress";
import LanguagePicker from "./LanguagePicker";
import { useStore } from "./store";
import { syncState } from "./sync";
import { useText } from "./text";

interface Props {
  profiles: Profiles;
  onChange: (next: Profiles) => void;
  onRemove: (next: Profiles, removed: string) => void;
  onChoose: (id: string) => void;
  onLanguage: () => void;
  onBack?: () => void; // absent when someone has to be chosen first
}

const memorizedBy = (id: string) =>
  Object.values(loadProgress(progressKey(id))).filter((r) => r.memorized).length;

export default function ProfilesScreen({ profiles, onChange, onRemove, onChoose, onLanguage, onBack }: Props) {
  const t = useText();
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  return (
    <main className="people">
      <header className="top">
        {onBack && (
          <button className="round" aria-label={t.myTreasure} onClick={onBack}>
            <Icon name="left" />
          </button>
        )}
        <h1>{t.who}</h1>
        <LanguagePicker onChange={onLanguage} />
      </header>
      <ul>
        {profiles.list.map((profile) => (
          <li key={profile.id}>
            <button className="person" onClick={() => onChoose(profile.id)}>
              <Avatar name={profile.name} color={profile.color} />
              <span>
                <bdi>{profile.name}</bdi>
                <small>{t.memorized(memorizedBy(profile.id))}</small>
              </span>
            </button>
            <button aria-label={t.editPerson(profile.name)} onClick={() => setEditing(profile)}>
              {t.edit}
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => setEditing("new")}>{t.addPerson}</button>

      {editing && (
        <ProfileDialog
          profile={editing === "new" ? null : editing}
          suggested={profiles.list.length % JEWELS.length}
          removable={profiles.list.length > 1}
          onClose={() => setEditing(null)}
          onSave={(name, color) => {
            onChange(
              editing === "new"
                ? addProfile(profiles, name, color)
                : editProfile(profiles, editing, name, color),
            );
            setEditing(null);
          }}
          onRemove={() => {
            if (editing !== "new") onRemove(removeProfile(profiles, editing.id), editing.id);
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}

interface DialogProps {
  profile: Profile | null;
  suggested: number;
  removable: boolean;
  onSave: (name: string, color: number) => void;
  onRemove: () => void;
  onClose: () => void;
}

function ProfileDialog({ profile, suggested, removable, onSave, onRemove, onClose }: DialogProps) {
  const t = useText();
  const [name, setName] = useState(profile?.name ?? "");
  const [color, setColor] = useState(profile?.color ?? suggested);
  const [confirming, setConfirming] = useState(false);
  const synced = useStore(syncState).email !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim()) onSave(name.trim(), color);
  }

  return (
    <Dialog title={profile ? t.editPerson(profile.name) : t.addPerson} onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          {t.name}
          <input
            className="name"
            dir="auto"
            value={name}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>{t.jewel}</legend>
          {JEWELS.map((jewel, i) => (
            <label key={i} className="jewel" style={{ background: css(jewel.color) }}>
              <input
                type="radio"
                name="jewel"
                aria-label={t.jewels[i]}
                checked={color === i}
                onChange={() => setColor(i)}
              />
            </label>
          ))}
        </fieldset>
        <button className="big" disabled={!name.trim()}>
          {t.save}
        </button>
      </form>
      {profile &&
        removable &&
        (confirming ? (
          <div className="confirm" role="alert">
            <p>{t.deleteQuestion(profile.name, memorizedBy(profile.id), synced)}</p>
            <button onClick={onRemove}>{t.deleteName(profile.name)}</button>
            <button onClick={() => setConfirming(false)}>{t.keep}</button>
          </div>
        ) : (
          <button className="quiet" onClick={() => setConfirming(true)}>
            {t.deletePerson}
          </button>
        ))}
    </Dialog>
  );
}
