# Submission kit

Keep tester addresses outside the repository. Only the empty `testers.example.csv` header belongs in Git. Never fill in the tracked template.

Start with [QA](qa.md), then [store listing](store-listing.md). Generate icon PNGs with python scripts/store-assets.py. Capture real simulator images with node scripts/simulator-capture.mjs selection (repeat for active and paused). Inspect images manually. Use the exact verified GHCR build from CI. Do not submit until beta hardware checks pass. Developer account, portal listing, tester acceptance and publication remain owner actions. No source license is assumed.
