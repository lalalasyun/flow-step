# FlowStep

**One step at a time.** A local-first routine runner for Even G2 and R1.

スマートフォンで手順を作り、メガネで次の行動だけを確認する。朝の準備、仕事開始、料理、就寝前など、繰り返す日常タスクをスマホを取り出さずに実行する。

Target: Even Hub Daily Utility Challenge / Routines. No account, cloud backend, AI API or custom analytics.

## Development

Install Vite+ using its [official installation guide](https://viteplus.dev/guide/). Use Node 24 (at least 24.11) and pnpm 10 via Vite+.

```sh
vp env use 24
vp install
vp dev
```

Open http://localhost:5173/?preview=1 to use the explicit browser-only preview. It stores data in the browser, not the Even SDK. Production builds do not support the preview fallback.

For a physical device on the same network, run `vp dev` then `vp run qr` and use Even App's developer mode. For the simulator, run `vp run simulator` and open the development URL without the preview query parameter. See [Even Hub documentation](https://hub.evenrealities.com/docs/).

## Verification and packaging

```sh
vp fmt
vp check
vp run typecheck
vp test
vp exec playwright install chromium
vp run e2e
vp run build
vp run package
```

The last command creates `flowstep.ehpk`. For CI-built packages, use [GitHub Packages distribution](docs/distribution.md) instead of downloading temporary Actions artifacts. Even Hub publication and contest submission require the developer portal.

```sh
oras pull ghcr.io/lalalasyun/flow-step:main
```

GHCR access may require authentication until the owner changes package visibility.

## Releases

Download a tagged build and its SHA-256 checksum from [GitHub Releases](https://github.com/lalalasyun/flow-step/releases). See the [release procedure (日本語)](docs/github-releases.md) for commit conventions, Release Please PR review, verification and the separate Even Hub submission process.

## Dependency maintenance

[pnpm/update](https://github.com/pnpm/update) runs routine dependency updates; Dependabot remains responsible for security fixes and GitHub Actions updates. See [dependency update policy](docs/dependencies.md) for scheduling, version constraints and required GitHub settings.

## Architecture

React and shadcn-style components are the phone presentation. Even Hub SDK is the G2/R1 adapter. A single Effect runtime owns the routine engine, typed errors, Clock and SubscriptionRef; a one-permit Semaphore serializes all mutations. Valibot is the single source of input and persisted-data schemas. SDK storage is the only production data store.

- [Product requirements](docs/requirements.md)
- [Architecture and storage](docs/architecture.md)
- [Release and contest checklist](docs/release.md)
- [Privacy policy](PRIVACY.md)
- [Security policy](SECURITY.md)
- [Agent development instructions](AGENTS.md)

## Status

The [device checklist](release/device-qa-2026-12-15.md) passed 13/13 in Private Testing according to the tester. See the [submission kit](release/README.md) for the verified Even Hub upload and remaining Beta, privacy and listing checks. GitHub Actions verifies the committed lockfile, formatting, lint, type checking, unit/integration tests, browser E2E, build and packaging. Check the actual main run before claiming a pass. Simulator and physical-device QA, storage confidentiality/capacity and review/publication remain separate release gates. Do not publish until the release checklist passes. No source-code license has been selected by the repository owner; a public repository is not an OSS license grant.
