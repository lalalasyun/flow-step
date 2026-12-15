# GitHub Packages distribution

FlowStep distributes CI-verified Even Hub QA builds as OCI artifacts in [GitHub Packages](https://github.com/lalalasyun/flow-step/packages). The package registry is `ghcr.io/lalalasyun/flow-step`. This is not a container image to run, an npm library, or publication to the Even Hub store.

## Download

For a versioned download, see [GitHub Releases](https://github.com/lalalasyun/flow-step/releases) and the [release procedure](github-releases.md). The EHPK and checksum attached to a release come from the same CI run as its verified GHCR package. Use the digest below to retrieve a specific QA build.

Install the [ORAS CLI](https://oras.land/docs/installation/) (no Docker required).

```sh
oras pull ghcr.io/lalalasyun/flow-step:main
```

This writes the original `flowstep.ehpk` and `flowstep.ehpk.sha256` into the current directory. Linux/macOS users can verify with `sha256sum --check flowstep.ehpk.sha256` where available. On Windows, run `Get-FileHash .\flowstep.ehpk -Algorithm SHA256` and compare the hash to the checksum file.

New GHCR packages can be private by default. For authenticated downloads, run `oras login ghcr.io --username YOUR_GITHUB_USERNAME` and provide a classic personal access token with read:packages at the password prompt. Never commit or paste the token into commands or logs. The owner can explicitly make the package public from its Package settings; GitHub does not allow changing a public container package back to private. Public GHCR packages support anonymous pulls.

## Channels and reproducibility

- `main`: rolling channel for the latest successfully verified main build.
- `v<version>-<commit12>-<run-id>-<attempt>`: uniquely identifies a CI attempt.
- `@sha256:<digest>`: content-addressed version; use this to pin the exact tested build.

The regular CI verifies all checks, builds once, and transfers the EHPK and SHA-256 checksum to the publish job using an internal Actions artifact. The isolated publish job has packages:write, does not check out or execute the app, and uses only SHA-pinned Actions and the built-in GITHUB_TOKEN. It pulls the uploaded artifact back, checks both files against the tested bytes, and then updates main. The workflow summary records the exact digest and download command. PR builds never publish. Temporary Actions artifacts may expire without affecting the GHCR package.

CI attaches `flowstep-build.json` with the commit, run ID and verified digest to each tagged release. The [local release commands](github-releases.md) compare the release assets against GHCR before an owner-approved upload or Beta assignment. CI never uploads to Even Hub. Hardware QA, review submission, contest registration and public store publication remain manual.
