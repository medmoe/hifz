// The service worker: keeps the app on the device, so that it opens without a
// connection. scripts/sw_plugin.ts fills in the capitals during the build.
// Recitations are handled by the page itself (src/library.ts).
const FILES = "FILES"; // [path, hash] of everything but the speech model
const APP = "hifz-app-VERSION";
const VOICE = "hifz-voice-VERSION";

const { scope } = self.registration;
const paths = new Set(FILES.map(([path]) => path));

self.addEventListener("install", (event) => {
  // The hash makes the installation fail, to be tried again later, while a
  // server still hands out some files of the previous version.
  const requests = FILES.map(
    ([path, integrity]) => new Request(scope + path, { integrity, cache: "no-cache" }),
  );
  event.waitUntil(caches.open(APP).then((cache) => cache.addAll(requests)));
});

self.addEventListener("activate", (event) => {
  const old = (key) => /^hifz-(app|voice)-/.test(key) && key !== APP && key !== VOICE;
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter(old).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Sent when the user taps "Update now".
self.addEventListener("message", ({ data }) => {
  if (data === "update") void self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const address = request.url.split(/[?#]/)[0];
  if (request.method !== "GET" || !address.startsWith(scope)) return;
  const path = address.slice(scope.length) || "index.html";
  if (paths.has(path)) event.respondWith(fromApp(path, request));
  else if (path.startsWith("asr/")) event.respondWith(fromVoice(address, event));
});

async function fromApp(path, request) {
  const cache = await caches.open(APP);
  return (await cache.match(scope + path)) ?? fetch(request);
}

/** The speech model is large, so it is kept only once it has been used. */
async function fromVoice(address, event) {
  const cache = await caches.open(VOICE);
  const saved = await cache.match(address);
  if (saved) return saved;
  const response = await fetch(event.request);
  // Some servers answer a missing file with a page.
  const isPage = (response.headers.get("content-type") ?? "").includes("html");
  if (response.status === 200 && !isPage) {
    // Fails if the download is broken off or the device is full.
    event.waitUntil(cache.put(address, response.clone()).catch(() => {}));
  }
  return response;
}
