import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as v from "valibot";

const repo = "lalalasyun/flow-step";
const app = "uk.lalalasyun.flowstep";
const packageFile = "flowstep.ehpk";
const checksum = packageFile + ".sha256";
const metadata = "flowstep-build.json";
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const buildSchema = v.object({
  sha: v.pipe(v.string(), v.regex(/^[a-f0-9]{40}$/)),
  digest: v.pipe(v.string(), v.regex(/^sha256:[a-f0-9]{64}$/)),
  run: v.pipe(v.string(), v.regex(/^[1-9]\d*$/)),
});
const listing = v.object({
  ok: v.literal(true),
  package_id: v.literal(app),
  total: v.number(),
  versions: v.array(
    v.object({
      version: v.pipe(v.string(), v.regex(versionPattern)),
      status: v.pipe(v.string(), v.nonEmpty()),
      channels: v.array(v.string()),
    }),
  ),
});

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}

function execute(tool: string, ...args: string[]) {
  // Never print raw CLI output on failure: it can include credentials or signed URLs.
  const result = spawnSync(tool, args, { encoding: "utf8", timeout: 120000, windowsHide: true });
  check(
    result.status === 0,
    `${tool} ${tool === "vp" ? args[2] : args[0]} failed (${result.error?.message ?? result.status}). Check installation, access and remote state before retrying.`,
  );
  return result.stdout;
}

function parse<T extends v.GenericSchema>(
  schema: T,
  raw: string,
  source: string,
): v.InferOutput<T> {
  const result = v.safeParse(schema, JSON.parse(raw));
  check(result.success, `Invalid or unexpected ${source}`);
  return result.output;
}

function hash(file: string) {
  const bytes = readFileSync(file);
  check(bytes.length, "Empty EHPK");
  return createHash("sha256").update(bytes).digest("hex");
}

