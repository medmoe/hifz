import { useEffect, useRef, useState } from "react";
import type { Player } from "./player";
import { splitBasmala } from "./quran";
import { isWord, loadTimings, wordsAt, type Timings, type WordRange } from "./timings";

interface Props {
  surah: number;
  ayah: number;
  text: string;
  player: Player;
  following: boolean; // this ayah is being recited
}

export default function AyahText({ surah, ayah, text, player, following }: Props) {
  const [basmala, body] = splitBasmala(surah, ayah, text);
  const words = useCurrentWords(surah, ayah, player, following);
  const container = useScrollAlong(words);
  let index = -1;
  return (
    <div lang="ar" dir="rtl" className="quran" ref={container}>
      {basmala && <p className="basmala">{basmala}</p>}
      <p>
        {/* The words and spaces are exactly those of the Tanzil text. */}
        {body.split(" ").flatMap((token, i) => {
          if (isWord(token)) index++;
          const lit = isWord(token) && words && index >= words[0] && index < words[1];
          const word = (
            <span key={i} className={lit ? "word lit" : "word"}>
              {token}
            </span>
          );
          return i ? [" ", word] : [word];
        })}
      </p>
    </div>
  );
}

/** Long ayat do not fit on a phone. The page moves along with the reciter, but
 * only while the words are in view: someone who scrolled away is left alone. */
function useScrollAlong(words: WordRange | null) {
  const container = useRef<HTMLDivElement>(null);
  const watching = useRef(false);
  const ownScrollUntil = useRef(0);

  const litWord = () => {
    const word = container.current?.querySelector(".lit");
    if (!word) return null;
    const { top, bottom } = word.getBoundingClientRect();
    const covered = document.querySelector(".player")?.clientHeight ?? 0;
    return { word, visible: top >= 0 && bottom <= window.innerHeight - covered };
  };

  useEffect(() => {
    const onScroll = () => {
      if (performance.now() < ownScrollUntil.current) return;
      const lit = litWord();
      if (lit) watching.current = lit.visible;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const lit = litWord();
    if (lit?.visible) watching.current = true;
    else if (lit && watching.current) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      ownScrollUntil.current = performance.now() + 1000;
      lit.word.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    }
  }, [words]);

  return container;
}

function useCurrentWords(surah: number, ayah: number, player: Player, following: boolean) {
  const [timings, setTimings] = useState<{ surah: number; data: Timings | null } | null>(null);
  const [words, setWords] = useState<WordRange | null>(null);

  useEffect(() => {
    let current = true;
    void loadTimings(surah).then((data) => current && setTimings({ surah, data }));
    return () => {
      current = false;
    };
  }, [surah]);

  useEffect(() => {
    const data = timings?.surah === surah ? timings.data : null;
    if (!following || !data) return;
    let frame = 0;
    const update = () => {
      frame = requestAnimationFrame(update);
      const at = player.position();
      // Nothing is lit while Al-Husary is silent: that is the time to remember.
      const heard = at && at.segment.kind !== "turn" && at.segment.gain > 0 ? at : null;
      const next =
        heard && heard.segment.step.ayah === ayah
          ? wordsAt(data[heard.segment.kind as keyof Timings][ayah - 1], heard.ms)
          : null;
      setWords((old) => (old?.[0] === next?.[0] && old?.[1] === next?.[1] ? old : next));
    };
    update();
    return () => {
      cancelAnimationFrame(frame);
      setWords(null);
    };
  }, [timings, surah, ayah, player, following]);

  return words;
}
