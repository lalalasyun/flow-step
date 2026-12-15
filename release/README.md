# FlowStep submission kit

[Device QA](device-qa-2026-12-15.md) **13/13 passed** as reported by the tester on 2026-12-15. The [registered 0.1.3 upload](evenhub-2026-12-15.md) matches the CI package below. The tester installed 0.1.3 via Private Testing. Beta points to 0.1.3 with one Active tester. [Beta feedback](beta-qa-2026-12-15.md) records 15 checklist passes and two additional blocking defects. Retest 0.1.4 before submission. See [additional checks](qa.md), [simulator findings](simulator-7c2801b.md) and [listing copy](store-listing.md).

## Registered package verified against CI

| Field        | Verified distribution record                                                                                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source       | [4a4a763](https://github.com/lalalasyun/flow-step/commit/4a4a763e389f56c0956b8ff5d7980cdef9545e33) · [CI 49443424500](https://github.com/lalalasyun/flow-step/actions/runs/49443424500) |
| App          | FlowStep 0.1.3 · uk.lalalasyun.flowstep · en, ja · no permissions                                                                                                                       |
| Toolchain    | SDK 0.0.16 · CLI 0.3.1 · Simulator 0.9.5                                                                                                                                                |
| GHCR         | `ghcr.io/lalalasyun/flow-step@sha256:5b1a755b5058189cf294047248d61ddc4602461c30932742b22e189130138765`                                                                                  |
| EHPK SHA-256 | `8c3da7c15e0bdc276b3e6785a44cbe6cc20cb0d2a21e2d6edd1d54039993e9e8`                                                                                                                      |

The local GHCR download matched its checksum on 2026-12-15. The earlier 7c2801b build also reports 0.1.3 and [has a different hash](simulator-7c2801b.md). Private testing and Beta testing have separate lifecycle coverage. Record the actual test date, OS, Even App and firmware versions. A version string or the rolling main tag cannot identify the tested bytes. Follow the [distribution guide](../docs/distribution.md) for pinned downloads. Revalidate any replacement before submission.

## Store materials

- [Foreground](assets/icon-foreground.png) and [background](assets/icon-background.png). Regenerate with `python scripts/store-assets.py` and validate both in the portal.
- [Selection](screenshots/selection.png), [active](screenshots/active.png) and [paused](screenshots/paused.png) are actual Japanese simulator frames. The [saved listing](evenhub-2026-12-15.md#listing-review) uses all three, with the selection frame over Office. Other captures are QA evidence only.
- [Listing and release notes](store-listing.md) include the reviewer steps. Check the portal's developer identity, contact details and package ownership. Keep tester addresses outside Git. Leave the tracked example CSV empty except for the header.

## Checks before review

1. Install the replacement through Beta and complete the remaining applicable [QA procedures](qa.md). Resolve the simulator findings with the platform team if necessary.
2. Review [PRIVACY.md](../PRIVACY.md) and [the embedded notice](../src/Privacy.tsx) with the owner. Both are drafts. Resolve the [PDF and permission findings](privacy-review-2026-12-15.md). The public privacy and support URLs returned HTTP 200 on 2026-12-15. GitHub shows the [private reporting option](https://github.com/lalalasyun/flow-step/security). See [SECURITY.md](../SECURITY.md).
3. Review the [platform terms §4.7](https://support.evenrealities.com/hc/en-us/articles/15606676690703-Even-Hub-Developer-Platform-Terms-of-Service) on protecting personal information. Free text can contain personal data. The app passes JSON to the SDK. The [Device APIs](https://hub.evenrealities.com/docs/build/device-apis) describe reads and writes without specifying at-rest encryption, backups or capacity. Obtain confirmation before making storage claims. The app's 32 KiB write limit is independent of the host's quota.
4. Confirm final notices and package contents. On 2026-12-15, `vp pm audit` reported no known vulnerabilities. Generated production notices listed nine MIT and three Apache-2.0 dependencies. This inventory does not settle license obligations.
5. When ready, follow the [portal steps](qa.md#execution-order). Changing embedded content changes the package. For a new submission, bump both manifests together, use verified CI bytes and repeat device QA.

## Draft question for Even Realities support

> FlowStep uses Even Hub SDK 0.0.16 getLocalStorage and setLocalStorage to store user-entered routines on iOS and Android. Can you confirm the encryption and app isolation guarantees, backup and restore behavior, per-key and total limits, and what happens to an existing value when overwritten with an empty string? Please specify the Even App versions covered and any developer actions needed under section 4.7.
