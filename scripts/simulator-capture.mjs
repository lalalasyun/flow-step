// Run against the official simulator automation port, after creating synthetic routines.
import { mkdir, writeFile } from "node:fs/promises";
const base = "http://127.0.0.1:9898";
const name = process.argv[2] ?? "selection";
if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Invalid capture name");
const response = await fetch(base + "/api/screenshot/glasses", {
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error("Screenshot failed: " + response.status);
const bytes = Buffer.from(await response.arrayBuffer());
if (
  bytes.length < 33 ||
  bytes.readUInt32BE(0) !== 0x89504e47 ||
  bytes.readUInt32BE(16) !== 576 ||
  bytes.readUInt32BE(20) !== 288
)
  throw new Error("Unexpected framebuffer");
await mkdir("release/screenshots", { recursive: true });
await writeFile("release/screenshots/" + name + ".png", bytes);
const logs = await fetch(base + "/api/console", { signal: AbortSignal.timeout(15000) });
if (!logs.ok) throw new Error("Console unavailable");
console.log("Captured actual simulator framebuffer. Inspect console and image before submission.");
