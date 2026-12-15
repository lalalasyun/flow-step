import { readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export async function generateNotices() {
  const root = process.cwd();
  const project = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  const seen = new Set();
  const output = [
    "FlowStep — third-party notices",
    "Generated from installed production dependency packages; review against the final bundle before release.",
    "",
  ];

  async function locate(from: string, name: string) {
    let current = from;
    while (true) {
      try {
        return await realpath(join(current, "node_modules", name));
      } catch {
        /* search ancestor node_modules */
      }
      const parent = dirname(current);
      if (parent === current) return null;
      current = parent;
    }
  }

  async function visit(from: string, name: string, optional = false) {
    const path = await locate(from, name);
    if (!path) {
      if (optional) return;
      throw new Error("Missing production dependency: " + name);
    }
    if (seen.has(path)) return;
    seen.add(path);
    const pkg = JSON.parse(await readFile(join(path, "package.json"), "utf8"));
    output.push(
      "=".repeat(72),
      pkg.name + "@" + pkg.version,
      "Declared license: " + JSON.stringify(pkg.license ?? "UNKNOWN"),
      "",
    );
    const licenses = (await readdir(path, { withFileTypes: true })).filter(
      (entry) =>
        entry.isFile() && /^(licen[cs]e|copying|notice|copyright)([._-]|$)/i.test(entry.name),
    );
    if (licenses.length === 0)
      output.push("No license file found at package root; verify manually.");
    for (const entry of licenses)
      output.push(entry.name, await readFile(join(path, entry.name), "utf8"), "");
    for (const dep of Object.keys(pkg.dependencies ?? {}))
      await visit(path, dep, dep in (pkg.optionalDependencies ?? {}));
    for (const dep of Object.keys(pkg.optionalDependencies ?? {})) await visit(path, dep, true);
    for (const dep of Object.keys(pkg.peerDependencies ?? {})) await visit(path, dep, true);
  }

  for (const name of Object.keys(project.dependencies ?? {}).sort()) await visit(root, name);
  await visit(root, "tailwindcss"); // Tailwind preflight and utilities are included in the CSS.

  await writeFile(resolve(root, "src/third-party-notices.txt"), output.join("\n") + "\n", "utf8");
  console.log("Generated notices for " + seen.size + " installed packages.");
}
