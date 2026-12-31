// Registers the service worker (scripts/sw.js), which keeps the app itself on
// the device. A new version waits until the user asks for it, so that nothing
// changes or reloads during a recitation.
import { createStore } from "./store";

export const update = createStore<ServiceWorker | null>(null); // the version that is waiting

export async function startServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    // Without a controller this is the first visit, not an update.
    const look = () => update.set(navigator.serviceWorker.controller ? registration.waiting : null);
    const watch = () => registration.installing?.addEventListener("statechange", look);
    look();
    watch();
    registration.addEventListener("updatefound", watch);
    // An installed app can stay open for days.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) registration.update().catch(() => {});
    });
  } catch {
    // Not possible here, for example with the home certificate. The app then
    // needs a connection, as before.
  }
}

export function applyUpdate() {
  const worker = update.get();
  // Another tab may have done it already.
  if (worker?.state !== "installed") return location.reload();
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), {
    once: true,
  });
  worker.postMessage("update");
}
