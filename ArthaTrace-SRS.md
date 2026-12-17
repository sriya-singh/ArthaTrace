# ArthaTrace — Software Requirements Specification

Version 1.0 · 17 December 2026 · Status: implementation baseline for a solo challenge project

## 1. Start here

**ArthaTrace helps someone answer “Why did my surplus fall, which recurring charges changed, and how would a rent increase affect me?”** It turns a bank statement into a reconciled, editable ledger, learns how the user categorizes merchants, and makes every financial result traceable to its inputs.

This file is self-contained. It describes a proposed application. No implementation, benchmark, supported bank, user study, test result or deployment is implied. It supersedes the earlier Next.js implementation guide and architecture diagram wherever they differ. Begin by inspecting the actual repository and any AGENTS.md. Keep existing user work.

### Handoff prompt for a new development chat

> Read this SRS completely. Treat it as the ArthaTrace product and engineering baseline. Inspect the repository, report what already works against F0–F15, and implement the first incomplete dependency in section 13. Use synthetic fixtures exclusively for development. Keep the web app static and personal data on-device. Preserve explicit user corrections. Implement working code, tests and documentation for each slice. Run the relevant checks and report actual results, outstanding risks and the next feature ID. Keep a decision log and Codex evidence as you go. Never upload a personal statement to a chat, external model, repository or log. Do not replace the stack, add a backend or relax the privacy boundary without discussing it with me.

### How to interpret this specification

- **Must** defines release behavior. **Should** identifies a preferred implementation or quality target. **Could** describes an extension.
- **Core** is the challenge release. **Extension** can be omitted without breaking the core. A demo-only fallback must disclose missing functionality.
- The user has chosen password-free PDFs containing selectable text, reusable interactive column mapping, Dexie persistence, an editable merchant dictionary and browser-triggered local ML retraining. External AI must receive no personal financial information.
- Engineering defaults below include INR, English, initial size limits, classifier configuration, confidence policies, encryption design and performance targets. Record evidence before tuning them. They are project decisions, not competition rules.
- This is an educational analysis tool. It cannot establish purchase intent, prove a subscription is unwanted, predict markets or make investment decisions.

### Contents

1. Context and handoff
2. Scope and user journeys
3. Architecture and trust boundaries
4. Stack, bootstrap and repository
5. Data model and accounting
6. F0–F5 — Workspace, PDF import and ledger
7. F6–F9 — Merchant learning and ML
8. F10–F13 — Insights and simulation
9. F14–F15 — Privacy, recovery and delivery
10. UI and nonfunctional requirements
11. Verification and synthetic fixtures
12. Operational decisions and risks
13. Feature build order and release gates
14. Development evidence and references

## 2. Scope and user journeys

**Primary user** — an individual using Indian bank statements to understand spending. **Secondary user** — a judge or contributor who needs a reproducible demo without financial files. There is one local owner per workspace. No server roles, accounts or administrative console.

| Release boundary | Included |
|---|---|
| Core | F0–F12, F14 and F15 including local training, saved mappings, private mode, protected persistent workspace, synthetic demo, explainable dashboard and reversible simulation |
| Preferred extension | F13 with reviewed public economic events, a historical comparison and scenario links |
| Optional | Generic CSV import, manual financial goals and budgets, additional bank adapters, offline PWA, local educational question picker, optional public-only AI content preparation |
| Deferred | Encrypted or scanned PDF support, OCR, XLSX, real-time market data, investment portfolio feeds, earnings analysis, bank linking, cloud synchronization, hosted authentication, free-form personal AI chat |

**Journey A — Demo.** Open the homepage → choose a fictional persona → import its synthetic text PDF through the real parser → view a reconciled ledger → inspect a surplus change → confirm a merchant → train a candidate → compare performance → simulate a rent increase → reset.

**Journey B — Private analysis.** Select Private Session → pick a PDF locally → confirm layout → reconcile warnings → review transactions → analyze → close or refresh. No personal information survives in application storage. Explain that the original file on the user's device remains untouched.

**Journey C — Returning owner.** Create and unlock a protected workspace → import January → save the layout → add an alias and confirm an expense → train and activate a local model → close browser → reopen on the same origin and profile → unlock → import February using the saved layout → inspect recurring changes and compare months.

## 3. Architecture and trust boundaries

Use a single React application delivered as static assets. A selected file is read with the browser File API. The word “import” in the UI always means processing on the device. There is no upload endpoint.

```mermaid
flowchart TD
  subgraph Public["Public build and distribution"]
    Repo["Application code and synthetic fixtures"] --> Host["Static host over HTTPS"]
    Sources["Reviewed public releases"] --> Content["Versioned public JSON"]
    Content --> Host
  end
  subgraph Browser["User browser"]
    Host --> UI["React shell and bundled assets"]
    File["Local text PDF"] --> Parser["PDF.js worker and layout reconstruction"]
    Parser --> Map["Template detection and mapping preview"]
    Map --> Review["Validation, balance reconciliation and review"]
    Review --> Ledger["Ledger and application services"]
    UI <--> Ledger
    Ledger <--> Memory["Session memory or unlocked workspace"]
    Memory <--> Vault["Encrypted records via Dexie and IndexedDB"]
    Ledger --> Rules["Merchant rules and fuzzy suggestions"]
    Rules --> Inbox["Review inbox"]
    Inbox --> Feedback["Explicit labels and overrides"]
    Feedback --> Ledger
    Feedback --> Train["Local training worker"]
    Train --> Candidate["Candidate and evaluation"]
    Candidate -->|User activates| Rules
    Ledger --> Facts["Cash flow and recurring facts"]
    Facts --> Views["Dashboard and evidence drawer"]
    Facts --> Sim["What-if engine"]
    UI --> Sim
  end
```

**Plain-language data flow.** Static site → browser. File → preview → approved ledger → financial facts → dashboard. Explicit labels → local training → candidate → owner activation → future suggestions. Public content flows in one direction into the app. No private data returns to the host. Only protected workspace mode writes through the encryption adapter.

**Boundaries**

