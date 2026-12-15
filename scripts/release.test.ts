import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vite-plus/test";
import { release } from "./release";

const version = "0.2.0";
const sha = "a".repeat(40);
const digest = "sha256:" + "b".repeat(64);
const app = { package_id: "uk.lalalasyun.flowstep", version };
const repo = "lalalasyun/flow-step";
const prepare = ["prepare", version];
const upload = ["upload", version, "--approve-upload"];
const beta = ["beta", version, "--private-qa-passed", "--approve-beta"];
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "flowstep-test-"));
  roots.push(root);
  const notes = join(root, "v" + version, "changelog.txt");
  const writes: string[] = [];
  const state = {
    registered: false,
    beta: false,
    inReview: false,
    remote: "verified",
    registry: "verified",
    ci: "success",
    tagCommit: sha,
    packageId: app.package_id,
    runId: "123",
    checksum: true,
    draft: false,
    revision: sha,
    username: "lalalasyun",
    promote: true,
  };
  function files(folder: string, content: string) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "flowstep.ehpk"), content);
    writeFileSync(
      join(folder, "flowstep.ehpk.sha256"),
      createHash("sha256").update(content).digest("hex") + "  flowstep.ehpk\n",
    );
  }
  function run(tool: string, ...args: string[]) {
    const [cmd, sub] = args;
    const value = (flag: string) => args[args.indexOf(flag) + 1];
    const json = JSON.stringify;
    if (tool === "gh") {
      if (cmd === "release" && sub === "view")
        return json({
          tagName: "v" + version,
          isDraft: state.draft,
          isPrerelease: false,
          body: "## Features\nRelease notes",
        });
      if (cmd === "release" && sub === "download") {
        const dir = value("--dir");
        files(dir, "verified");
        if (!state.checksum) writeFileSync(join(dir, "flowstep.ehpk.sha256"), "invalid");
        writeFileSync(join(dir, "flowstep-build.json"), json({ sha, digest, run: state.runId }));
        return "";
      }
      if (sub.includes("/commits/")) return state.tagCommit;
      if (sub.includes("/contents/")) return json({ ...app, package_id: state.packageId });
      if (sub.includes("/actions/runs/"))
        return json({
          head_sha: sha,
          head_branch: "main",
          event: "push",
          path: ".github/workflows/ci.yml",
          conclusion: state.ci,
          head_repository: { full_name: repo },
        });
    }
    if (tool === "oras") {
      expect(args).toContain("ghcr.io/" + repo + "@" + digest);
      if (cmd === "manifest")
        return json({
          artifactType: "application/vnd.flowstep.ehpk.v1",
          annotations: {
            "org.opencontainers.image.source": "https://github.com/" + repo,
            "org.opencontainers.image.revision": state.revision,
            "org.opencontainers.image.version": version,
          },
        });
      files(value("--output"), state.registry);
      return "";
    }
    expect([tool, cmd, sub]).toEqual(["vp", "exec", "evenhub"]);
    expect(args.at(-1)).toBe("--json");
    switch (args[2]) {
      case "self-check":
        return json({ ok: true, username: state.username, role: 1 });
      case "ls": {
        const versions = state.registered
          ? [{ version, status: "Private", channels: state.beta ? ["beta"] : [] }]
          : [];
        if (state.inReview) versions.push({ version: "0.1.4", status: "In Review", channels: [] });
        return json({ ok: true, package_id: app.package_id, total: versions.length, versions });
      }
      case "upload":
        writes.push("upload");
        expect(value("--changelog")).toBe("Approved notes");
        expect(readFileSync(args[3], "utf8")).toBe("verified");
        state.registered = true;
        break;
      case "download":
        writeFileSync(value("--output"), state.remote);
        break;
      case "promote":
        writes.push("beta");
        expect(value("--to")).toBe("beta");
        state.beta = state.promote;
        break;
      default:
        throw Error("Unexpected command");
    }
    return json({ ...app, ok: true });
  }
  return { state, notes, writes, invoke: (args: string[]) => release(args, run, root) };
}

it("preserves edited notes and verifies remote bytes without repeating writes", () => {
  const { invoke, notes, writes } = fixture();
  invoke(prepare);
  writeFileSync(notes, "Approved notes");
  invoke(prepare);
  invoke(upload);
  invoke(upload);
  invoke(beta);
  invoke(beta);
  expect(writes).toEqual(["upload", "beta"]);
});

it("requires explicit approval, a prepared version and private QA", () => {
  const { invoke, writes } = fixture();
  expect(() => invoke(upload)).toThrow(/prepare/);
  for (const args of [
    ["upload", version],
    ["beta", version, "--approve-beta"],
    ["prepare", "../dir"],
  ])
    expect(() => invoke(args)).toThrow(/approvals/);
  invoke(prepare);
  expect(() => invoke(beta)).toThrow(/Private/);
  expect(writes).toEqual([]);
});

it.each([
  ["ci", "failure", /successful main/],
  ["tagCommit", "moved", /Tag commit/],
  ["packageId", "different", /app.json/],
  ["runId", "456", /Prepared release changed/],
  ["checksum", false, /SHA-256/],
  ["draft", true, /published release/],
  ["registry", "other", /GHCR differ/],
  ["revision", "stale", /provenance/],
  ["username", "wrong", /account/],
  ["inReview", true, /Review in progress/],
] as const)("blocks upload when %s changes", (field, value, reason) => {
  const { invoke, state, writes } = fixture();
  invoke(prepare);
  Object.assign(state, { [field]: value });
  expect(() => invoke(upload)).toThrow(reason);
  expect(writes).toEqual([]);
});

it("stops on long notes, mismatched downloads or an unconfirmed promotion", () => {
  const { invoke, state, notes, writes } = fixture();
  invoke(prepare);
  writeFileSync(notes, "x".repeat(501));
  expect(() => invoke(upload)).toThrow(/500/);
  writeFileSync(notes, "Approved notes");
  state.remote = "wrong";
  expect(() => invoke(upload)).toThrow(/differs/);
  expect(() => invoke(beta)).toThrow(/differs/);
  expect(writes).toEqual(["upload"]);
  state.remote = "verified";
  state.promote = false;
  expect(() => invoke(beta)).toThrow(/not confirmed/);
});
