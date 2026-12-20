# ArthaTrace

**Why did my surplus fall when my salary stayed the same?** ArthaTrace turns selectable-text bank statements into a searchable INR ledger. Follow a change in savings from a monthly total to a category, merchant and individual payment. Correct a classification at its source or try a different budget without changing the ledger.

[Open the demo](https://arthatrace.pages.dev/#/demo) · [User guide](docs/user-guide.md) · [Architecture](#architecture) · [Run locally](#run-locally) · [CI and deployment](#ci-and-deployment) · [Development evidence](docs/evidence.md)

Built for the GeeksforGeeks × OpenAI Build with Codex challenge. The app runs in the browser without a login, bank connection or application server. Cloudflare Pages serves the static files. GitHub Actions refreshes public economic data separately.

> **Use synthetic statements for evaluation.** The vault is available for testing. Independent security review is pending. The sample account and both PDF layouts are fictional.

## Try the investigation

1. Open **Explore Demo**. Choose **Preview sample PDF → Review import → Approve and commit**. Both layouts represent the same 54 transactions across six months. Use **Reset demo** before trying the second layout.
2. Open **Cash flow** and compare November 2026 with October. Select the change in surplus to see the calculation and its source transactions.
3. Open **Recurring payments → Price changes**. Stream Plus increased from ₹199 to ₹249. Move the cutoff to December 31 to see whether the higher charge repeated.
4. In **What-if simulator**, use November as the starting month and raise rent by 20%. Monthly spending becomes ₹46,100 and the surplus rate falls to 23.17%. Reset the draft to return to the starting figures.

| Demo measure | October | November | Effect on surplus |
|---|---:|---:|---:|
| Income | ₹60,000 | ₹60,000 | ₹0 |
| Net spending | ₹39,300 | ₹42,500 | −₹3,200 |
| **Surplus before investing** | **₹20,700** | **₹17,500** | **−₹3,200** |

The extra ₹3,200 came from food (₹1,500), transport (₹900), other expenses (₹500) and recurring digital services (₹300). Stream Plus accounts for ₹50 of that last ₹300. A positive impact means more money left over. A negative impact means less.

![Dark ArthaTrace dashboard comparing monthly cash flow for the synthetic account](docs/dashboard-desktop.png)

[Mobile dashboard](docs/dashboard-mobile.png) · [Economic context on desktop](docs/economic-context-desktop.png) · [Economic context on mobile](docs/economic-context-mobile.png)

## Features

| Area | What you can do |
|---|---|
| Import and mapping · F0–F3 | Try the demo or choose a local PDF. Inspect extracted lines, adjust column boundaries, map unfamiliar headings and reuse layouts. Handle wrapped descriptions, repeated headers and continuation pages. |
| Reconciliation · F4 | Choose or add an account, confirm the period, check opening and closing balances, review excluded lines and resolve possible overlaps in bulk. Approve the batch explicitly or discard it. |
| Transactions · F5 | Search descriptions, filter by account and amount, inspect source evidence, add cash entries, split expenses, link refunds or transfers, correct entries and undo edits or imports. |
| Merchant Manager · F6–F7 | Discover recurring names from descriptions, search for payments with fuzzy matching, combine aliases and create categories or subcategories. Reuse exact matches on later imports. |
| Review inbox · F8 | Separate pending categories from entries needing review. Preview the affected rows, apply a one-off correction, remember a rule for future matches, skip or undo. |
| Cash flow · F10 | Compare periods and accounts, inspect coverage warnings and open the rows behind a metric. Corrections update the calculation. |
| Recurring payments · F11 | Explore regular debits and credits, monthly changes, subscriptions, rent, EMIs and variable bills. Change payment type, split ambiguous plans and inspect price history. |
| What-if simulator · F12 | Change salary, rent or category budgets by amount or percentage where supported. Pause income, model loan payments, project liquid savings and save scenarios. |
| Economic context · F13 | Compare five economies, inspect dated sources and try a one-time price change on a hypothetical budget or selected spending category. |
| Privacy and recovery · F14 | Choose temporary storage or a local encrypted vault. Manage layouts, shorten idle time, export encrypted backups, restore to a separate vault and delete a vault. |
| Delivery · F15 | Reproduce the demo, run automated checks and verify a Cloudflare Pages release from a fresh browser. |

Classification uses explicit rules and fuzzy suggestions. A single correction does not silently become a reusable rule. Confirmed choices take precedence. **F9 on-device model training is deferred.** The [original SRS](ArthaTrace-SRS.md) describes the broader plan. [Decision records](docs/decisions.md) explain subsequent scope changes.

### Statement support and safeguards

- Choose one unlocked, selectable-text INR PDF at a time, up to **10 MiB, 100 pages and 25,000 rows**. The tested fixtures use separate debit and credit columns or one signed amount. Scans require OCR elsewhere. No bank layout is certified.
- Select the first header line, adjust the date format and row order, then check wrapped text around page breaks. For example, map **Tran Date** to posting date, **Chq No** to reference, **Particulars** to description and **Init. Br** to ignore. Keep debit, credit and balance separate.
- Preview filters affect what you see. Approval imports the eligible batch. Inspect exclusions and balance warnings first. Reopening an identical file for the same account is blocked. Similar transactions require a decision because legitimate repeated charges exist.
- The app stores monetary amounts as integer paise. Split allocations must equal the parent expense. Report coverage and unresolved movements matter when comparing incomplete months.

## Architecture

The same PDF reader and financial logic serve the demo and private workspaces. Personal processing takes place inside the browser. The public data update path runs independently in GitHub Actions.

Read each diagram from top to bottom along the blue center column. Each row shows the inputs on the left and the results or safeguards on the right.

![PDF.js extracts statement rows locally. After reconciliation and approval, the ledger feeds reports and uses memory or encrypted browser storage.](docs/diagrams/architecture.png)

| Layer | Responsibility | Source |
|---|---|---|
| Interface | React, TypeScript, hash routes, responsive navigation and Recharts | [Entry point](src/main.tsx), [workspaces](src/app), [features](src/features) |
| Session and persistence | Zustand holds active workspace state. A repository contract separates operations from storage. | [Session](src/app/session.ts), [repository](src/application/repository.ts) |
| PDF adapter | PDF.js reads bytes in a worker. Layout logic turns positioned text into candidate rows. | [Extraction and mapping](src/adapters/pdf) |
| Financial domain | Reconciliation, search, categorization, review, cash flow, recurrence and simulation | [Domain modules](src/domain) |
| Storage | Memory repository, Web Crypto, Dexie and IndexedDB | [Storage adapters](src/adapters/storage) |
| Public content | Reviewed releases and validated monthly observations bundled by Vite | [Content](src/content), [source definitions](src/domain/inflation.ts) |
| Verification | Vitest unit tests, synthetic PDF generation and Playwright browser flows | [Unit tests](tests), [browser tests](e2e), [scripts](scripts) |

### How to read the calculations

| Measure | Calculation |
|---|---|
| Net spending | Expense debits less linked refunds posted during the period |
| Surplus before investing | Classified income minus net spending |
| Surplus rate | Surplus divided by positive income, multiplied by 100 |
| Cash after investing | Surplus minus investment contributions |
| Spending coverage | Liquid savings divided by positive monthly spending |
| Change in surplus | Change in income minus change in spending |

A recurring credit alone does not establish income. The monthly recurrence detector looks for three consecutive cycles around an anchored date with a four-day tolerance. A possible price increase needs a stable baseline. A second matching higher charge strengthens the evidence. Annualized differences and simulated balances are projections. They never increase actual posted spending.

## Privacy and recovery

| Workspace | What survives a refresh? |
|---|---|
| Demo | The bundled synthetic PDFs remain available. The working ledger resets. |
| Private session | The ledger clears. Layouts explicitly remembered on the device remain separate from transactions. |
| Encrypted vault | The session locks. Encrypted records remain in IndexedDB for this site and browser profile. |

The PDF reader uses local file bytes. The app does not upload statements to an application backend. Loading the site still exposes ordinary connection metadata to the host. Opening a publisher link visits that external website.

![Vault lifecycle showing key derivation, key wrapping, authenticated workspace encryption, unlocking and optional backup recovery.](docs/diagrams/vault.png)

Each vault has a random data key. Web Crypto uses AES-256-GCM to encrypt records and PBKDF2-SHA-256 with a fresh salt to derive the key that protects the data key. IndexedDB stores encrypted records and the wrapped key. Unlocking lets the browser decrypt the ledger in memory.

- **Privacy & storage** lets you shorten the default ten-minute idle limit to two or five minutes for the current workspace. Inactivity ends a temporary session or locks a vault.
- Use a strong, unique vault passphrase and a different backup passphrase. There is no password reset or cloud recovery. Keep the encrypted file outside browser storage and verify a restore before deleting the original.
- Localhost, the [production site](https://arthatrace.pages.dev/) and other browser profiles have separate storage. Use export and restore to migrate. The vault is disabled on branch preview domains.
- Clearing site data can destroy the only copy. A compromised device, extension or modified application can access unlocked data. Encryption leaves some metadata visible, including opaque identifiers and record sizes.

See [encryption architecture](docs/encryption-architecture.md) for the key lifecycle and [the user guide](docs/user-guide.md) for recovery steps.

## Run locally

Use **Node.js 24.x**, npm and a modern browser. No financial API key, GitHub App or Cloudflare account is needed to run the app.

```sh
git clone https://github.com/sriya-singh/ArthaTrace.git
cd ArthaTrace
npm ci
npm run dev
```

Open the URL Vite prints. On Windows, use `npm.cmd` and `npx.cmd` if PowerShell blocks the script wrappers. Both development and production builds generate the two demo PDFs from [synthetic fixtures](scripts/generate.ts). Never commit real statements, backups, keys or personal test traces.

### Verify a change

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium firefox
npm run e2e
npx playwright test --browser=firefox e2e/demo.spec.ts e2e/privacy.spec.ts
```

Build before running the browser suite. Playwright starts a production preview on port 4173. Stop any existing preview on that port first. For manual inspection, run `npm run preview` after the tests. On Linux, use `npx playwright install --with-deps chromium firefox` when system dependencies are missing.

The privacy tests monitor HTTP requests and WebSockets after assets load, put the browser offline and inspect storage using synthetic markers. The [test record](docs/evidence.md) includes a local Firefox network finding that needs comparison with a clean runner. A passing test covers the exercised paths only.

## CI and deployment

[GitHub Actions](https://github.com/sriya-singh/ArthaTrace/actions) runs verification. Cloudflare Pages watches the production branch directly and builds the static site from the merged source.

![GitHub checks pull requests before a protected squash merge. Cloudflare Pages builds main, then a manual smoke test verifies production.](docs/diagrams/delivery.png)

| Workflow | Trigger | What it verifies or changes |
|---|---|---|
| [Checks](.github/workflows/checks.yml) | Push and pull request | The read-only `verify` job installs locked dependencies on Ubuntu with Node 24, runs lint, TypeScript, Vitest, builds and runs Chromium. |
| [Refresh inflation](.github/workflows/inflation.yml) | Monthly or manual, default branch only | Fetches official statistics, validates the candidate and opens a data-only PR when needed. Eligible updates wait for the required PR checks. |
| [Release smoke](.github/workflows/release-smoke.yml) | Selected privacy-related PR paths | Builds the candidate and runs demo and privacy tests in Firefox on Ubuntu. This is separate from the required `verify` job. |
| [Release smoke](playwright.release.config.ts) | Manual dispatch on `main` | Checks the live HTTPS security policy and runs selected demo, cash-flow and temporary import flows on Cloudflare in Chromium and Firefox. It does not deploy or tag a release. |

**Branch protection.** The configured `main` ruleset requires a PR, an up-to-date branch, a successful GitHub Actions `verify` check, resolved conversations and a linear history with squash merging. Force pushes and deletions are blocked. Ordinary PRs require zero approvals under the solo project configuration. Review external contributions before merging. Passing checks alone never gives an outside contributor merge permission.

**Hosting.** Cloudflare Pages uses the repository root, production branch `main`, build variable `NODE_VERSION=24`, command `npm run build` and output directory `dist`. Vite copies [the Pages headers](public/_headers) into the build. Hash routing keeps routes such as [Economic context](https://arthatrace.pages.dev/#/context) on a single static entry point. The Git integration also sees bot merges, even when GitHub suppresses follow-up push workflows from its built-in token.

**After a merge**, compare the deployed commit in Cloudflare with the squash commit on GitHub. Once production is ready, select **Actions → Release smoke → Run workflow → main**. Follow the [release checklist](docs/release.md) before tagging a verified build.

### How public inflation data stays current

The app bundles up to 12 monthly observations and a separate archive of reviewed releases. It reads those files locally. Only the GitHub refresh job or a developer running `npm run inflation:update` needs network access to the five statistical APIs.

| Source | Series used |
|---|---|
| India · MoSPI | Combined CPI, 2024 base, and the food and beverages division |
| United States · BLS | CPI-U, CUUR0000SA0 |
| United Kingdom · ONS | All-items annual CPI, D7G7 |
| Euro area · Eurostat | All-items annual HICP |
| Canada · Statistics Canada | CPI vector 41690973 |

The updater calculates US and Canadian annual changes against the same month a year earlier. Other providers supply annual rates. Rates are stored in basis points, so 450 means 4.50%. A missing US comparison stays unavailable. The archived Indian food index and the current food and beverages division have different definitions.

![Five public feeds pass through schema, freshness and change checks. The bot opens a draft for unusual changes and requests a protected merge for routine updates.](docs/diagrams/inflation.png)

- **Normal mode** flags monthly movements over 2 percentage points, revisions over 0.5 points, unexpected period sequences and missing comparisons. A pending inflation PR prevents duplicates. Only [the public snapshot](src/content/inflation.json) can be merged by this workflow. Editorial interpretations stay under human review.
- **Manual test mode** checks the live observations against the published values. It stops if they differ. When they match, it changes only the UTC verification timestamp and exercises a real PR, protected merge and deployment. See [the first merged test PR](https://github.com/sriya-singh/ArthaTrace/pull/3).
- **Authentication** uses a private GitHub App installed only on this repository with pull request write access. The workflow token pushes the branch and performs the commit-specific merge. Store `INFLATION_APP_CLIENT_ID` and `INFLATION_AUTO_MERGE=true` as Actions variables and `INFLATION_APP_PRIVATE_KEY` as an Actions secret. Keep the PEM out of the repository and browser build.

For setup, manual runs and recovery from blocked updates, see the [operations guide](docs/operations.md), [validation rules](scripts/inflation.ts) and [merge checks](scripts/merge-inflation.ts).

## Project records

- [User guide](docs/user-guide.md) — mapping, corrections, review decisions, reports and worked scenarios.
- [Software requirements](ArthaTrace-SRS.md) and [engineering decisions](docs/decisions.md) — original goals and changes made during development.
- [Codex development evidence](docs/evidence.md) — implementation history, test outcomes, failures and known limitations.
- [Release checklist](docs/release.md) — fresh-browser walkthrough, deployment verification and rollback precautions.
