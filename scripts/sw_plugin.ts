import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/** Writes sw.js, with the list of all files of the build and their hashes. */
export function serviceWorker(): Plugin {
  return {
    name: "hifz-service-worker",
    apply: "build",
    writeBundle({ dir }) {
      const files = readdirSync(dir!, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== "sw.js")
        .map((entry) => join(entry.parentPath, entry.name).slice(join(dir!, "/").length))
        .sort()
        .map((path) => {
          const hash = createHash("sha256").update(readFileSync(join(dir!, path)));
          return [path, `sha256-${hash.digest("base64")}`];
        });
      const template = readFileSync("scripts/sw.js", "utf8");
      const isVoice = ([path]: string[]) => path.startsWith("asr/");
      const app = files.filter((file) => !isVoice(file));
      const version = (value: unknown) =>
        createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);
      writeFileSync(
        join(dir!, "sw.js"),
        template
          .replace('"FILES"', () => JSON.stringify(app))
          .replace("hifz-app-VERSION", `hifz-app-${version([app, template])}`)
          .replace("hifz-voice-VERSION", `hifz-voice-${version(files.filter(isVoice))}`),
      );
    },
  };
}