1. Domain functions are pure TypeScript. Pass dates, currencies, assumptions and versions explicitly. Domain code does not import React, browser storage, model providers or networking.
2. Application services coordinate workers, repository interfaces and domain functions. UI components dispatch actions and render typed results. Zustand holds ephemeral view state, never an automatically persisted copy of the ledger.
3. Use a memory repository for demo/private mode and a protected Dexie repository for saved workspaces. Both must satisfy the same behavior tests. Keep unlocked indexes in memory.
4. Workers parse documents or train models. Pass only the fields required by the job. Include job ID, workspace revision and input version. Discard stale results. Cancel or terminate workers on lock/reset.
5. Every ledger mutation increments a revision. Recompute dependent facts and invalidate incompatible cached results. Scenario editing never mutates transactions. Model activation does not silently rewrite history.
6. Public sources may be collected outside the application. Bundle reviewed snapshots. Never issue a request chosen according to a user's loan, category, merchant or profile.

## 4. Stack, bootstrap and repository

| Layer | Selected technology and responsibility |
|---|---|
| Runtime and tooling | Node.js 24 LTS and npm for development/CI, Git, strict TypeScript, Vite React template |
| UI | React, React Router with HashRouter for static hosting, Tailwind CSS, shadcn/ui where useful, Lucide icons, Recharts |
| State | Zustand for workspace lifecycle and UI state, pure selectors for derived facts |
| Persistence | Dexie.js wrapping IndexedDB, Web Crypto for encrypted persistent payloads |
| Import | pdfjs-dist with same-version bundled worker, custom coordinate grouping, Zod boundary validation, optional Papa Parse CSV adapter |
| Data functions | date-fns, decimal.js, integer paise, Fuse.js for fuzzy suggestions |
| Local learning | Character n-grams and Multinomial Naive Bayes in TypeScript, dedicated Web Worker |
| Tests | Vitest, fast-check, fake-indexeddb, Testing Library, Playwright, pdf-lib for synthetic test PDFs |
| Release | GitHub Actions, static Vercel or Cloudflare Pages deployment, HTTPS |

No production server, cloud DB, API keys, Python, GPU, Hugging Face, TensorFlow, external LLM, OAuth or installation is required by the user. An initial network connection loads the site. An already loaded app must process files without further external services. Reloading while offline requires the optional PWA.

### Bootstrap a new repository only

Run in PowerShell from a parent folder. If a project exists, adapt the steps in place. Inspect generated versions and commit package-lock.json. Use npm ci thereafter.

```powershell
node --version
npm --version
git --version
npm create vite@latest arthatrace -- --template react-ts
Set-Location arthatrace
npm install
npm install react-router-dom zustand dexie pdfjs-dist zod date-fns decimal.js fuse.js recharts lucide-react
npm install tailwindcss @tailwindcss/vite
npm install -D vitest fast-check fake-indexeddb @testing-library/react @testing-library/jest-dom jsdom @playwright/test pdf-lib
npx playwright install chromium
npm pkg set "scripts.test=vitest run" "scripts.typecheck=tsc -b" "scripts.e2e=playwright test"
npm run dev
```

Register the Tailwind plugin alongside React in vite.config.ts and import tailwindcss in the main stylesheet. Set the same @ alias to src in TypeScript and Vite before initializing shadcn/ui if used. Keep build and lint scripts from the template. Configure Vitest to include only tests/**/*.test.ts and tests/**/*.test.tsx. Configure Playwright to launch npm run preview on 127.0.0.1:4173 after a production build. Separate public demo fixture assets from held-out test data.

```text
arthatrace/
  AGENTS.md  README.md  package.json  package-lock.json
  docs/                 SRS, decisions, evidence, supported formats, benchmarks
  .github/workflows/    checks.yml
  public/demo/          synthetic statements only
  src/
    app/                routes, providers, workspace state
    features/           import, transactions, merchants, review, model, dashboard,
                        recurring, scenarios, context, settings
    components/         reusable accessible UI
    application/        use cases, repositories, worker messages
    domain/
      money/ periods/ ledger/ classification/ recurrence/ scenarios/ evidence/
    adapters/
      pdf/              extraction, reconstruction, mapping, templates
      storage/          memory, dexie, vault, migrations, backup
    workers/            training, feature extraction, job cancellation
    content/            built-in merchants, categories, public events
    contracts/          runtime schemas and versioned formats
  tests/                unit, integration, fixtures, held-out labels
  e2e/                  browser journeys
  scripts/              synthetic fixture generation and content validation
```

Ignore personal files, .env files, *.pdf, *.csv, backups, traces and reports by default. Allowlist reviewed synthetic fixtures only. Never use a user's real PDF to debug the parser in Codex. Reproduce issues with synthetic layouts.

## 5. Data model and accounting

### Canonical records

Use opaque locally generated IDs. Runtime-validate all imports, decrypted objects, worker messages, backups and model artifacts. Use ISO date-only strings for posting dates, UTC instants for audit timestamps. Keep currency INR only in v1.

```ts
type Kind = "income" | "expense" | "transfer" | "refund" | "investment" | "unresolved"
type Source = "manual" | "user_rule" | "dictionary" | "fuzzy" | "local_ml" | "unknown"
interface Tx {
  id: string
  accountId: string
  batchId: string
  postedOn: string
  valueDate?: string
  amountPaise: number       // credit positive, debit negative
  balancePaise?: number
  currency: "INR"
  kind: Kind
  merchantKey?: string
  merchantId?: string
  categoryId?: string
  linkedTxId?: string
  referenceHash?: string
  fingerprint: string
  source: { format: "pdf" | "manual" | "csv"; page?: number; row: number; templateVersion?: string }
  classification: { via: Source; confirmed: boolean; ruleId?: string; modelId?: string; score?: number }
  reviewReasons: string[]
}
interface Fact {
  id: string
  revision: number
  metric: string
  period: string
  unit: "paise" | "bps" | "months" | "count"
  value: number | null
  origin: "calculated" | "simulated" | "reported"
  txIds: string[]
  sourceIds: string[]
  assumptions: Record<string, string | number>
  formulaVersion: string
}
```

Distinguish predicted suggestions from accepted category values. A known expense with unknown purpose still counts under Uncategorized. An unresolved transaction type must appear in reconciliation and in a separate unresolved total. Never classify all credits as income. Preserve original imported amounts alongside correction events.

### Logical entities

