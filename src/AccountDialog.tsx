import { useState, type FormEvent } from "react";
import { CloudError, type Problem } from "./cloud";
import { onlyDigits } from "./digits";
import Dialog from "./Dialog";
import { Avatar } from "./Gem";
import Icon from "./Icon";
import { loadProfiles, type Profile } from "./profiles";
import { useStore } from "./store";
import {
  answer,
  deleteAccount,
  forgetPending,
  pendingEmail,
  requestCode,
  signIn,
  signOut,
  syncNow,
  syncState,
  type SyncState,
} from "./sync";
import { useText, type Text } from "./text";

function describe(t: Text, { email, status, questions, syncedAt }: SyncState): string {
  if (!email) return pendingEmail() ? t.enterCode : t.signInToSync;
  if (status === "ended") return t.signInAgain;
  if (questions.length) return t.oneQuestion;
  if (status === "busy") return t.syncing;
  if (status === "offline") return t.syncLater;
  if (status === "failed") return t.syncFailed;
  return syncedAt ? when(t, syncedAt) : t.signedIn;
}

function when(t: Text, time: number): string {
  const date = new Date(time);
  return date.toDateString() === new Date().toDateString()
    ? t.syncedToday(date.toLocaleTimeString(t.locale, { hour: "2-digit", minute: "2-digit" }))
    : t.syncedOn(date.toLocaleDateString(t.locale));
}

/** The button on the dashboard, with everything behind it. */
export default function Account({ fresh }: { fresh: boolean }) {
  const t = useText();
  const state = useStore(syncState);
  const [open, setOpen] = useState(false);
  const invite = fresh && !state.email && !pendingEmail();
  return (
    <>
      <button className="session account" onClick={() => setOpen(true)}>
        <Icon name="sync" />
        <span>
          {invite ? t.accountInvite : t.account}
          <small>{invite ? t.accountInviteHint : describe(t, state)}</small>
        </span>
        <Icon name="right" />
      </button>
      {open && <AccountDialog state={state} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Runs something that can fail, one at a time, and says what went wrong. */
function useTask() {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem | "">("");
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof CloudError ? e.problem : "unknown");
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, error: error && <p role="alert">{t.errors[error]}</p> };
}

function AccountDialog({ state, onClose }: { state: SyncState; onClose: () => void }) {
  const t = useText();
  const signedIn = state.email && state.status !== "ended";
  return (
    <Dialog title={t.allDevices} onClose={onClose}>
      <div className="offline">
        {!signedIn ? (
          <SignIn suggested={state.email ?? ""} />
        ) : state.questions.length ? (
          <Questions questions={state.questions} family={state.family} />
        ) : (
          <SignedIn state={state} />
        )}
        <Privacy />
      </div>
    </Dialog>
  );
}

function SignIn({ suggested }: { suggested: string }) {
  const t = useText();
  const [sentTo, setSentTo] = useState(pendingEmail);
  const [email, setEmail] = useState(suggested);
  const [code, setCode] = useState("");
  const { busy, run, error } = useTask();
  const names = loadProfiles().list.map((p) => p.name);

  function send(e: FormEvent) {
    e.preventDefault();
    const address = email.trim();
    void run(async () => {
      await requestCode(address);
      setSentTo(address);
    });
  }

  function check(e: FormEvent) {
    e.preventDefault();
    void run(() => signIn(onlyDigits(code)));
  }

  if (!sentTo) {
    return (
      <form onSubmit={send}>
        <p>{t.signInWhy}</p>
        <label>
          {t.email}
          <input
            className="name"
            dir="ltr"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {error}
        <button className="big" disabled={busy}>
          {busy ? t.sending : t.sendCode}
        </button>
        <p className="hint">{t.willSync(t.names(names))}</p>
      </form>
    );
  }
  return (
    <form onSubmit={check}>
      <p>{t.codeSent(<strong dir="ltr">{sentTo}</strong>)}</p>
      <label>
        {t.code}
        <input
          className="name"
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      {error}
      <button className="big" disabled={busy || onlyDigits(code).length < 6}>
        {busy ? t.signingIn : t.signIn}
      </button>
      <button
        type="button"
        className="quiet"
        disabled={busy}
        onClick={() => {
          forgetPending();
          setEmail(sentTo);
          setCode("");
          setSentTo(null);
        }}
      >
        {t.newCode}
      </button>
    </form>
  );
}

/** People with progress on this device may be in the account already, under
 * another name or even the same one. */
function Questions({ questions, family }: { questions: Profile[]; family: Profile[] }) {
  const t = useText();
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const { busy, run, error } = useTask();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => answer(answers));
      }}
    >
      <p>{t.whoIsHere}</p>
      {questions.map((person) => (
        <fieldset key={person.id} className="choice">
          <legend>{t.personIs(person.name)}</legend>
          {[...family, null].map((known) => (
            <label key={known?.id ?? ""}>
              <input
                type="radio"
                name={person.id}
                checked={answers[person.id] === (known?.id ?? null)}
                onChange={() => setAnswers({ ...answers, [person.id]: known?.id ?? null })}
              />
              {known ? <bdi>{known.name}</bdi> : t.someoneNew}
            </label>
          ))}
        </fieldset>
      ))}
      <p className="hint">{t.putTogether}</p>
      {error}
      <button className="big" disabled={busy || questions.some((q) => !(q.id in answers))}>
        {t.continue}
      </button>
    </form>
  );
}

function SignedIn({ state }: { state: SyncState }) {
  const t = useText();
  const [asking, setAsking] = useState<"" | "leave" | "delete">("");
  const { busy, run, error } = useTask();
  return (
    <>
      <p>
        {t.signedInAs(<strong dir="ltr">{state.email}</strong>)}
        <small role="status">{describe(t, state)}</small>
      </p>
      <ul className="family">
        {loadProfiles().list.map((p) => (
          <li key={p.id}>
            <Avatar name={p.name} color={p.color} /> <bdi>{p.name}</bdi>
          </li>
        ))}
      </ul>
      {asking === "" && (
        <>
          <button className="big" disabled={state.status === "busy"} onClick={() => void syncNow()}>
            {t.syncNow}
          </button>
          <button onClick={() => setAsking("leave")}>{t.signOut}</button>
          <button className="quiet" onClick={() => setAsking("delete")}>
            {t.deleteAccount}
          </button>
        </>
      )}
      {asking === "leave" && (
        <div className="confirm" role="alert">
          <p>{t.signOutQuestion}</p>
          <button disabled={busy} onClick={() => void run(() => signOut(false))}>
            {t.signOutKeep}
          </button>
          <button disabled={busy} onClick={() => void run(() => signOut(true))}>
            {t.signOutRemove}
          </button>
          <button onClick={() => setAsking("")}>{t.staySignedIn}</button>
        </div>
      )}
      {asking === "delete" && (
        <div className="confirm" role="alert">
          <p>{t.deleteAccountQuestion}</p>
          <button disabled={busy} onClick={() => void run(deleteAccount)}>
            {t.deleteAccount}
          </button>
          <button onClick={() => setAsking("")}>{t.keepAccount}</button>
        </div>
      )}
      {error}
    </>
  );
}

function Privacy() {
  const t = useText();
  return (
    <details>
      <summary>{t.whatIsStored}</summary>
      <p>{t.stored}</p>
      <p>{t.storedWhere()}</p>
    </details>
  );
}
