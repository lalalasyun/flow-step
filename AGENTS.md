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
- Keep the app package ID stable after registration; change version on a new submission.

## Dependency maintenance

Use the policy in docs/dependencies.md. Keep npm routine updates in pnpm/update; retain Dependabot for security fixes and GitHub Actions. Do not edit the updater's force-updated bot branch manually, auto-merge dependency PRs, or skip the normal CI and device QA. Coordinate SDK and Vite+ upgrades separately.

## Distribution

Use GitHub Packages (GHCR) for CI-verified EHPK distribution; see docs/distribution.md. Publish only successful main builds, with an isolated packages:write job and verified digest. Never publish pull-request builds or automatically upload to Even Hub. Bump app.json and package.json versions together for a new submission.

## Quality gates

Use `vp install`, `vp fmt`, `vp check`, `vp run typecheck`, `vp test`, `vp run e2e`, `vp run build`, `vp run package`. Commit the generated pnpm-lock.yaml before declaring the CI reproducible. Use frozen installs after bootstrapping. Tests must cover persistence failure, stale inputs, pause/resume, final-step completion, invalid data and restart recovery.

Do not claim simulator or actual hardware verification unless executed and recorded. Do not publish to Even Hub, enroll in developer credits, or manipulate engagement metrics. Do not add a source license without owner approval. Never put real personal routines in fixtures or screenshots.
