import { useEffect, useRef } from "react";

/** Long ayat do not fit on a phone. The page moves along with the word being
 * recited, but only while it is in view: someone who scrolled away is left
 * alone. */
export function useScrollAlong(selector: string, trigger: unknown) {
  const container = useRef<HTMLDivElement>(null);
  const watching = useRef(false);
  const ownScrollUntil = useRef(0);

  const currentWord = () => {
    const word = container.current?.querySelector(selector);
    if (!word) return null;
    const { top, bottom } = word.getBoundingClientRect();
    const above = document.querySelector(".solo-dome")?.getBoundingClientRect().bottom ?? 0;
    const below = document.querySelector(".player")?.clientHeight ?? 0;
    return { word, visible: top >= Math.max(0, above) && bottom <= window.innerHeight - below };
  };

  useEffect(() => {
    const onScroll = () => {
      if (performance.now() < ownScrollUntil.current) return;
      const current = currentWord();
      if (current) watching.current = current.visible;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const current = currentWord();
    if (current?.visible) watching.current = true;
    else if (current && watching.current) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      ownScrollUntil.current = performance.now() + 1000;
      current.word.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    }
  }, [trigger]);

  return container;
}
