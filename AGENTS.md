# FlowStep — agent instructions

## Product and scope

- A glasses-first routine runner for Even G2/R1: show only the current action, progress and optional timer.
- Ship a reliable local-first MVP before adding features. See docs/requirements.md and docs/release.md.
- Vite+ / pnpm / React / Tailwind CSS / local shadcn-style components / Effect v4 / Valibot / Even Hub SDK.
- No external backend, analytics SDK, accounts, AI API, cloud database, hidden network calls, sensitive permissions, non-public SDK APIs, dynamic executable updates or secret keys.
- The default app is not a medical, diagnostic, emergency or safety-critical service.

## Boundaries

- Pure transitions in src/domain; no direct platform I/O there.
- All mutations flow through the Effect engine, never independently through phone or glasses.
- SDK bridge and persistence behind adapters; do not silently substitute browser storage in production.
- Valibot schemas are canonical; no Zod or duplicate Effect Schema.
- Validate storage reads and writes. Never silently discard an unreadable snapshot. Persist before publishing state. Do not log routine contents.
- Timers use wall-clock deadlines; pause stores remaining time; resume computes a new deadline. Never claim background execution or notifications are guaranteed.
- G2 startup exactly once per app launch; serialize rendering, keep input capture unique, reject stale operation tokens.
- English/Japanese strings must be maintained together. Check legibility and touch targets.
- Keep the registered package ID `uk.lalalasyun.flowstep` stable. Use a new release version for each new submission.

## Dependency maintenance

Use the policy in docs/dependencies.md. Keep npm routine updates in pnpm/update; retain Dependabot for security fixes and GitHub Actions. Do not edit the updater's force-updated bot branch manually, auto-merge dependency PRs, or skip the normal CI and device QA. Coordinate SDK and Vite+ upgrades separately.

## Commits and releases

- Follow [the release procedure](docs/github-releases.md), [distribution policy](docs/distribution.md) and [release checklist](docs/release.md).
- Use Conventional Commits on `main`, including squash commit titles. Use `feat` for user-facing features, `fix` for bug fixes and `docs`, `ci`, `test`, `refactor` or `chore` as appropriate.
- Let Release Please update the versions in `app.json`, `package.json` and `.release-please-manifest.json` together and generate `CHANGELOG.md`. Do not manually bump versions, create release tags or publish GitHub Releases.
- Check the proposed version, changelog and CI results for the latest release PR revision. Merge only with explicit owner authorization for that release. Merging triggers GitHub publication after verification.
- Publish only successful `main` builds to GHCR using the isolated `packages:write` job and verified digest. Never publish PR builds. Use the same verified EHPK for GitHub Releases and Even Hub. Never replace it with a local rebuild.

## Even Hub operations

Use the following commands locally. Supply the version as `X.Y.Z` without a leading `v`. Status checks and preparation require no publication approval.

| Command                                                            | When to run                                                                                                                                        |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vp run release:status`                                            | Check GitHub releases, pending release PRs, Even Hub review status and distribution channels.                                                      |
| `vp run release:prepare <version>`                                 | Verify a published release against CI and GHCR, then review the generated `changelog.txt`.                                                         |
| `vp run release:upload <version> --approve-upload`                 | After the owner explicitly approves the version and change description, upload and verify the downloaded EHPK.                                     |
| `vp run release:beta <version> --private-qa-passed --approve-beta` | After recording passing Private Testing results for that build and obtaining explicit owner approval for Beta, assign and verify the Beta channel. |

- Authorization applies only to the specified operation and version. Never supply approval or QA flags without the corresponding authorization or evidence.
- Stop uploads and Beta changes while any FlowStep build is in review. If verification fails, report the failure. Never bypass checks, edit verification records or use another upload path.
- Never upload or promote from CI. Keep Even Hub credentials out of the repository and GitHub Actions.
- Follow [device QA](release/qa.md) before review. Leave review submission and public store publication to the owner in the developer portal.

## Quality gates

Use `vp install`, `vp fmt`, `vp check`, `vp run typecheck`, `vp test`, `vp run e2e`, `vp run build`, `vp run package`. Commit the generated pnpm-lock.yaml before declaring the CI reproducible. Use frozen installs after bootstrapping. Tests must cover persistence failure, stale inputs, pause/resume, final-step completion, invalid data and restart recovery.

Do not claim simulator or actual hardware verification unless executed and recorded. Do not enroll in developer credits or manipulate engagement metrics. Do not add a source license without owner approval. Never put real personal routines in fixtures or screenshots.
