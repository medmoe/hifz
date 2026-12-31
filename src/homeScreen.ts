// Putting the app on the home screen. Android and computers offer it through
// an event; on iPhones the user has to do it by hand.
import { createStore } from "./store";

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

export const installOffer = createStore<InstallEvent | null>(null);

// It can come before the first screen is drawn.
export function watchForInstall() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // offered on the dashboard instead
    installOffer.set(e as InstallEvent);
  });
  window.addEventListener("appinstalled", () => installOffer.set(null));
}

export const isIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // iPads call themselves Macs, which have no touch screen.
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

export const isInstalled = () =>
  (navigator as { standalone?: boolean }).standalone === true ||
  !!window.matchMedia?.("(display-mode: standalone)").matches;
