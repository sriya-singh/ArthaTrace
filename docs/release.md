# ArthaTrace release checks

[Live demo](https://arthatrace.pages.dev/#/demo) · [CI runs](https://github.com/sriya-singh/ArthaTrace/actions/workflows/checks.yml) · [Evidence](evidence.md) · [Vault design](encryption-architecture.md)

## Fresh browser walkthrough

1. Open Explore Demo in a fresh browser profile. Preview the synthetic statement and approve its 54 entries.
2. Open Cash flow and compare October with November. Inspect why the monthly surplus falls from ₹20,700 to ₹17,500. Follow the increase in digital services to the contributing payments.
3. Open Recurring payments and inspect the Stream Plus increase. In What-if simulator change rent, then reset. Verify the ledger stays unchanged.
4. Return to Import statement and reset the demo. Switch to the signed layout and verify the same transaction count.
5. In a temporary workspace, import a downloaded sample PDF. Open Privacy & storage and clear the workspace. In a separate synthetic vault export an encrypted backup, lock, restore into a new vault and verify the records before deletion.

## Release evidence

Use a clean Node 24 checkout. Follow the README verification commands. Install Firefox with `npx playwright install firefox` and run `npx playwright test --browser=firefox e2e/demo.spec.ts e2e/privacy.spec.ts`. Record browser versions, failures and reruns in evidence.md. The desktop and narrow layouts use browser emulation.

After the protected PR merges, match the successful Checks run to the main commit and the Cloudflare production deployment. Run the release smoke workflow against the deployed site. Record the SHA, CI link, deployment URL, smoke run, demo recording and release tag together. Tag only a verified commit. The existing [bot test PR](https://github.com/sriya-singh/ArthaTrace/pull/3) demonstrates the earlier automated merge.

Before rollback, export a synthetic vault from the new build and verify the candidate can read its schema and preserve categories, corrections and layouts. If incompatible, keep the newer build and repair forward. Never clear storage to work around migration failures.