| Entity | Required content and relationships |
|---|---|
| Workspace, preferences | Schema version, revision, display settings, auto-lock interval, consent choices |
| Account | ID, user alias, currency, type. No account number required. |
| Import batch | Account, file hash, coverage dates, source format, parser version, template, opening/closing balances if available, review and reconciliation status |
| Template | ID, name, header signature, relative column positions, field bindings, date format, order, continuation rule, version |
| Transaction, split, correction | Tx above, child category allocations, original values, override and linked refund/transfer IDs |
| Category, merchant, alias, rule | Stable IDs, parent category, normalized keys, source, priority, enabled status, training eligibility |
| Feedback | Transaction, previous suggestion, confirmed label, scope, timestamp, learning consent and reversal status |
| Model, training run | Immutable version, preprocessing config, vocabulary, counts, training manifest, metrics, evaluation scope and status |
| Recurrence review | Stable series, finding type, effective date, confirm/dismiss/undo decision |
| Profile, loan, scenario | Optional liquid savings, commitments, outstanding principal, rate, term, baseline revision and overrides |
| Evidence | Derived in memory from ledger revision, formula inputs and reviewed public records |

Use memory indexes by account/date, merchant key, batch, category and fingerprint. In protected mode implement physical Dexie stores for vault metadata and encrypted records with opaque keys. Do not index plaintext merchants, dates, classifications or balances on disk. See F14.

### Shared invariants

- Parse money from strings into signed safe integer paise using Decimal. Validate grouping before removing commas. Reject exponent notation, invalid separators, excess precision and unsafe integers or sums. Use explicit half-up rounding at payment boundaries. Never parse monetary strings through floating-point arithmetic first.
- Use local calendar months [first day, next first day). Store posting and value dates separately. Prefer posting date. If only value date is available disclose the fallback. Never guess ambiguous day/month order.
- Ratios are basis points where 10,000 bps = 100%. Display INR using en-IN formatting. Undefined metrics return null with a reason. Keep full precision for intermediate scenario calculations.
- A user's manual override wins over every prediction. Never alter imported evidence irreversibly. Separate transaction kind, spending category, essential/discretionary status and recurrence.
- Reconciliation includes all posted rows, even transfers and investments. Spending analytics use the classification rules in F10. Missing statement coverage is distinct from a zero-spend month.

## 6. F0–F5 — Workspace, PDF import and ledger

### F0 · Project foundation and reproducible demo

**Build.** Create the application shell, test harness, AGENTS.md and CI. Offer Explore Demo, Private Session and Create/Open Workspace. Label demo data on every screen. Generate synthetic PDFs with a fixed seed and independently maintained expected rows. Include one complete salary persona, at least six months, two layouts and planted anomalies. Additional personas could include a homeowner with an EMI and a freelancer with irregular income. Provide a one-click reset and a downloadable synthetic statement.

**Accept F0.** A clean install, test and build succeed without secrets. Reset restores the original fixture. Demo imports use the same parser and financial engine as private imports. Switching modes cannot reveal a previous workspace.

### F1 · Workspace and repository lifecycle

**Build.** Implement memory and protected repositories with load, commitBatch, undoBatch, saveTemplate, saveMerchant, recordFeedback, saveCandidate, activateModel, lock and clearAll. Start with memory. Enable persistent personal imports only after F14 protection works. States are opening, locked, unlocked, private, demo and error. Never silently switch storage modes on failure.

- On refresh private data is discarded. Saved data should survive browser restart on the same origin and profile, subject to deletion or eviction. Dexie provides IndexedDB access, not backup or encryption.
- Request persistent storage on user action and display grant/denial. Show storage usage, backup status and deletion options. Detect unavailable storage and offer private mode.
- Commit batch and transactions atomically. Compute hashes and encrypt before entering an IndexedDB transaction. Verify the expected revision inside it. Abort on conflicts. Notify other tabs to reload or lock. A failed operation must leave the prior revision intact.

**Accept F1.** Abort a batch halfway and observe no partial rows. Test quota failure, blocked storage, two stale tabs, private refresh, unlock after browser restart and schema migration on synthetic data.

### F2 · Text PDF extraction

**Input contract.** One password-free, selectable-text INR statement at a time. Initial guardrails are 10 MiB, 100 pages and 25,000 reconstructed rows. Make limits configurable and visible. Check extension, file signature and parser result. Treat input as untrusted. Reject password prompts, malformed documents, image-only transaction pages and unsupported layouts with a reason. A page containing only a selectable header is insufficient evidence of text transactions. Never silently skip a suspicious page.

**Implementation steps**

1. Read File.arrayBuffer locally. Bundle the matching PDF.js worker with the app, for example import the worker URL from pdfjs-dist/build/pdf.worker.min.mjs?url and assign it to GlobalWorkerOptions.workerSrc. Bundle any required fonts or character maps. Disable document scripting and ignore embedded links/attachments.
2. Read pages incrementally. For text items retain page number, string, width, height and transform. Apply the viewport transform for rotation and a consistent top-left origin. Normalize x/y by page dimensions. Keep bounding boxes in memory for highlighting.
3. Cluster baselines using a tolerance derived from median text height, initially around one third of it. Sort each cluster by x. Preserve individual tokens because one amount may be fragmented. Detect repeated headers and footers using both position and text.
4. Locate the table from header candidates, form columns using midpoint boundaries and assign tokens by overlap or center. Merge wrapped description lines only when they have no independent date or amount and align with a description column. Flag uncertain cross-page continuations.
5. Display progress, cancellation and page-specific errors. Dispose PDF handles, object URLs and working buffers on cancel, commit or workspace lock. Never store the PDF, password or complete extracted document.

**Accept F2.** Synthetic PDFs cover wrapped descriptions, repeated headers, two pages, rotation, shifted columns, reverse order and fragmented amount tokens. A scanned or protected fixture produces an actionable rejection. A malformed page cannot cause silent partial success.

### F3 · Interactive mapping and saved layouts

**Build.** Identify structure using normalized headers, column count, relative x boundaries, date pattern, amount representation and row order. A template represents a layout version, not a person or bank account. Avoid names, identifiers, balances and sample rows in the signature.

| Canonical field | Candidate labels |
|---|---|
| Posting date | Date, transaction date, txn date, posting date |
| Description | Narration, particulars, description, transaction details |
| Debit / credit | Withdrawal / deposit, debit amount / credit amount |
| Signed amount or direction | Amount, transaction amount, Dr/Cr, type |
| Closing balance | Running balance, balance, closing balance |
| Optional | Value date, transaction reference |

