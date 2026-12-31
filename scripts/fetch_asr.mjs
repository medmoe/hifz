// Downloads Telegram's TinyASR (Apache 2.0) with its Arabic model and the
// Silero voice detector (MIT) into public/asr, which is not kept in Git.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const BASE =
  "https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/";
// The names avoid ".gz", which some servers unpack by themselves.
const FILES = [
  ["models/ar.tzf.gz", "ar.bin", "5fe1ead077de58c3ad899b9ca8f25bf64797872ca8f8a380d41a8ed927e8cbb4"],
  ["models/silero_vad.onnx.gz", "vad.bin", "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"],
  ["web/tinyasr.wasm", "tinyasr.wasm", "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7"],
  ["web/tinyasr-relaxed.wasm", "tinyasr-relaxed.wasm", "02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d"],
];
const target = new URL("../public/asr/", import.meta.url);
const hash = (data) => createHash("sha256").update(data).digest("hex");

await mkdir(target, { recursive: true });
await Promise.all(
  FILES.map(async ([path, name, expected]) => {
    const file = new URL(name, target);
    const existing = await readFile(file).catch(() => null);
    if (existing && hash(existing) === expected) return;
    const response = await fetch(BASE + path);
    const data = Buffer.from(await response.arrayBuffer());
    if (!response.ok || hash(data) !== expected) throw new Error(`${path}: wrong or missing file`);
    await writeFile(file, data);
    console.log(`${name}: ${(data.length / 1e6).toFixed(1)} MB`);
  }),
);
