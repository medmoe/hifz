import { useState, type FormEvent } from "react";
import { CloudError } from "./cloud";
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

function describe({ email, status, questions, syncedAt }: SyncState): string {
  if (!email) return pendingEmail() ? "Enter your code" : "Sign in to sync them";
  if (status === "ended") return "Please sign in again";
  if (questions.length) return "One more question";
  if (status === "busy") return "Syncing…";
  if (status === "offline") return "Will sync when there is a connection";
  if (status === "failed") return "Syncing did not work, it will be tried again";
  return syncedAt ? `Synced ${when(syncedAt)}` : "Signed in";
}

function when(time: number): string {
  const date = new Date(time);
  return date.toDateString() === new Date().toDateString()
    ? `today at ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : `on ${date.toLocaleDateString()}`;
}

/** The button on the dashboard, with everything behind it. */
export default function Account({ fresh }: { fresh: boolean }) {
  const state = useStore(syncState);
  const [open, setOpen] = useState(false);
  const invite = fresh && !state.email && !pendingEmail();
  return (
    <>
      <button className="session account" onClick={() => setOpen(true)}>
        <Icon name="sync" />
        <span>
          {invite ? "Already using Hifz on another device?" : "Your gems on all your devices"}
          <small>{invite ? "Sign in to bring your progress here" : describe(state)}</small>
        </span>
        <Icon name="right" />
      </button>
      {open && <AccountDialog state={state} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Runs something that can fail, one at a time, and says what went wrong. */
function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof CloudError ? e.message : "That did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, error: error && <p role="alert">{error}</p> };
}

function AccountDialog({ state, onClose }: { state: SyncState; onClose: () => void }) {
  const signedIn = state.email && state.status !== "ended";
  return (
    <Dialog title="All your devices" onClose={onClose}>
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
    void run(() => signIn(code.replace(/\D/g, "")));
  }

  if (!sentTo) {
    return (
      <form onSubmit={send}>
        <p>
          Sign in on each of your devices with the same email address, and everyone’s progress is the
          same on all of them. One address is enough for the whole family. There is no password: you
          get a code by email.
        </p>
        <label>
          Email address
          <input
            className="name"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {error}
        <button className="big" disabled={busy}>
          {busy ? "Sending…" : "Send me a code"}
        </button>
        <p className="hint">This will sync: {names.join(", ")}.</p>
      </form>
    );
  }
  return (
    <form onSubmit={check}>
      <p>
        We sent a code to <strong>{sentTo}</strong>. It can take a minute. Look in the spam folder too.
      </p>
      <label>
        Code
        <input
          className="name"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      {error}
      <button className="big" disabled={busy || code.replace(/\D/g, "").length < 6}>
        {busy ? "Signing in…" : "Sign in"}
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
        Send a new code or change the address
      </button>
    </form>
  );
}

/** People with progress on this device may be in the account already, under
 * another name or even the same one. */
function Questions({ questions, family }: { questions: Profile[]; family: Profile[] }) {
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const { busy, run, error } = useTask();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => answer(answers));
      }}
    >
      <p>You are signed in. Who are the people on this device?</p>
      {questions.map((person) => (
        <fieldset key={person.id} className="choice">
          <legend>{person.name} on this device is</legend>
          {[...family, null].map((known) => (
            <label key={known?.id ?? ""}>
              <input
                type="radio"
                name={person.id}
                checked={answers[person.id] === (known?.id ?? null)}
                onChange={() => setAnswers({ ...answers, [person.id]: known?.id ?? null })}
              />
              {known ? known.name : "Someone new"}
            </label>
          ))}
        </fieldset>
      ))}
      <p className="hint">The progress of the same person is put together. Nothing is lost.</p>
      {error}
      <button className="big" disabled={busy || questions.some((q) => !(q.id in answers))}>
        Continue
      </button>
    </form>
  );
}

function SignedIn({ state }: { state: SyncState }) {
  const [asking, setAsking] = useState<"" | "leave" | "delete">("");
  const { busy, run, error } = useTask();
  return (
    <>
      <p>
        Signed in as <strong>{state.email}</strong>.
        <small role="status">{describe(state)}</small>
      </p>
      <ul className="family">
        {loadProfiles().list.map((p) => (
          <li key={p.id}>
            <Avatar name={p.name} color={p.color} /> {p.name}
          </li>
        ))}
      </ul>
      {asking === "" && (
        <>
          <button className="big" disabled={state.status === "busy"} onClick={() => void syncNow()}>
            Sync now
          </button>
          <button onClick={() => setAsking("leave")}>Sign out</button>
          <button className="quiet" onClick={() => setAsking("delete")}>
            Delete the account
          </button>
        </>
      )}
      {asking === "leave" && (
        <div className="confirm" role="alert">
          <p>Should the progress stay on this device? It stays in your account either way.</p>
          <button disabled={busy} onClick={() => void run(() => signOut(false))}>
            Sign out and keep it here
          </button>
          <button disabled={busy} onClick={() => void run(() => signOut(true))}>
            Sign out and remove it from here
          </button>
          <button onClick={() => setAsking("")}>Stay signed in</button>
        </div>
      )}
      {asking === "delete" && (
        <div className="confirm" role="alert">
          <p>
            Delete the account with everything stored online? Syncing stops on all devices. The
            progress on each device stays there.
          </p>
          <button disabled={busy} onClick={() => void run(deleteAccount)}>
            Delete the account
          </button>
          <button onClick={() => setAsking("")}>Keep it</button>
        </div>
      )}
      {error}
    </>
  );
}

function Privacy() {
  return (
    <details>
      <summary>What is stored online?</summary>
      <p>
        Only if you sign in: your email address, the names and jewels of the people in the app, and
        which ayat each of them memorized and reviewed, and when. Never your voice. It is used for
        syncing only.
      </p>
      <p>
        It is stored by <a href="https://supabase.com/privacy">Supabase</a>. The emails with the
        codes are sent by <a href="https://www.mailjet.com/legal/privacy-policy/">Mailjet</a>. First
        names or nicknames are enough. Deleting the account deletes all of it from the app’s
        database right away.
      </p>
    </details>
  );
}