1. Try a unique compatible saved template, then built-in layout adapters, then generic header matching. Start conservatively. Require all mandatory roles to be uniquely identified and sample values to parse before preselecting. Ambiguity or a failed balance check opens mapping review. Always show a preview before committing.
2. Show a side-by-side PDF/table view and normalized preview. Users can select a header row, adjust column boundaries, map or ignore fields, select date format, choose debit/credit conventions, order and continuation rules. Provide keyboard alternatives to dragging. Preview the first ten and all flagged rows.
3. Require date, description and exactly one amount representation: debit plus credit columns, a signed amount, or amount plus direction. Block incompatible bindings and duplicate roles. Recompute extraction and reconciliation when mapping changes.
4. Offer Save this format with name, edit, version and delete. Private mode keeps templates in memory. Never silently replace a known template when a bank changes layout. Let users override an incorrect match.

**Example template** — positions are normalized column starts.

```json
{
  "id":"layout-01","version":1,"name":"Five-column statement",
  "headers":["date","narration","withdrawal","deposit","balance"],
  "starts":[0.05,0.20,0.55,0.70,0.85],
  "fields":{"postedOn":0,"description":1,"debit":2,"credit":3,"balance":4},
  "dateFormat":"dd/MM/yyyy","order":"ascending","wrapDescription":true
}
```

**Accept F3.** Map an unfamiliar layout, save, reopen and reuse on a new month. A changed column order or conflicting date format forces review. No account identifier is required. A custom template does not imply full support for an entire bank.

### F4 · Normalize, reconcile and commit

1. Ask for a local account alias, statement coverage and opening/closing balances if unavailable. Reject invalid dates by round-tripping the selected format. Treat blanks separately from zero. Allow only one nonzero direction per row. Validate DR/CR suffixes, negative balances and refunds. Preserve source sequence within identical dates, reversing the statement consistently if necessary.
2. Normalize signed amounts. Verify each available running balance in paise: previous balance + signed amount = current balance. Check opening + sum(all movements) = closing. Check published debit/credit totals if present. Reconcile the original statement before filtering overlaps and verify the resulting ledger separately.
3. Classify reconciliation as verified, mismatch or unavailable. Never label unavailable as passed. Show exact differences, source page, row and highlighted region. Allow mapping fixes or explicit row corrections with an audit trail. Block unresolved arithmetic mismatches from a verified import. Missing balances require explicit acknowledgement. If rows are deliberately excluded, mark coverage partial and disable definitive comparisons.
4. Use a local SHA-256 file hash scoped to account to block replay. Prefer reliable references for overlapping exports. Flag conflicting references. Compare date, amount and normalized description as a fallback fingerprint. Do not silently collapse two identical purchases. Preserve multiplicity and request review for ambiguous overlaps.
5. Show pages, parsed count, accepted, excluded, rejected, duplicates, credits, debits and reconciliation status. On approval commit once. Retain source page/row and normalized minimum data. Reopening evidence after import may require reselecting a PDF with the same hash.

**Accept F4.** Reimport adds zero rows. Two identical legitimate charges survive. A ₹500 debit from ₹49,400 yields ₹48,900. An extracted ₹48,090 flags an ₹810 difference. Reversing row order or omitting a transaction cannot silently pass inconsistent available balances.

### F5 · Transaction explorer and corrections

**Build.** Search/filter by account, period, merchant, kind, category, amount and review status. Show editable details, source, applied rule and confirmation state. Support manual cash entries in a separate cash account. Indicate duplicates between manual and imported records. Preserve the original imported amount when corrected. Require a reason for financial corrections and rerun reconciliation.

- Allow splitting one expense into category allocations summing exactly to the parent in paise. Count the parent once for cash movement and child allocations once for categories. Do not learn a single category from a mixed split.
- Allow confirmed transfer pairing across owned accounts using opposite signs, equal magnitude and near dates as suggestions. Link card settlements when purchases already appear in another ledger. Link refunds to original purchases and inherit the category. Flag over-refunds.
- Support undo of edits and batch removal with a preview of affected links, feedback, model versions and facts. Repair dependencies atomically.

**Accept F5.** A ₹2,500 split into ₹1,500, ₹600 and ₹400 reconciles. A ₹2,499 split fails. Undo restores prior totals. Deleting one side of a transfer reopens review.

## 7. F6–F9 — Merchant learning and ML

### F6 · Merchant Manager and categories

**Build.** Seed hierarchical categories for housing, groceries, food delivery, dining, transport, utilities, healthcare, entertainment, education, shopping, insurance, travel, debt payments and other. Keep transaction kind separate. Recurrence is a separate attribute. Allow user-defined categories and archive or reassign before deleting referenced ones.

Merchant Manager provides search, source/category filters, add, edit, aliases, merge, split, disable, delete custom records and reset defaults. Built-ins are versioned read-only content with workspace overrides. A merchant form has name, category, subcategory, aliases, use for future matches, include in training and optional retrospective application. Default retrospective changes off. Show affected rows and require confirmation. Detect normalized alias collisions. Do not resolve conflicts by insertion order.

**Accept F6.** Add “Shree Balaji Supermarket” with “BALAJI STORE” mapped to Groceries. A future exact match benefits immediately without training. An existing confirmed label is unchanged. The model screen shows pending changes. Disabling the rule removes its future effect.

### F7 · Classification pipeline

1. Determine kind before category. Recognize payment channels such as UPI, POS, NEFT, IMPS and ACH. Apply Unicode normalization, uppercase and whitespace cleanup. Extract the merchant conservatively with channel-specific patterns. Remove verified routing/reference fragments only. Preserve meaningful digits and service qualifiers.
2. Apply explicit transaction decision → user merchant rule → unambiguous built-in match → fuzzy suggestions → active local model suggestions → Uncategorized. Use boundary-aware longest specific matches. “SWIGGY INSTAMART” must win over “SWIGGY”. Payment gateways and personal transfers are weak evidence.
3. Use Fuse.js on normalized names/aliases for a ranked shortlist. Its distance score is not a probability. Keep source, rule ID, model version and score direction. Conflicting plausible labels go to review. Start with automatic assignment for unambiguous exact rules only.
4. Avoid fabricating a purchase purpose for Amazon, a cash withdrawal, generic payment processor or person-to-person payment. If kind is known preserve it while category remains unknown.

