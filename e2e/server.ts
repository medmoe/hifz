import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
};
const file = (path: string) => readFile(join("dist-e2e", path));
const integrity = (data: string | Buffer) =>
  `sha256-${createHash("sha256").update(data).digest("base64")}`;

/** The built app on a server that can go down or publish a new version. */
export async function startSite() {
  const changed = new Map<string, string>();
  const server = createServer(async (request, response) => {
    const path = new URL(request.url!, "http://localhost").pathname.slice(1) || "index.html";
    try {
      const body = changed.get(path) ?? (await file(path));
      response.setHeader("content-type", TYPES[extname(path)] ?? "application/octet-stream");
      response.setHeader("cache-control", "no-cache");
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://localhost:${port}/`,
    /** `stale` leaves the old page in place, as a slow CDN does. */
    async publish({ stale = false } = {}) {
      const page = String(await file("index.html"));
      const next = page.replace("<title>Hifz", "<title>New Hifz");
      const worker = String(await file("sw.js")).replace(integrity(page), integrity(next));
      changed.set("sw.js", worker.replace(/hifz-app-\w+/, "hifz-app-next"));
      if (!stale) changed.set("index.html", next);
    },
    stop() {
      server.closeAllConnections();
      return new Promise<void>((resolve) => void server.close(() => resolve()));
    },
  };
}
