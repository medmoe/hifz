import Icon from "./Icon";
import type { Player, PlayerState } from "./player";
import { useText, type Text } from "./text";

function statusLine(t: Text, { status, segment, passes, error }: PlayerState): [string, string] {
  if (status === "error") return [t.stopped, error];
  if (status === "finished") return [t.sessionComplete, t.playAgain];
  if (status === "idle") return [t.ready, t.pressPlay];
  if (!segment || status === "loading") return [t.loading, ""];
  const { step, kind, gain } = segment;
  const voice = kind === "turn" || !gain ? t.yourTurn : t.voices[kind];
  return [t.nowPlaying(step.ayah, voice), t.pass(step.pass, passes)];
}

interface Props {
  player: Player;
  state: PlayerState;
  onStart: () => boolean; // true if it has already started the recitation
}

export default function PlayerBar({ player, state, onStart }: Props) {
  const t = useText();
  const [headline, detail] = statusLine(t, state);
  const { status } = state;
  const active = status === "playing" || status === "paused";
  return (
    <div className="player">
      <div className="status">
        <strong>{headline}</strong>
        <span>{detail}</span>
      </div>
      {/* Like on any player, next points to the right in every language. */}
      <div className="controls" dir="ltr">
        <button aria-label={t.previousAyah} disabled={!active} onClick={() => player.jump(-1)}>
          <Icon name="previous" />
        </button>
        <button
          className="play"
          aria-label={status === "playing" ? t.pause : status === "loading" ? t.stopLoading : t.play}
          onClick={() => {
            if (status !== "playing" && status !== "loading" && onStart()) return;
            player.toggle();
          }}
        >
          <Icon name={status === "playing" ? "pause" : status === "loading" ? "stop" : "play"} />
        </button>
        <button aria-label={t.nextAyah} disabled={!active} onClick={() => player.jump(1)}>
          <Icon name="next" />
        </button>
      </div>
    </div>
  );
}