**Accept F7.** Exact user rules override defaults. Spelling variants receive explainable suggestions. A generic intermediary cannot force a category. Changes to normalization are versioned and tested against alias collisions.

### F8 · Review inbox and feedback loop

**Build.** Separate extraction issues from classification review. Group repeated unknowns by merchant, show representative descriptions, suggestions and reason. Allow confirm, change, skip, split and undo. The owner chooses “This transaction only”, “Remember this merchant”, “Include in training” and “Apply to earlier unconfirmed rows” independently. Preview affected rows. Keep prior decisions reversible. Never treat an unconfirmed prediction as ground truth.

**Accept F8.** A single-row correction does not create a merchant rule. Remembering a merchant changes future matching immediately. Opting out excludes a label from training. Undo invalidates dependent feedback, pending counts and learned artifacts as appropriate.

### F9 · On-device model training and version management

**Purpose.** Improve suggestions for similar descriptions and measure whether this beats plain dictionary/fuzzy matching. Exact known merchants require no model. Retraining must run in the user's browser from a visible button. No API, Python runtime, Hugging Face download or GPU is permitted in the core path.

**Training dataset.** Combine curated default names and aliases, eligible personal merchants and explicitly confirmed, opted-in labels. Use normalized merchant strings and category IDs only. Exclude raw PDFs, balances, dates as predictive features, account IDs, references, ambiguous payments, split labels and predictions. Derive examples from source records and retain an encrypted lineage manifest. Deduplicate identical normalized text/label pairs. Send contradictory labels to review. Require at least two represented classes for training. Explain insufficient data to the user.

**Algorithm v1**

1. Freeze the dataset revision and preprocessing version. Normalize consistently for training and inference. Replace whitespace with a separator, add token boundaries and extract contiguous character trigrams initially. Example: SWIGGY contains SWI, WIG, IGG, GGY. Tune lengths only on validation data.
2. Build the vocabulary from training data alone. For class c, count documents D_c, n-gram occurrences N_cg, total occurrences N_c and vocabulary size V. Start with smoothing α = 1. With D documents and K classes, score each class using the following rule.

```text
score(c) = log((D_c + α) / (D + αK))
         + Σ over known g [count(g in input) × log((N_cg + α) / (N_c + αV))]
```

3. Ignore unseen grams. Abstain for no overlap, insufficient usable features or an unresolved tie. Rank suggestions by log score. Do not display uncalibrated scores as certainty. Keep ML suggestions review-only in v1.
4. Use a module worker created with new Worker(new URL("./train.worker.ts", import.meta.url), { type: "module" }) relative to the caller. Messages carry jobId, revision, phase, progress, result or sanitized error. Support cancellation and discard stale results when labels change. Never block classification with the current model while training.
5. Serialize algorithm/config version, vocabulary, counts, label IDs, manifest, training timestamp, evaluation metadata and status. Validate on load. Keep candidate, one active and a limited number of rollback versions. Swap versions atomically after the owner selects Activate. Continue to support rules with no model.

**Model UI.** Show current version, labels by category, pending changes, training preview, errors, Retrain, Cancel, Compare, Activate, Discard, Roll Back and Delete. Offer an explicit reclassification preview for previously unconfirmed rows. Deletion or withdrawal of training permission invalidates and removes affected artifacts, including archived versions. Restore rules-only mode until a clean model exists. Ordinary additions simply mark the current model stale.

**Evaluation.** Compare active and candidate on identical untouched examples. Hold out entire merchant families before feature fitting. Separately replay personalization chronologically, with training restricted to earlier labels and rules. Never evaluate on a record seen by either compared model. Use a sealed synthetic benchmark for release reporting. Record split method, sample sizes, per-class support, top-1 accuracy, macro F1, suggestion coverage, corrections, training time, inference time and serialized size. Separate rule-only, rules + fuzzy and rules + ML results. If no valid shared evaluation is possible show “Insufficient evaluation data”. Allow deliberate activation with a warning, never claim an improvement.

**Accept F9.** Training completes offline with the app loaded. A pending label change invalidates an in-flight result. Cancel preserves the active model. Saving, reopening and unlocking preserves predictions. Rollback restores the previous version. A deleted training example cannot remain in an active or archived artifact. A manual correction always wins.

## 8. F10–F13 — Insights and simulation

### F10 · Cash flow, dashboard and evidence drawer

**Build.** Provide account and period selectors, income, net spending, surplus, surplus rate, category comparison, monthly trend, commitments, review count and a searchable evidence drawer. Show actuals and projections separately. Every number resolves to a Fact and source rows or user assumptions. Format locally with deterministic text templates. A question picker can route “Why did my surplus fall?” to explainDelta without transmitting a question.

| Measure | Definition |
|---|---|
| Income | Sum of classified income credits |
| Net spending | Absolute expense debits less linked refund credits in the refund posting month |
| Surplus before investing | Income minus net spending |
| Cash after investment contributions | Surplus less classified outgoing contributions |
| Surplus rate | Surplus / positive income × 10,000 bps, else unavailable |
| Change in surplus | Change in income minus sum of category spending changes |
| Spending coverage | Liquid savings / positive monthly spending, else unavailable |

Confirmed internal transfers do not count as income or spending. Treat EMI as a household cash expense in v1. Exclude investment contributions from spending. Separately surface unclassified transfers, investment withdrawals and unresolved cash movements so users can reconcile bank balance movements. Show a partial-data warning and suppress definitive explanations for incomplete months. Compare like-for-like account coverage. Rank signed contributors by absolute size and include any residual exactly.

**Accept F10.** The golden fixture in section 11 reconciles to the paise. Both increases and offsets appear. A user can open a metric, inspect formula, source periods and specific rows, correct a category, and see the revised explanation without stale values.

### F11 · Money Leak Detective

**Build.** Detect recurring debits, price changes and potential overlap using deterministic rules. Config values are initial hypotheses. Record algorithm versions.

