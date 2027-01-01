import { useState, type FormEvent } from "react";
import Dialog from "./Dialog";
import { Avatar } from "./Gem";
import { JEWELS } from "./gems";
import Icon from "./Icon";
import { css } from "./mosaic";
import { addProfile, editProfile, progressKey, removeProfile, type Profile, type Profiles } from "./profiles";
import { loadProgress } from "./progress";
import { useStore } from "./store";
import { syncState } from "./sync";

interface Props {
  profiles: Profiles;
  onChange: (next: Profiles) => void;
  onRemove: (next: Profiles, removed: string) => void;
  onChoose: (id: string) => void;
  onBack?: () => void; // absent when someone has to be chosen first
}

function memorizedText(id: string): string {
  const count = Object.values(loadProgress(progressKey(id))).filter((r) => r.memorized).length;
  return `${count} ${count === 1 ? "ayah" : "ayat"} memorized`;
}

export default function ProfilesScreen({ profiles, onChange, onRemove, onChoose, onBack }: Props) {
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  return (
    <main className="people">
      <header className="top">
        {onBack && (
          <button className="round" aria-label="My treasure" onClick={onBack}>
            <Icon name="left" />
          </button>
        )}
        <h1>Who is memorizing?</h1>
      </header>
      <ul>
        {profiles.list.map((profile) => (
          <li key={profile.id}>
            <button className="person" onClick={() => onChoose(profile.id)}>
              <Avatar name={profile.name} color={profile.color} />
              <span>
                {profile.name}
                <small>{memorizedText(profile.id)}</small>
              </span>
            </button>
            <button aria-label={`Edit ${profile.name}`} onClick={() => setEditing(profile)}>
              Edit
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => setEditing("new")}>Add a person</button>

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
  const [name, setName] = useState(profile?.name ?? "");
  const [color, setColor] = useState(profile?.color ?? suggested);
  const [confirming, setConfirming] = useState(false);
  const synced = useStore(syncState).email !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim()) onSave(name.trim(), color);
  }

  return (
    <Dialog title={profile ? `Edit ${profile.name}` : "Add a person"} onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          Name
          <input
            className="name"
            value={name}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>Jewel</legend>
          {JEWELS.map((jewel, i) => (
            <label key={jewel.name} className="jewel" style={{ background: css(jewel.color) }}>
              <input
                type="radio"
                name="jewel"
                aria-label={jewel.name}
                checked={color === i}
                onChange={() => setColor(i)}
              />
            </label>
          ))}
        </fieldset>
        <button className="big" disabled={!name.trim()}>
          Save
        </button>
      </form>
      {profile &&
        removable &&
        (confirming ? (
          <div className="confirm" role="alert">
            <p>
              Delete {profile.name} and all their progress ({memorizedText(profile.id)})
              {synced && " on all your devices"}? This cannot be undone.
            </p>
            <button onClick={onRemove}>Delete {profile.name}</button>
            <button onClick={() => setConfirming(false)}>Keep</button>
          </div>
        ) : (
          <button className="quiet" onClick={() => setConfirming(true)}>
            Delete this person
          </button>
        ))}
    </Dialog>
  );
}
