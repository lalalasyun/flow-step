<p align="center">
  <img src="docs/images/flowstep.svg" width="88" height="88" alt="">
</p>

<h1 align="center">FlowStep</h1>

<p align="center">
  <strong>One step at a time.</strong><br>
  Plan a routine on your phone. Follow it on Even G2 with a tap of your R1.
</p>

<p align="center">
  <a href="https://github.com/lalalasyun/flow-step/actions/workflows/ci.yml"><img src="https://github.com/lalalasyun/flow-step/actions/workflows/ci.yml/badge.svg?branch=main" alt="FlowStep CI on main"></a>
</p>

<p align="center">
  <a href="https://github.com/lalalasyun/flow-step/releases">Releases</a> ·
  <a href="docs/distribution.md">QA builds</a> ·
  <a href="#development">Development</a> ·
  <a href="PRIVACY.md">Privacy</a>
</p>

<p align="center">
  <a href="docs/images/selection.svg"><img src="docs/images/selection.svg" width="264" alt="Select the three-step Start work routine"></a>
  <a href="docs/images/active.svg"><img src="docs/images/active.svg" width="264" alt="Start a 25-minute focus timer on step three of three"></a>
  <a href="docs/images/paused.svg"><img src="docs/images/paused.svg" width="264" alt="Pause with 24:59 remaining and tap to resume"></a>
</p>

<p align="center"><sub>Even G2 simulator · Japanese UI · <a href="release/simulator-7c2801b.md">Capture details</a></sub></p>

スマホで朝の準備や仕事を始めるときの手順を登録すると、Even G2 に今やることが一つずつ表示されます。スマホを取り出さずに、次の手順に進んだり、タイマーを一時停止したりできます。

FlowStep stores routines locally through the Even Hub SDK. No account, cloud backend, AI API or custom analytics.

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

Download the EHPK, checksum and build metadata from [GitHub Releases](https://github.com/lalalasyun/flow-step/releases). Maintainers can run `vp run release:status` locally. Follow the [release procedure (日本語)](docs/github-releases.md) for verified downloads, owner-approved Even Hub uploads, Beta testing and manual publication.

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

Target: Even Hub Daily Utility Challenge / Routines.

The [device checklist](release/device-qa-2026-12-15.md) passed 13/13 in Private Testing according to the tester. See the [submission kit](release/README.md) for the verified Even Hub upload and remaining Beta, privacy and listing checks. GitHub Actions verifies the committed lockfile, formatting, lint, type checking, unit/integration tests, browser E2E, build and packaging. Check the actual main run before claiming a pass. Simulator and physical-device QA, storage confidentiality/capacity and review/publication remain separate release gates. Do not publish until the release checklist passes.

## License

FlowStep's source code and documentation are licensed under the [MIT License](LICENSE). This grant excludes logos, app icons, and screenshots.

Third-party components retain their own licenses. Open **Licenses** in the app to read the FlowStep license and third-party notices offline.