1. Group eligible non-reversed expense debits by confirmed service identity and account. Require a distinct plan identifier or manual review for multiple plausible plans. Avoid treating gateway names as a single merchant.
2. Sort by date. Anchor monthly recurrence to the original day and clamp at month end. Match closest unused row within ±4 days of each expected date. Flag ties. Require three consecutive matched cycles. A gap in a longer series goes to review. Distinguish recurring bills from confirmed subscriptions.
3. Use at least two stable earlier payments within 2% of their positive median. A rise of at least max(₹10, 5% of baseline) creates a provisional alert. A second consecutive higher payment within 2% of the first supports a sustained alert. Suppress variable bills and reversed charges. Do not look ahead beyond the selected reporting date.
4. Show prior and current amount, percentage change, matched dates and conditional annual difference = monthly change × 12. Do not include projections in actual spending. A possible duplicate requires distinct overlapping series for the same known service. Never claim waste, family overlap or trial conversion without evidence.
5. Confirm, dismiss, split and undo by stable series ID, finding type and change date. A dismissal must not suppress a later change. Unusual-spend statistics and annual plan comparisons are extensions requiring adequate history or explicit plan prices.

**Accept F11.** Test Jan 31 → Feb 28/29 → Mar 31, skipped cycles, groceries, drifted merchant names, duplicate pages, refunds and multiple plans. The golden increase is provisional in November and sustained in December.

### F12 · What-if simulator

**Build.** Use an immutable snapshot of a selected complete month and independent adjustments. Support income interruption, salary change, rent percentage changes, removing selected recurring commitments and liquid savings. Allow manual loan inputs. Display original, simulated and difference columns with units, duration and assumptions. Include reset. Saved scenarios must record the source revision and require explicit rebasing after underlying edits.

- Replace each affected amount once. Reject simultaneous conflicting adjustments. A percentage slider recalculates from the baseline on every change. Separate ongoing contributions and let the user decide whether they continue.
- Monthly shortfall = max(0, simulated outflows − remaining income). Runway = liquid savings / positive shortfall. When shortfall is zero show “No drawdown under these assumptions”. Uncovered deficit = max(0, months × shortfall − liquid savings).
- For loan principal P, annual percentage rate a and positive integer remaining months n, set r = a / 1200. EMI = P × r / (1 − (1 + r)^(-n)), or P / n when r = 0. Assume fixed remaining term and no fees. Round payment once to paise. Require nonnegative principal and rate. Replace any selected existing EMI once.
- A policy rate change never automatically changes a loan. Ask for a scenario assumption and distinguish percentage points from percentage change.

**Accept F12.** Verify the rent and income interruption cases in section 11. A ₹1,20,000 loan at 0% over 12 months yields ₹10,000 per month. Invalid durations fail validation. Reset restores the exact original ledger and facts.

### F13 · Public economic context and historical comparison — extension

**Build.** Start with one reviewed public release and one past episode. Expand to five to eight only if time permits. Store event ID, topic, geography, direction, reported values and units, publication/effective dates, period, short supporting excerpt, original HTTPS release link, reviewer date, differences and limitations. Prefer original RBI and MoSPI releases. Do not cite a homepage as evidence for a specific event.

Use deterministic topic filtering, then rank matching geography and direction. Show one documented similarity and one structural difference. Suppress unsupported analogies. Offer links from rate events to the loan simulator or inflation to a spending scenario. Keep user-entered assumptions local. Avoid treating national inflation as a user's actual expense change or past events as predictions.

**AI boundary.** Optional external summarization is limited to reviewed public material in a separate editorial workflow. Validate units, dates, source spans and claim meaning before publishing. No application API endpoint, personal question, merchant, category history, derived metric or user-selected exposure may enter a prompt. Generic educational text can be combined with locally rendered numbers. No dynamic fetch based on personal context. No AI account is required.

**Accept F13.** Removing the public dataset leaves all core features working. Dates and links display. Historical, reported and hypothetical statements are visually distinct. No source means no reported claim.

## 9. F14–F15 — Privacy, recovery and delivery

### F14 · Privacy, local vault, backup and recovery

**Threat model.** Protect against accidental uploads, shared-browser inspection of locked records and exposure of backup files. A compromised browser, malicious extension, modified application code or device malware can access unlocked data. A passphrase screen alone provides no encryption. Do not claim immunity from compromise. No cloud identity, signup, remote password reset or recovery service exists.

**Implementation baseline for saved personal data**

1. Default to private mode. Explicitly explain persistence and loss risks before creating a vault. Require HTTPS or localhost and supported Web Crypto. If unavailable offer memory-only mode.
2. Use a reviewed Web Crypto implementation. Generate a random 256-bit data key. Derive a wrapping key from a passphrase using PBKDF2-HMAC-SHA-256, a fresh random salt of at least 16 bytes and a versioned work factor. Start at 600,000 iterations, benchmark on target devices and review current guidance before release. Store the KDF parameters with the vault. Never persist a passphrase or plaintext key.
3. Wrap the data key with authenticated AES-GCM encryption. Encrypt each sensitive payload with AES-256-GCM and a fresh independent 96-bit random IV for every encryption under a key. Never reuse an IV. Authenticate vault ID, record ID, type and schema version as additional data. Reject authentication failures without partial writes. Use reviewed libraries or platform primitives and have the design reviewed before real personal use.
4. Physical stores can be vaults(id, version, salt, kdfParams, wrappedKey, wrapIV, revision) and records(id, vaultId, iv, ciphertext, version). Use opaque IDs. Protect model artifacts, hashes, mappings, financial profile, merchant rules, feedback and indexes as private payloads. Store only essential nonsecret metadata in cleartext. Keep decrypted query indexes in memory. Document residual visibility of record counts and sizes.
5. Lock on request, reload and inactivity, initially 10 minutes. Cancel tasks, revoke object URLs, drop key references, clear state and revoke access in other tabs. Do not promise guaranteed memory erasure in JavaScript. Avoid plaintext persistence through Zustand middleware, service workers, logs or crash reports.
6. Export a versioned, authenticated encrypted snapshot with an independent backup passphrase, fresh salt and IV. Authenticate metadata, validate size and schema, enforce KDF bounds and verify integrity before restoring. Restore to a new workspace first. Never overwrite the only valid copy. Explain that forgotten passphrases cannot be recovered and exported files remain the user's responsibility.
7. Clear workspace requires confirmation, closing database connections and deleting related ciphertext, models, templates and memory. Handle blocked tabs visibly. Verify deletion after reload. The source PDF and downloaded backups remain on disk.

