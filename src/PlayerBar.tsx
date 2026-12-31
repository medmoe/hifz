import Icon from "./Icon";
import type { Player, PlayerState } from "./player";

function statusLine({ status, segment, passes, error }: PlayerState): [string, string] {
  if (status === "error") return ["Playback stopped", error];
  if (status === "finished") return ["Session complete", "Press play to go again"];
  if (status === "idle") return ["Ready", "Press play to listen"];
  if (!segment || status === "loading") return ["Loading the recitation…", ""];
  const { step, kind, gain } = segment;
  const voice = {
    abdul_basit: "Abdul Basit",
    husary: gain ? "Al-Husary" : "Your turn: recite alone",
    turn: "Your turn: recite alone",
  }[kind];
  return [`Ayah ${step.ayah} · ${voice}`, `Pass ${step.pass} of ${passes}`];
}

interface Props {
  player: Player;
  state: PlayerState;
  onStart: () => boolean; // true if it has already started the recitation
}

export default function PlayerBar({ player, state, onStart }: Props) {
  const [headline, detail] = statusLine(state);
  const { status } = state;
  const active = status === "playing" || status === "paused";
  return (
    <div className="player">
      <div className="status">
        <strong>{headline}</strong>
        <span>{detail}</span>
      </div>
      <button aria-label="Previous ayah" disabled={!active} onClick={() => player.jump(-1)}>
        <Icon name="previous" />
      </button>
      <button
        className="play"
        aria-label={status === "playing" ? "Pause" : status === "loading" ? "Stop loading" : "Play"}
        onClick={() => {
          if (status !== "playing" && status !== "loading" && onStart()) return;
          player.toggle();
        }}
      >
        <Icon name={status === "playing" ? "pause" : status === "loading" ? "stop" : "play"} />
      </button>
      <button aria-label="Next ayah" disabled={!active} onClick={() => player.jump(1)}>
        <Icon name="next" />
      </button>
    </div>
  );
}