export function release(args: string[], run: typeof execute, root: string) {
  const [action, version, ...flags] = args;
  const hub = (...params: string[]) => run("vp", "exec", "evenhub", ...params, "--json");
  const gh = (...params: string[]) => run("gh", ...params, "--repo", repo);
  const api = (path: string, query: string) =>
    run("gh", "api", `repos/${repo}/${path}`, "--jq", query).trim();
  function builds() {
    parse(
      v.object({ ok: v.literal(true), username: v.literal("lalalasyun"), role: v.literal(1) }),
      hub("self-check"),
      "Even Hub account or role",
    );
    const list = parse(listing, hub("ls", app, "--verbose"), "Even Hub listing");
    check(
      list.total === list.versions.length &&
        new Set(list.versions.map((b) => b.version)).size === list.total,
      "Incomplete or ambiguous build list",
    );
    return list.versions;
  }
  if (action === "status" && args.length === 1) {
    return {
      releases: JSON.parse(
        gh("release", "list", "--limit", "5", "--json", "tagName,isDraft,isPrerelease"),
      ),
      pullRequests: JSON.parse(
        gh("pr", "list", "--search", 'label:"autorelease: pending"', "--json", "title,url"),
      ),
      builds: builds(),
    };
  }
  const approvals: Record<string, string[]> = {
    prepare: [],
    upload: ["--approve-upload"],
    beta: ["--private-qa-passed", "--approve-beta"],
  };
  check(
    Object.hasOwn(approvals, action) &&
      versionPattern.test(version) &&
      JSON.stringify(flags) === JSON.stringify(approvals[action]),
    "Expected X.Y.Z and exact approvals. See docs/github-releases.md",
  );
  const tag = "v" + version;
  const folder = join(root, tag);
  const notes = join(folder, "changelog.txt");
  const pin = join(folder, "verified.json");
  const prepared = existsSync(pin) ? readFileSync(pin, "utf8") : undefined;
  if (action !== "prepare") check(prepared, "Run release:prepare first");
  const info = parse(
    v.object({
      tagName: v.literal(tag),
      isDraft: v.literal(false),
      isPrerelease: v.literal(false),
      body: v.string(),
    }),
    gh("release", "view", tag, "--json", "tagName,isDraft,isPrerelease,body"),
    "published release",
  );
  mkdirSync(folder, { recursive: true });
  const dir = mkdtempSync(join(folder, action + "-"));
  gh(
    "release",
    "download",
    tag,
    "--dir",
    dir,
    "--pattern",
    packageFile,
    "--pattern",
    checksum,
    "--pattern",
    metadata,
  );
  const build = parse(buildSchema, readFileSync(join(dir, metadata), "utf8"), "release metadata");
  check(api("commits/" + tag, ".sha") === build.sha, "Tag commit mismatch");
  const manifest = parse(
    v.object({ package_id: v.literal(app), version: v.literal(version) }),
    api("contents/app.json?ref=" + build.sha, ".content | @base64d"),
    "tagged app.json",
  );
  const ci = parse(
    v.object({
      head_sha: v.literal(build.sha),
      head_branch: v.literal("main"),
      event: v.literal("push"),
      path: v.literal(".github/workflows/ci.yml"),
      conclusion: v.literal("success"),
      head_repository: v.object({ full_name: v.literal(repo) }),
    }),
    api("actions/runs/" + build.run, "."),
    "successful main CI run",
  );
  const registry = "ghcr.io/" + repo + "@" + build.digest;
  parse(
    v.object({
      artifactType: v.literal("application/vnd.flowstep.ehpk.v1"),
      annotations: v.object({
        "org.opencontainers.image.source": v.literal("https://github.com/" + repo),
        "org.opencontainers.image.revision": v.literal(build.sha),
        "org.opencontainers.image.version": v.literal(version),
      }),
    }),
    run("oras", "manifest", "fetch", registry),
    "GHCR provenance",
  );
  const fromRegistry = join(dir, "ghcr");
  run("oras", "pull", registry, "--output", fromRegistry);
  const file = join(fromRegistry, packageFile);
  const sha256 = hash(file);
  check(hash(join(dir, packageFile)) === sha256, "Release and GHCR differ");
  for (const location of [dir, fromRegistry]) {
    check(
      readFileSync(join(location, checksum), "utf8").trim() === sha256 + "  " + packageFile,
      "Invalid SHA-256 checksum",
    );
  }
  const verified = {
    tag,
    commit: ci.head_sha,
    packageId: manifest.package_id,
    registry,
    sha256,
    ci: `https://github.com/${repo}/actions/runs/${build.run}`,
  };
  const record = JSON.stringify(verified, null, 2) + "\n";
  if (prepared !== undefined) check(prepared === record, "Prepared release changed");
  if (action === "prepare") {
    const draft = info.body
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/^#+\s*/gm, "")
      .trim();
    if (!existsSync(notes)) writeFileSync(notes, draft + "\n", { flag: "wx" });
    if (prepared === undefined) writeFileSync(pin, record, { flag: "wx" });
    return { ...verified, dir, notes, characters: readFileSync(notes, "utf8").trim().length };
  }
  const list = builds();
  check(!list.some((b) => b.status.toLowerCase() === "in review"), "Review in progress");
  const current = list.find((b) => b.version === version);
  const identity = ["--package-id", app];
  const ok = v.object({ ok: v.literal(true) });
  const receipt = v.object({
    ok: v.literal(true),
    package_id: v.literal(app),
    version: v.literal(version),
  });
  function compareRemote() {
    const out = join(dir, "evenhub.ehpk");
    parse(receipt, hub("download", version, ...identity, "--output", out), "Even Hub download");
    check(hash(out) === sha256, "Even Hub EHPK differs");
  }
  if (action === "upload") {
    if (!current) {
      const text = readFileSync(notes, "utf8").trim();
      check(text.length > 0 && text.length <= 500, "Edit changelog.txt to 1–500 characters");
      parse(receipt, hub("upload", file, ...identity, "--changelog", text), "Even Hub upload");
    }
    compareRemote();
    check(
      builds().some((b) => b.version === version),
      "Upload not listed",
    );
    return { ...verified, dir, uploaded: !current };
  }
  check(
    current?.status === "Private" && !current.channels.includes("public"),
    "Expected a Private build",
  );
  compareRemote();
  if (!current.channels.includes("beta")) {
    parse(ok, hub("promote", version, ...identity, "--to", "beta"), "Beta assignment");
  }
  const beta = builds().filter((b) => b.channels.includes("beta"));
  check(beta.length === 1 && beta[0].version === version, "Beta assignment not confirmed");
  return { ...verified, dir, beta: version };
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (["upload", "beta"].includes(args[0]))
      check(!process.env.CI && !process.env.GITHUB_ACTIONS, "Even Hub writes are local only");
    console.log(JSON.stringify(release(args, execute, "release/verified"), null, 2));
  } catch (error) {
    console.error(
      error instanceof SyntaxError ? "Invalid JSON response" : (error as Error).message,
    );
    process.exitCode = 1;
  }
}