**Network policy.** Bundle fonts, scripts, icons, PDF workers, content and model code locally. No analytics, session replay, remote OCR, remote inference or external assets during analysis. Keep personal values out of URLs, route names, telemetry, console output, CI and screenshot reports. Treat imported strings as plain text. Use a dedicated origin, HTTPS, dependency review, restrictive CSP and no third-party scripts. Start with default-src 'self', object-src 'none', base-uri 'none', frame-ancestors 'none', form-action 'none' and same-origin worker/script sources. Test required asset and worker directives on the deployed build. Restrict connections to the minimum needed for public assets. A browser contacting a static host still exposes ordinary connection metadata.

**Accept F14.** Wrong passphrase, tampered ciphertext, swapped record IDs, truncated backups, interrupted migration and quota failure cause no destructive change. Inspect IndexedDB, localStorage, sessionStorage and caches for a synthetic marker. Verify the entire financial workflow after blocking network access once assets are loaded. Test lock, restore and clear on a fresh profile. Do not release persistent private mode if protection or review is incomplete.

### F15 · CI, hosting and challenge delivery

- On push and PR, use a clean Node 24 environment, read-only repository permissions and no provider secrets. Run npm ci → npm run lint → npm run typecheck → npm test → npm run build → npx playwright install --with-deps chromium → npm run e2e. Test public JSON schema and fixture parity in CI. Never upload real financial fixtures or traces.
- Vite build output is dist. Deploy as an HTTPS static site on Vercel or Cloudflare Pages. Use a stable production origin because previews, localhost and domain changes have separate storage. Hash routes avoid server rewrite dependencies. Verify worker URLs, security headers, asset paths, refresh, small screens and demo reset on the production build.
- Document compatible browser versions actually tested. Start with modern desktop Chromium, then test Firefox and mobile layouts. No extension, account, server database or user API key. A PWA is optional. Cache only versioned public assets if implemented.
- Tag the known-good release and record commit, CI and deployment links. Test migrations on synthetic older vaults. Roll back only to a build compatible with the stored schema. Never resolve an upgrade error by clearing a workspace.
- Optional scheduled automation checks allowlisted public sources for changes and produces a review report. Never automatically publish generated economic interpretations.

**Accept F15.** A fresh browser can run the complete demo without credentials. A fresh checkout reproduces CI. README covers setup, limitations, privacy, recovery, supported layouts, test commands and deployment. Archive actual evidence, including failures and fixes.

## 10. UI and nonfunctional requirements

| Route | Required controls and states |
|---|---|
| #/ | Demo, private session, create/unlock, privacy summary |
| #/import | File picker, progress, mapping editor, preview, issue list, reconcile, confirm, cancel |
| #/transactions | Filters, split, edit, revert, source evidence, undo batch |
| #/review | Unresolved types, duplicates, category suggestions, feedback scope |
| #/merchants | Merchant/category CRUD, alias conflicts, training opt-in |
| #/model | Pending examples, train/cancel, compare, activate, rollback, delete |
| #/dashboard | Coverage, summary cards, trends, monthly differences, evidence drawer |
| #/recurring | Series timeline, alerts, annualized difference and review actions |
| #/scenarios | Baseline, numeric controls and sliders, assumptions, comparison, reset |
| #/context | Optional dated public records and scenario links |
| #/settings | Storage status, templates, auto-lock, encrypted backup, restore and clear |

**NFR-1 Usability.** Show loading, empty, error, unavailable, partial, locked and success states. Provide corrective actions. Destructive operations disclose scope. Distinguish synthetic, confirmed, suggested, calculated, reported and simulated content in words.

**NFR-2 Accessibility.** Target WCAG 2.2 AA. Provide keyboard navigation, visible focus, labeled fields, accessible errors, live progress announcements, reduced motion and table equivalents for charts. Return focus after closing dialogs. Test at 360px and desktop sizes. Wide tables may scroll inside a labeled region.

**NFR-3 Performance.** Suggested targets on a documented reference laptop: 2,000-row synthetic import preview within 5 seconds after assets load, month filter update within 250 ms for 10,000 rows, and cancel feedback within 1 second. Measure at least five runs and report median, device and browser. Keep workers cancellable. These are unverified targets.

**NFR-4 Integrity.** Never silently drop rows, fabricate missing information, overwrite a confirmed label or count an expense twice. Formula changes require a version and regression test. Date behavior must be stable across browser time zones.

**NFR-5 Privacy.** Personal workflows require zero external calls after local assets are ready. Do not rely solely on searching for a marker in requests, as encoding can hide it. Fail tests on any unexpected request, including beacons and WebSocket connections.

## 11. Verification and synthetic fixtures

### Golden monthly totals in INR

Create full October and November 2026 fixtures with these exact category sums. Use one or more rows per category. Exclude extra test anomalies from this golden pair unless totals are rebalanced.

| Item | October | November | Signed effect on surplus |
|---|---:|---:|---:|
| Income | 60,000 | 60,000 | 0 |
| Rent | 18,000 | 18,000 | 0 |
| Food | 6,600 | 8,100 | −1,500 |
| Transport | 3,600 | 4,500 | −900 |
| EMI | 6,300 | 6,300 | 0 |
| Recurring digital services | 1,500 | 1,800 | −300 |
| Other | 3,300 | 3,800 | −500 |
| **Total spending** | **39,300** | **42,500** | **−3,200** |
| **Surplus** | **20,700** | **17,500** | **−3,200** |

- Starting October at ₹10,000 gives closing ₹30,700, then ₹48,200 in November, assuming no additional movements. November surplus rate is 29.17%.
- Stream Plus is ₹199 in August, September and October and ₹249 in November and December. A second service is ₹1,301 in October and ₹1,551 in November. Only ₹50 of November's ₹300 category increase comes from Stream Plus. That change is 25.13% and ₹600 annualized.
- Raise ₹18,000 rent by 20%. New rent ₹21,600, spending ₹46,100, surplus ₹13,900, rate 23.17%. With no income and ₹1,27,500 liquid, coverage falls from 3 months to 2.77 months. Three months at increased spending leaves ₹10,800 uncovered.

### Test matrix

