# Dependency updates

FlowStep uses [pnpm/update](https://github.com/pnpm/update) for routine npm updates and Dependabot for vulnerability fixes and GitHub Actions updates.

## Routine updates

The [Update Dependencies workflow](../.github/workflows/update-dependencies.yml) runs on Mondays at 09:00 JST or manually from Actions.

- One bot branch: `chore/update-dependencies`. The action force-updates this branch from main, so do not put manual work there.
- Keep declared semver ranges and existing lockfile resolutions where possible. Routine resolution waits 72 hours after publication; this does not replace vulnerability monitoring.
- Keep the SDK, Even CLI/simulator, Effect, Valibot and Vite+ out of routine direct updates. Upgrade these deliberately with compatibility testing, including the SDK version in the package command and app manifest when needed.
- Keep Node 24 and the manifest's pnpm version fixed in this workflow. Review runtime/toolchain upgrades separately; if the pnpm version changes, update the workflow's toolchain check too.
- Before a PR is opened, the updater runs the frozen install, format/lint/type checks, Vitest, Playwright, production build, notices and Even Hub packaging. Only package.json and pnpm-lock.yaml may change.
- No PAT, extra repository secret or automatic merge. The normal FlowStep verification job remains read-only. The isolated GHCR publisher has packages:write for successful main builds only. The updater job alone requests contents and pull-requests write access. It uses the built-in GITHUB_TOKEN, and checkout does not persist credentials.

## GitHub settings (owner verification)

1. Settings → Actions → General → Workflow permissions: enable **Allow GitHub Actions to create and approve pull requests**. The initial run (49355758875) passed validation but failed to create a PR because this permission was disabled. Leave the default token permissions read-only; the updater requests its required permissions explicitly.
2. Settings → Advanced Security (or Code security): ensure Dependabot alerts and security updates are enabled. `open-pull-requests-limit: 0` disables npm version updates, not security updates.
3. If a bot PR shows **Approve workflows to run**, approve the CI from the PR page. The built-in token can require this approval. Review the package/lockfile diff and require successful normal CI before merging.
4. Handle security PRs promptly, independently of the weekly update and 72-hour routine delay. Never wait for a routine update to fix a critical vulnerability.

If a workflow fails, inspect the update/verify log. Do not bypass checks or increase token permissions to make a PR merge. A successful browser test is not a substitute for G2/R1 device QA after an SDK/toolchain update.

## TypeScript and Even Hub CLI compatibility

TypeScript 7 removes `baseUrl`. Keep `paths` targets relative to `tsconfig.json` (for example `./src/*`); do not reintroduce the removed option or suppress compiler errors. Even Hub CLI 0.3.1 supports the existing `evenhub pack app.json dist --sdk-ver 0.0.16` invocation. Keep the SDK version pinned independently of the CLI, and verify the generated package and minimum app version before release. The Node runtime and Node type definitions remain on major 24.