| Suite | Required evidence |
|---|---|
| Unit | INR grouping, unsafe values, leap dates, debit/credit, signs, category priority, split arithmetic, zero income and zero-rate EMI |
| Property | Reordering normalized rows preserves monthly totals. A confirmed transfer pair has no spending impact. Category deltas reconcile. Reset restores baseline. |
| Parser | Multi-page text, headers, split rows, new layouts, reverse order, missing balance, duplicate references, password and scan rejection |
| Integration | Memory/Dexie parity, transaction rollback, cross-tab conflict, edit and undo, saved mappings, migrations, stale model rejection |
| Model | Fixed seed and split, no label leakage, alias collision, no known grams, two classes, cancellation, save/load parity, withdrawal of permission |
| Privacy | Offline after load, no unexpected requests, no plaintext persisted markers, lock, wrong password, tamper, encrypted backup round trip, deletion |
| Browser | Demo → import → fix layout → reconcile → review → add alias → train → activate → reopen → inspect evidence → simulate → reset |
| Release | Clean checkout, CI output, live URL, keyboard and mobile review, declared limitations |

**Recurring detector benchmark.** Use manually labeled synthetic recurring and irregular series held out from tuning. Match predictions to expected series one-to-one using transaction-ID intersection over union ≥ 0.8. Count unmatched predictions and missed labels. Report TP, FP, FN, precision = TP/(TP+FP), recall = TP/(TP+FN) and undefined denominators. Initial targets are 90% precision and 85% recall. Report actual results with sample sizes. Evaluate price alerts separately by service, month and amount. Never extrapolate synthetic scores to all real statements.

## 12. Operational decisions and risks

| Risk or decision | Required handling |
|---|---|
| Bank layouts vary | Publish tested layout IDs and failure cases. Generic mapping cannot repair every PDF. Prefer explicit rejection over invented rows. |
| Partial history | Coverage is user-confirmed. Suppress unsupported comparisons and confidence claims. |
| Sparse labels | Exact rules work immediately. Keep ML optional at runtime even though the training feature is part of core. |
| Local storage disappears | Warn about origin, private browsing and eviction. Offer encrypted backup before major changes. |
| Low-end devices | Bound file sizes and worker tasks, allow cancellation, support demo without model training. |
| Scope pressure | Defer public context, PWA, extra formats and model experiments first. Preserve reconciliation, privacy and user corrections. |
| Public deployment | The static host supplies executable code. Protect deployment access, review dependency and build changes and avoid claims of absolute security. |

## 13. Feature build order and release gates

Use feature slices, not calendar milestones. Each slice must have tests, a demo path, an evidence entry and documented limitations.

| Order | Features | Deliverable and dependency |
|---|---|---|
| 1 | F0 | Repo, sample PDF generator, baseline tests, CI scaffold and demo shell |
| 2 | F1 + F14 foundation | Memory repository and lock boundaries first. Implement protected persistence and recovery before accepting saved personal data. |
| 3 | F2 → F3 → F4 | Parse, map and commit a reconciled synthetic statement |
| 4 | F5 → F6 → F7 → F8 | Editable ledger, merchant rules, suggestions and feedback |
| 5 | F10 | Explain the ₹3,200 surplus change and open evidence |
| 6 | F9 | Train, compare, activate and restore a candidate from confirmed feedback |
| 7 | F11 and F12 | Demonstrate the ₹50 recurring increase and reversible rent scenario |
| 8 | F13 | Optional public context once core checks pass |
| 9 | F14 + F15 audit | Verify privacy, recovery, build, deployment and submission evidence |

**Early milestone.** A synthetic PDF reaches a reconciled dashboard and an individual row can be corrected. **Core release.** All core acceptance checks pass, including local retraining, saved templates, protection and recovery. **Fallback.** If vault protection is incomplete, ship an explicitly limited demo/private build with persistent personal imports disabled and document the unmet requirements. Never label that fallback a full release.

## 14. Development evidence and references

This is a solo GeeksforGeeks × OpenAI Build with Codex project. The original challenge brief called for a public GitHub repository with commit history and AGENTS.md, a Codex Evidence Pack and a deployed URL or runnable release. Check the [challenge page](https://www.geeksforgeeks.org/build-with-codex-access-code) for the applicable workshop-relative deadline and submission terms.

| Stage | Evidence to preserve |
|---|---|
| Understand | User pain point, supported inputs, exclusions and genuine feedback |
| Plan | This SRS, architecture, feature dependencies, threat model and decisions |
| Build | Small commits, feature branches, PRs and sanitized implementation prompts |
| Test | Golden fixtures, failing tests, fixes, privacy checks and evaluation results |
| Review | Actual Codex review comments, accepted/rejected suggestions and reasoning |
| Document | Setup, formulas, data dictionary, limitations, backup and recovery |
| Ship | Tagged commit, release URL, fresh-browser demo and recording |
| Automate | CI workflow, execution links and examples of checks catching regressions |

Use docs/evidence.md with date, feature ID, lifecycle stage, task, actual model and reasoning effort if visible, selection rationale, sanitized prompt, changed files, verification, decisions and commit/PR links. Record unknown values honestly. Use greater reasoning effort for ambiguous extraction, financial correctness and security reviews when warranted. Never fabricate activity.

### Starter AGENTS.md text

```md
# ArthaTrace development rules
- Read the SRS and related decision records before changing behavior.
- Use only synthetic financial files, screenshots, prompts and logs.
- Keep all personal processing and training in the browser.
- Keep money in integer paise. Make financial evidence traceable.
- Preserve confirmed corrections and avoid silent data loss.
- Never enable plaintext persistent personal storage.
- Test changes against the relevant F-number acceptance cases.
- Run lint, typecheck, unit tests, build and browser tests before release.
- Document actual results and limitations in docs/evidence.md.
```

### Technical references for implementation

- [PDF.js browser examples](https://mozilla.github.io/pdf.js/examples/) and [PDF.js API](https://mozilla.github.io/pdf.js/api/)
- [Dexie setup](https://dexie.org/docs/Tutorial/Getting-started) and [browser storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) and [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [OWASP browser storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html), [password derivation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [cryptographic storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [Vite static deployment](https://vite.dev/guide/static-deploy.html), [Vitest](https://vitest.dev/guide/) and [Playwright](https://playwright.dev/docs/intro)

**First implementation task.** Inspect the repository, preserve existing work, initialize F0 where needed and generate a synthetic selectable-text statement with independent expected totals. Establish an executable money parser test and build before adding layout inference.

