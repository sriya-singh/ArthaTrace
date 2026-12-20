# Codex Evidence Pack

[Challenge brief](https://www.geeksforgeeks.org/build-with-codex-access-code) · Deadline is one month from the workshop. Workshop date unconfirmed.

| Judging criterion | Points | Evidence to maintain |
| --- | ---: | --- |
| Lifecycle coverage and depth | 30 | Dated work across all eight stages |
| Codex capability use and fit | 25 | Task, chosen capability and why it helped |
| Model and reasoning-effort discipline | 20 | Actual visible settings and selection rationale |
| Working result and engineering craft | 15 | Reproduction steps, CI runs and demo |
| Problem worth solving and originality | 10 | User feedback and traceable surplus explanation |

## 2026-12-17 · F0 · Local setup

Sanitized request — Review the SRS and prepare this folder for a staged hackathon build with feedback in later chats.

Codex session. Exact model setting and reasoning effort unavailable. No deliberate model comparison. Used repository inspection to identify the parent Git boundary, web lookup for judging criteria, code edits for the scaffold and local command execution for repeatable checks.

- Understand — Only the SRS existed. The central question is why monthly surplus changed. No real financial data or user study.
- Plan — Follow SRS section 13 and docs/decisions.md. Start with reproducible synthetic inputs.
- Build — package files, Vite and TypeScript configuration, src, index.html and scripts. Registry DNS failed in the sandbox. Installed dependencies with approved network access and configured Vite directly.
- Test — tests and e2e. Clean npm ci passed. Vitest passed 13 checks covering signed INR, malformed inputs, safe limits and both six-page PDF layouts.
- Document — AGENTS.md, README.md and docs. Preserve limitations and feedback after each slice.
- Automate — .github/workflows/checks.yml defines push and PR checks. Hosted execution pending.
- Review and Ship — Pending. Capture real review findings, release URL, public repository history and fresh-browser evidence before submission.

For each follow-up record date, feature, stage, sanitized request, model and effort if visible, rationale, changed files, actual results including failures, decisions and commit or PR links.
Local verification on Node 24.24.0 and npm 11.21.3 — lint, typecheck and production build passed. Chromium passed both Playwright tests at 390 and 1280 px, including layout selection, download filename and reset.

## 2026-12-18 · F1 and F14 · Plan, Build, Test, Document

Request — Implement the next feature after F0. Used Codex repository inspection for SRS boundaries, TypeScript edits for the memory repository and Zustand session, and Playwright virtual time to exercise inactivity without a ten-minute wait. Model setting and reasoning effort unavailable.

Changes — src/application/repository.ts, src/adapters/storage/memory.ts, src/app, main and styles, tests/workspace.test.ts, e2e specs, README and decisions. Replaced the old disabled-private assertion with the saved-workspace guard.

Local verification — lint, typecheck, 17 Vitest tests, production build and five Chromium tests passed. Checked invalid second-row rollback, stale revisions, lock races, duplicate names, clear confirmation, tab isolation, refresh, route changes, idle expiry and empty browser storage at 360 px. Demo tested at 390 and 1280 px.

Pending — encrypted storage, recovery, quota failures, blocked upgrades, shared vault conflicts and migration tests. No personal imports or hosted verification. Next F2 synthetic extraction.

## 2026-12-18 · F2 · Understand, Build, Test, Document

Request — Implement PDF text extraction and transaction row reconstruction. Model and effort settings unavailable. Used Codex to inspect PDF.js types, implement the local worker and geometry pipeline, and exercise synthetic PDFs in Chromium. Browser tests verify the actual production worker and offline behavior.

Changes — src/adapters/pdf, src/features/import/Preview.tsx, both workspace views, styles, tests/rows.test.ts, e2e/pdf.spec.ts, README and decisions.

Initial browser run passed 7 of 9. PDF.js combined a split decimal into one token with whitespace before the decimal point. Reproduced with synthetic text, normalized punctuation boundaries and added ambiguity guards. Final lint, typecheck, 21 Vitest checks, production build and 9 Chromium tests passed. Both demos produced 54 rows. Verified offline private extraction with no observed requests, rotation, reverse order, wrapped text, fragments, cancellation during sample fetch, lock and rejection of image-only, header-only and damaged pages.

Limitations — Vite warned about the main chunk (840 kB minified). No large-document benchmark, encrypted fixture test, real bank compatibility claim or deployment. F3 mapping and F4 reconciliation are pending.

## 2026-12-18 · F3 and F2 fallback · Understand, Plan, Build, Test, Document

Feedback — A transaction appeared before a recognized header. Request — Allow manual mapping and reusable layouts. No actual statement was requested or inspected. Model and reasoning effort unavailable. Codex used repository inspection to identify the early rejection and synthetic PDF generation with Chromium to test the replacement flow.

Changed PDF adapters, session state, both workspace views, import editor and results, styles, README, decisions, tests/mapping.test.ts and e2e/mapping.spec.ts. Synthetic unfamiliar headings and a direction column exercised mapping, explicit updates, reuse across months, changed order, invalid dates and deletion. Added guards for overlapping columns, incompatible roles, header height, order and running balances.

Local lint, typecheck, 25 Vitest checks, production build and 10 Chromium tests passed. Vite warned about the main chunk at approximately 890 kB minified. Session-only templates, positioned text without original graphics and repeated header requirements remain limitations. Actual bank compatibility is unverified. F4 full reconciliation and ledger commit remain pending.

## 2026-12-18 · F2/F3 · Feedback, Build, Test, Document

Feedback — A single unrecognized line prevented saving a seven-column layout. Request — Separate layout saving from review and allow corrections. Model and effort unavailable. Used Codex to trace the save guard and generate a fictional seven-column PDF for the production browser journey. No personal statement was used.

Changes — PDF rows and mapping adapters, Mapping, Review, Results, styles, tests/mapping.test.ts, e2e mapping and PDF tests, README and decisions. Added aliases, placeholders, review queue, original text, edit, merge, confirmed metadata exclusion, undo and save blocker guidance.

A unit test caught a second diagnostic being dropped. Combined issues per line. Chromium exposed ambiguous debit label matching. Separated the review selector label and targeted the textbox. Final local lint, typecheck, 27 Vitest checks, build and 11 Chromium tests passed. Confirmed save with an invalid debit, correction, undo and reuse without carrying the correction to the next file. Vite warned about a 894 kB main chunk. Session-only formats and temporary corrections, no real-bank compatibility claim. No F4 work.

## 2026-12-18 · F2/F3 feedback and regression testing

Reported page 2 header rejection with a wrapped branch label. Used Codex to inspect header matching and exercise a fictional two-page PDF in Chromium. Model and effort unavailable. Updated PDF mapping and line reader, mapping tests, README and decisions. Verified a wrapped heading, fragmented single-line repeat, aligned continuation and rejection of swapped columns. Local lint, typecheck, 28 Vitest tests, build and 12 Chromium tests passed. Main bundle size warning persists. Actual statement not inspected. Unknown leading content on continuation pages remains unsupported.

## 2026-12-18 · F2/F3 continuation feedback

User reported later pages contain records without repeated headers. Codex traced the first-payment gate and replaced it with row-level review in the PDF mapping and row adapters. Tested using fictional three-page rows and a two-page Chromium fixture containing a page number, continuation fragment, missing amount and later valid transaction. Lint, types, 29 Vitest tests, build and 12 Chromium tests passed. Main chunk size warning remains. Actual statement not accessed. Headerless column order remains an assumption. Model and effort unavailable.

## 2026-12-18 · F3 opt-in persistent layouts

Request — Offer temporary and remembered mapping settings without persisting financial content. Used Codex for a field-level storage review, strict Dexie adapter, UI and synthetic IndexedDB tests. Model and effort unavailable. Changes cover storage/formats, PDF mapping type, Preview, Mapping, private session wording, CSS, browser and unit tests, docs.

The initial storage test used unavailable Playwright type fields, so it now reads IndexedDB directly. The refresh test initially selected the file before reader readiness. Waiting for the enabled picker verified next-month reuse. Final lint, typecheck, 30 Vitest checks, build and 14 Chromium tests passed. Inspected exact persisted keys, checked synthetic markers were absent, rejected extra fields and stale writes, verified no database for session-only use, reload with empty accounts and statement, device deletion and return to session-only. Main bundle warning about 997 kB persists. Browser restart, quota and eviction not tested. Settings are unencrypted, origin-specific and user labels must be generic. No F4 work.

## 2026-12-18 · F2/F3 wrapped Particulars feedback

Reported truncated names and impractical row-by-row correction. Used Codex to inspect grouping, implement layout-wide preferences in PDF and template adapters and mapping UI, and exercise synthetic lines and browser previews. Model and effort unavailable. A numeric suffix fixture initially placed the token center in the debit column. Corrected its synthetic width and retained a standalone-number rejection test. Verified wrapping around dates and three-line names on a headerless second page. Lint, typecheck, 32 Vitest tests, build and 14 Chromium tests passed. Main bundle size warning persists. Ambiguous cross-page text still needs review. No personal PDF was inspected.

## 2026-12-18 · F2/F3 feedback · Page breaks

User reported ambiguous multi-line Particulars and requested removal of statement corrections. Codex inspected the page-local grouping logic and added cross-page source-preserving joins, removed the correction UI and updated the mapping and PDF tests. Model and effort unavailable. Typecheck caught an accidentally removed import during cleanup. Restored it and verified lint, typecheck, 34 Vitest tests, build and 14 Chromium tests. Synthetic coverage includes forward/backward joining, dates and amounts, disabled wrapping and a headerless page. Main bundle warning persists. Actual statement not inspected. Layout assumptions can still misassign names.

## 2026-12-18 · F2/F3 page-break follow-up and preview filtering

Reported incomplete wrapped text after page breaks and requested filters. Codex inspected the adjacency threshold, added a saved placement rule and updated the preview, PDF and storage adapters, tests and docs. Model and effort unavailable. Synthetic checks cover uneven spacing, wide margins, cross-page search and combined filters. First Chromium run failed on the direction selector. Added explicit accessible labels. Final lint, typecheck, 35 Vitest checks, production build and 15 Chromium tests passed. Main bundle size warning remains. No personal statement was inspected. Ambiguous or numeric-only fragments may remain excluded.

## 2026-12-18 · F2/F3 new payment at page start

Feedback — Leading text belonging to a new transaction was attached to the previous page. Codex updated joinPageBreak in rows.ts and tests/mapping.test.ts to prefer a close same-page payment in automatic mode and split separated runs. Explicit placement remains authoritative. Model and effort unavailable. Lint, typecheck, 36 Vitest tests, build and 15 Chromium tests passed. Synthetic fixtures only. Equal spacing may still be ambiguous.

## 2026-12-18 · F4 · Plan, Build, Test, Document

Request — Normalize, reconcile, check duplicates and commit a statement. Codex inspected SRS checks and the existing memory repository, implemented domain arithmetic and browser approval, then used synthetic unit and Chromium tests. Model and effort unavailable.

Files — domain/ledger/reconcile, PDF extraction and mapping, repository contract and memory adapter, session and private shell, import approval, statement helpers, preview and ledger, styles, tests/reconcile.test.ts, e2e/ledger.spec.ts, README and decisions.

Typecheck caught a missing file hash state declaration during wiring. Restored it and ran the full suite twice. Final lint, typecheck, 42 Vitest checks, production build and 18 Chromium tests passed. Verified ₹810 discrepancy and source highlighting, identity multiplicity, negative and missing balances, unsafe arithmetic, disconnected periods, full demo import after filtering, replay guard, undo, partial overlap, private refresh and empty browser storage after private commitment without remembered settings.

Limits — Synthetic inputs only. Currency assumed INR. Summary recognition is limited to basic English labels. Interleaved same-day overlaps can require a consolidated statement. No persistent ledger, transaction editing, classification or hosted checks. Vite warned about the main chunk at about 1,016 kB. Next F5.

## 2026-12-18 · F4 feedback · Private file workflow and approval UI

User reported excessive scrolling and unclear availability outside demo. Codex traced the private file path, moved approval into a dialog, added account creation, and tested a synthetic local PDF through the private picker at 360 and 1280 px. Changed private shell, preview, mapping, approval, ledger, CSS, browser journeys and docs. Verified viewport fit, focus restoration, preserved inputs, mismatch navigation, replay, overlaps and committed transactions. Lint, types, 42 Vitest tests, build and 20 Chromium tests passed. Bundle warning persists. Actual bank layouts unverified. Model and effort unavailable.

## 2026-12-18 · F4 optional partial imports

Synthetic private PDF with three lines and one invalid balance. Chromium verified consent is initially required, an incorrect closing balance still blocks approval, two rows commit with partial coverage and one skipped line, and refresh clears the ledger. Scoped preview assertions to visible messages after three tests matched hidden dialog content. Final checks passed for lint, types, 42 unit tests, production build and 21 Chromium tests. Vite warned about the 1,019 kB main chunk. Real statements untested. Skipping a genuine movement can still cause a blocking balance difference.

## 2026-12-18 · F3 and F4 workspace usability

Shortened import guidance and aligned form controls. Chromium measured 44 px preview controls, one, two and four columns at 360, 768 and 1280 px, respectively, without document overflow. A synthetic private PDF test caught the approval footer intercepting account creation. Moved destination selection first and confirmed that the new nickname appeared in the confirmation and received the committed transactions. Lint, typecheck, 42 unit tests, production build and 22 Chromium tests passed. The main bundle size warning remains. Other browser engines and first-time user comprehension were not tested.

## 2026-12-18 · F14 encrypted local vault preview

Implemented optional vault storage, locked picker, encrypted layouts, passphrase-based backup and separate-vault restore. Kept temporary mode and demo. Synthetic Chromium runs exposed field ordering in new-vault comparisons and an unwanted PDF worker restart during layout saves. Fixed both before the final run.

Final local results — lint, typecheck, 45 unit tests, production build and 25 Chromium tests passed. Verified authenticated decryption failure on changed record IDs, ciphertext and revisions, wrong passwords, bounded KDF parameters, unknown versions and truncated backups. Tested a synthetic PDF offline after asset loading, committed transactions and a saved mapping, inspected IndexedDB for synthetic markers and checked empty localStorage, sessionStorage and Cache Storage. Confirmed reload and unlock, independent encrypted download, restore to a fresh Chromium profile and deletion verified after reload. Two tabs rejected stale writes and propagated locks. Injected a quota exception during an IndexedDB write and aborted a test schema upgrade. Both left the original records unchanged.

Limits — local loopback evaluation with synthetic data only. No independent security review, deployed CSP review, target-device performance benchmarks, real device quota exhaustion, full browser restart test or non-Chromium testing. No previous vault version exists to migrate. Encrypted snapshot writes and backups have size limits. Vite warned about the roughly 1,033 kB main bundle. Do not release protected personal storage until reviewed.

## F5 · Transaction explorer and encryption guide

Added the Markdown architecture guide with three Mermaid diagrams. Synthetic tests covered a ₹2,500 parent split into ₹1,500, ₹600 and ₹400, rejection at ₹2,499, category filters, undo, correction reasons, balance mismatch detection, linked settlement removal, feedback and model invalidation, cash duplicate indicators and aggregate over-refunds. Tested the cash and split controls in Chromium at 360 and 1280 px. Fixed mobile allocation access, empty session labelling and undo during a second preview. Verified edited merchant and undo history survive encrypted backup restore without exposing the marker in browser storage.

Final local run passed lint, typecheck, 49 unit tests, production build and 27 Chromium tests. Main bundle warning persists at roughly 1,051 kB. Manual categories only. Transfer suggestions use a three-day window. Batch removal resets the undo stack. No real financial files or other browser engines tested. Vault security review remains pending.

## F6 · Merchant Manager and categories

Implemented workspace directory, normalized exact matching, protected retrospective previews, category hierarchy, built-in overrides and a pending model view. Synthetic tests covered Shree Balaji Supermarket and BALAJI STORE, confirmed-label protection, disabling rules, undo, Unicode collisions in both orders, merge, alias splitting, reset defaults and referenced category archival. Chromium exercised creation, import, matching and retrospective confirmation at 360 and 1280 px. An initial test locator was corrected to select the Category combobox by accessible role. Offline vault testing checked for a synthetic merchant marker in storage and recovered the rule after encrypted backup restore.

Final checks passed for lint, typecheck, 53 unit tests, production build and 29 Chromium tests. Vite warned about the roughly 1,069 kB main bundle. Exact full-description debit matching only. Pending change count tracks directory operations, not training examples. F7 channel extraction, fuzzy matching and F9 training have not been implemented. Security review and other browser engines remain outstanding.

## Merchant suggestions after private upload

Synthetic cases cover mixed POS and UPI references, meaningful digits, separate Swiggy and Instamart services, a hyphenated UPI narration, gateway and P2P exclusions, alias matching and disabled rules. At 360 px the private PDF workflow grouped two Balaji Store payments, offered a separate Swiggy suggestion, showed source examples, retained an alias after renaming and updated two rows after confirmation. Final lint, typecheck, 56 unit tests, production build and 30 Chromium tests passed. The bundle warning remains. Recognition is heuristic, limited to selected patterns and local brands. Real bank statements and other browser engines remain untested.

## Dynamic merchant discovery and simplified review

Replaced brand-specific hints with recurring names and phrases. Synthetic tests verify single brand occurrences are not suggested, repeated phrases yield editable variants, one-time fuzzy search works and a reference-only or ambiguous payment does not become a merchant. Chromium checked the dark green Add merchant backgrounds, fuzzy search in suggestions and the ledger, Investment selection and removal of manual kind fields. Lint, typecheck, 57 unit tests, build and 30 Chromium tests passed. Vite warned about the 1,101 kB main bundle. Synthetic data only. Phrase grouping may combine unrelated merchants or miss abbreviated names. Existing explicitly saved rules remain unchanged.

## Combined suggestions and inline categories

At 360 px in Chromium, selected WWW XYZ and XYZ from a synthetic PDF, created Hobbies / Art supplies in the combined form, previewed four matches, confirmed and verified four XYZ entries. Unit tests checked exact future matches for both variants and rejected a duplicate child name without advancing the workspace revision. Lint, typecheck, 58 unit tests, production build and 31 Chromium tests passed. Existing bundle warning remains. Other browsers and real statements untested.

## Bulk merchant assignments and vault format reuse

Synthetic Chromium testing at 360 px selected three fuzzy matches, excluded one, assigned two rows and undid the labels. Unit coverage rejected an assignment containing a protected row without saving the rule and verified that an unrelated description did not become an automatic alias. A separate browser test saved an encrypted layout, reloaded and unlocked, changed the header on the next PDF, verified the stored format remained selectable and checked the manual review gate. A later matching PDF still selected the original version automatically.

Lint, typecheck, 59 unit tests, production build and 33 Chromium tests passed. The existing Vite chunk-size warning remains. No real statements were tested. Changed columns still require checking and may need adjustment.

## F3, F4 and F6 feedback verification

Lint, TypeScript checks and production build passed. Vitest passed 60 tests across 11 files. Playwright passed 33 Chromium tests using synthetic data. Coverage includes deleting a merchant with both selected and automatic payments, preserving unrelated labels, searching with out-of-order misspellings, bulk keep/reset/exclude on a partial overlap, keyboard section navigation, saved picker visibility and wrapped-description checkbox alignment at 360 and 1280 pixels.

Limits include Chromium-only layout checks and possible fuzzy false positives. Numeric or very short terms require literal substrings. Previously deleted rules with stale labels are not migrated. Vite still warns about the main bundle size.

## F4 approval footer regression

Lint, typecheck, unit tests, build and all 33 Chromium tests passed. A synthetic nine-row import with eight possible overlaps exercises the scroll container at 360 × 600 and 1280 × 600. The final decision control stays above the footer with the entire approval button visible. Bulk exclusion then commits one new row. The test covers overflow with synthetic data, not a real bank file. The existing Vite bundle size warning remains.

## F6 payment search parity

Lint, type checking, 60 unit tests, production build and 33 Chromium tests passed. Synthetic search "cedar otr" found CEDAR OTHER in the ledger and eligible merchant payments. "othr cedr" exercised the labeled keyword fallback. Confirmed, linked and split rows remain protected. Fuzzy matches require review. The existing bundle size warning remains.

## F5 and F6 search visibility regression

Lint, typecheck, 60 unit tests, build and 33 Chromium tests passed. After assigning two synthetic payments, the browser compared all three matching descriptions in order between Explorer and Add merchant. Both confirmed rows stayed visible and disabled. Select all checked only the remaining payment. Comparison covers free text on committed rows with other Explorer filters cleared. The existing bundle size warning remains.

## F6 explicit selection regression

Lint, typecheck, 61 unit tests, build and 33 Chromium tests passed. On synthetic data, Select all assigned three matches including two confirmed payments to a different merchant. The preview showed both previous assignments. One undo restored them. Unit coverage includes mixed transaction types, preserved splits and links, stale selections and automatic matching protection. Browser testing used Chromium. The existing Vite bundle size warning remains.

## F5 and F6 merchant category synchronization

Lint, typecheck, 62 unit tests, production build and 33 Chromium tests passed. Synthetic tests verified three reassigned payments showing Shopping, undo restoring Education, merchant edits updating existing rows, and removal of the Review column. Unit tests checked stale categories, credits, splits, linked refunds and transfers. Existing data changes require preview and confirmation. Vite still reports a large bundle.

## F7 · Classification pipeline

Lint and type checking passed. Vitest passed 66 tests across 12 files. Production build succeeded with the existing large bundle warning. Chromium passed 34 tests. The synthetic uploaded PDF test verified exact Green Basket classification and provenance, a Gren Basket spelling suggestion in Needs review, an empty category field for that suggestion, and an uncategorized generic marketplace payment.

Domain tests covered user precedence, NFKC collision rejection, version 1, payment channels, confirmed decisions, boundaries, overlapping rules, specific services, digits, weak descriptions, distance ranking and a synthetic prediction callback. No live model was used. Bank-specific layouts and ambiguous names can still cause missed or misleading matches. These fixtures do not measure accuracy on real statements. Existing ledger entries are not silently reclassified. See README for the demo path.

## 2026-12-19 · F8 review inbox and feedback loop

Implemented and verified the classification review workflow in src/domain/review.ts, ReviewInbox, Ledger, TransactionEditor, Merchant Manager, session, repository and workspace routing. The request was to implement SRS F8. Used the current Codex session for repository changes and synthetic regression tests. Reasoning effort, commit and PR identifiers were not recorded.

Lint, type checking and production build passed. Vitest passed 71 tests across 13 files. Chromium passed 36 tests. New browser coverage at widths 360 and 1280 verifies grouped repeated merchants, skip and reopen, explicit earlier scope, preview, consent, undo and split allocations. Desktop also verifies encrypted vault reload and unlock before undo. Unit tests cover single-entry scope, future exact aliases, stale revisions, conflicts, training opt-out, withdrawal, pending counts, dependent model invalidation, changes following later imports and batch removal.

Limitations include Chromium-only browser coverage, synthetic data, and conservative merchant extraction. The F9 model trainer is not implemented. Model invalidation tests use synthetic candidate records. Withdrawing consent clears the entire model collection until finer-grained lineage is available. Only unchanged remembered rules are reversed. Vite still warns about the main bundle size.

## 2026-12-19 · F9 postponed and F10 cash flow

The user requested removal of training screens and a cash-flow dashboard with traceable evidence. Updated workspace routing, Merchant Manager, review and ledger controls, synthetic fixture classification, cash-flow domain calculations, dashboard and evidence drawer. Added Vitest and Playwright coverage with synthetic data. Used the current Codex session. Reasoning effort and commit identifiers were not recorded.

Lint, TypeScript checks, production build, 75 unit tests and 39 Chromium tests passed. Browser checks at 360 and 1280 pixels verified October and November, ₹3,200 lower surplus, 29.17% November rate, ₹1,27,500 savings covering 3 months, evidence search, category correction and immediate refresh. Moving Stream Plus changed the digital-services impact from −₹300 to −₹51 and added −₹249 under Entertainment. A separate synthetic private upload verified partial coverage, EMI and unavailable rate. Domain tests covered missing periods, account gaps, transfers, investment movements, splits, linked refunds, exact signed offsets, zero residual and overflow. Merchant and inbox tests checked removal of model and training controls.

Limitations include Chromium-only checks, synthetic data, a Vite main bundle size warning and no performance benchmark. Existing encrypted legacy settings are retained. Dashboard commitments use labels pending F11. Savings are session input for an open report. No simulation or projections are included. Incomplete coverage and unresolved movements suppress definitive explanations.

## 2026-12-19 · F11 recurring payments and subscriptions

Implemented the requested monthly detector, service timelines, conditional price alerts, overlap checks and reversible decisions in src/domain/recurring.ts, Recurring.tsx, Dashboard, cash-flow facts, session, workspace repository, routing and encrypted validation. Used the current Codex session for implementation and synthetic verification. Reasoning effort and commit identifiers were not recorded.

Lint, type checking, all 81 unit tests, production build and all 43 Chromium tests passed. Browser tests covered 360 and 1280 pixel demo flows, November provisional and December sustained alerts, scoped dismissal undo, manual plan separation, overlap and encrypted vault reload. The demo shows ₹199 → ₹249, +25.13%, conditional +₹600 per year. The independent Cloud Box increase is ₹250. Unit tests include leap and non-leap months, four-day tolerance, nearest unused candidates, ties, duplicate pages, skipped cycles, variable services, everyday purchases, merchant drift, linked refunds, later price changes and account commitments.

### Synthetic monthly-v1 benchmark

Used tests/recurringBenchmark.test.ts with 20 separately labeled synthetic service histories held out from detector implementation. Twelve are monthly and eight irregular. One-to-one matching used transaction-ID intersection over union of at least 0.8. Series counts were 11 TP, 1 FP and 1 FN. Precision and recall were both 91.67%. The irregular Central Eats pattern matched three dates by coincidence. School Van missed the four-day window. The separate service, change month and new amount evaluation had five labeled increases, 5 TP, 0 FP and 0 FN, yielding 100% precision and recall. Zero denominators return unavailable. These small synthetic samples do not establish real-world accuracy.

Limitations include monthly patterns only, dependence on consistent merchant identity, manual allocation for ambiguous plans and Chromium-only browser verification. Gaps can reflect missing data. The detector cannot establish whether a service is wanted or whether overlapping plans are redundant. The existing large-bundle warning remains.

## F11 simplified recurring payments verification

Lint, type checking, production build, 82 unit tests and 43 Chromium tests passed. Synthetic browser coverage included 360 and 1280 pixel layouts, a ₹3,600 conditional annual increase in the November demo, automatic subscription labels, ignoring and restoring a price change, splitting plans and persisting an edited type across encrypted vault reload. Unit tests verified signed decreases and repeated lower charges. Payment types depend on available categories. Ambiguous series and ignored payments are excluded from the monthly summary. No real statements were used. The existing Vite bundle size warning remains.

## F12 · What-if simulator

Lint, TypeScript and production build passed. Vitest passed 87 tests in 17 files. Playwright passed 45 browser tests. The F12 demo at 360 and 1280 pixels covered comparison, reset, saving and reopening. Unit cases covered incomplete coverage, investment choices, salary isolation, EMI replacement, invalid terms, conflicts, stale revisions and encrypted backup recovery.

Synthetic November 2026 results matched the SRS. Raising rent by 20% produced ₹21,600 rent, ₹46,100 spending and 23.17% surplus. With income paused and ₹1,27,500 liquid savings, runway fell from 3 to 2.77 months and the three-month deficit reached ₹10,800. A ₹1,20,000 loan over 12 months at 0% produced a ₹10,000 EMI.

Limitations include synthetic data only, Chromium browser coverage and a Vite bundle size warning. The projection repeats a single monthly budget. It does not model seasonal changes or loan payoff schedules. Salary detection depends on labels and descriptions.

### F12 · Estimates with pending review

Lint, type checking, 88 unit tests, production build and 46 Chromium tests passed. The synthetic vault test counted a ₹500 EMI, excluded one unresolved movement and verified that the estimate warning remained after saving, refreshing, unlocking and reopening. Unit tests covered pending review with full and partial coverage and an empty selection. Results use posted classifications and do not extrapolate missing days. Incomplete data can understate income or expenses. The Vite chunk size warning remains.

### Category-based reporting and F12 adjustments

Lint, type checking, 91 unit tests across 17 files, production build and all 47 Chromium tests passed. Synthetic tests covered income rules on credits, legacy row and undo migration through encrypted backup validation, custom income subcategories, split allocations, parent conflicts, investments and overlapping adjustments. At 360px the browser test combined a 10% salary increase, 20% fuel reduction and ₹500 freelance income, verified ₹54,700 surplus and restored the ₹49,000 baseline on reset.

Only synthetic inputs were used. Old credits assigned unrelated expense categories may need recategorization. Expense adjustments hold linked refunds fixed. The simulator repeats one month's amounts. Vite still reports a large bundle.

### F6, F10, F11 and F12 · Category visibility and graphs

Lint, type checking, 92 unit tests and production build passed. All 50 Chromium tests passed after correcting the new test to target the subcategory combobox by accessible name. Synthetic coverage included legacy category IDs and conflicting archived labels, selecting Salary and custom Tutoring in Merchant Manager, entering and filtering Tutoring income, and seeing the same amount in the simulator.

At 360px and 1280px, the graph tests checked visible bars, horizontal fit, exact value tables, Stream Plus filtering, a ₹50 price increase and the recalculated ₹13,900 surplus with 20% higher rent. History is limited to six months of available data. No real statements were used.

### F11 · Change payment type on ambiguous series

Lint, type checking, all 92 unit tests, production build and all 50 Chromium tests passed. Synthetic ties retained their warnings and stayed outside commitments and price alerts. The browser test changed an extra-payment series to Rent, checked the review label and graph exclusion, undid the change and split the plans. Ignore and restore for price changes passed at 360px and 1280px. The existing Vite chunk size warning remains.

### F11 and F12 · Five payment types and savings projections

Lint, type checking, production build, 93 unit tests and 51 Chromium tests passed. Synthetic chart tests at 360px and 1280px checked all five payment types and filtered subscription values. The mobile simulator test used ₹70,000 salary, ₹20,000 rent and ₹10,000 starting savings. Projected ending savings changed from ₹86,500 after three months to ₹61,000 after two and survived scenario selection. Unit tests covered other income, fractional rupees, negative inputs, double counting and a four-month income pause. Projections assume the same budget each month and retain all spare cash.

### F11 and F12 · Posted payment coverage and guided simulation

Lint, type checking, production build, 94 unit tests and 52 Chromium tests passed. A synthetic month with ₹250 regular, ₹70 subscription, ₹18,000 rent, ₹6,000 EMI and ₹950 electricity produced the expected five graph values. Changing Rent to EMI moved ₹18,000 to the EMI column once. Tests covered ambiguous payment opt-in, visible type selection and undo, an encrypted vault, and live simulator calculations at 360px and 1280px. A 20% rent increase showed ₹60,000 minus ₹46,100 as ₹13,900 surplus.

The private statement was not accessed. Category-only groups reflect recorded labels and do not establish a future schedule. Ambiguous payments can contain duplicates. The simulator repeats a single month.

### F10 · Surplus comparison labels

Lint, type checking, production build, 96 unit tests and 52 Chromium tests passed. Synthetic unit cases covered income and expense direction, unchanged and missing values, growing and shrinking deficits, break-even and crossing zero. Tests at 360px and 1280px verified the comparison fits, changes open source evidence, and category corrections update the wording and amounts. Partial imports retain the coverage warning. The Vite bundle size warning remains.

### Dark theme and workspace navigation

Lint, TypeScript, 96 unit tests, production build and all 54 Chromium tests passed with synthetic data. New tests at 360px and 1280px verify dark mode, switching between sections, report width and retention of a ledger search. Existing checks cover PDF import, merchant matching, review, charts, scenarios and vault recovery. The first browser launch lacked access to the installed Chromium. The successful run used the installed browser with a separate preview port (4281). A duplicate vault status label found during testing was replaced with a lock action.

Reviewed the [desktop dashboard](dashboard-desktop.png) and [mobile dashboard](dashboard-mobile.png). Other browser engines and physical mobile devices were not tested. Vite still warns about bundle size.

### Follow-up statements, merchant matching, review and recurring credits

Lint, typecheck, all 99 unit tests, the production build and all 57 Chromium tests passed. Used synthetic data only. Chromium ran on an isolated preview port (4281) because another preview had occupied the default port.

- F5–F7 tested the separate explorer, an empty personal merchant catalog, exact names and aliases on a second statement, and confirmation of just three new alias matches. Both a 360px temporary session and a 1280px vault reopened after refresh assigned all nine expected rows. Confirm changes remained visible at both scroll positions.
- F8 checked that a fuzzy match and an unknown description appear in different tabs. Skip, remember, split and undo also passed.
- F11 checked credit and debit separation, changing references, a credit-only uploaded PDF, salary in the demo, reporting cutoffs, suppressed price alerts and independent ignore decisions.

Descriptions without a stable source can miss a match. Similar normalized descriptions can group unrelated credits. Inspect payment history before relying on a group. No physical devices, other browser engines or personal statements were tested. The Vite bundle size warning remains.

### F11 · Explicit debit and credit changes

Lint, typecheck, build, 101 unit tests and 57 Chromium tests passed using synthetic data. The browser run used the isolated preview on port 4281. At 360px and 1280px the demo showed a ₹300 increase in recurring spending, ₹50 more for Stream Plus and unchanged salary. A synthetic uploaded PDF showed ₹500 more received (50.00%), partial coverage and an unchanged earlier month. Unit tests covered both directions, rounding, zero baselines, year boundaries, missing months and unsafe totals.

Comparisons use recorded amounts through the cutoff against the previous calendar month. A partial period can understate the final total. Vite still warns about bundle size. No other browser engines or personal files were tested.

### F11 · Historical changes visible on opening

Lint, typecheck, production build, 101 unit tests and 57 Chromium tests passed. The demo debit tests at 360px and 1280px verified earlier comparisons with history closed. The synthetic PDF credit test verified an earlier comparison before opening history and the original description after opening it. Used an isolated preview on port 4281. Other browser engines were not tested. The Vite bundle size warning remains.

### F13 · Public economic context and historical comparison

Lint, typecheck, production build, 104 unit tests and 59 Chromium tests passed. An isolated production build with the events directory omitted passed all 57 non-F13 browser tests. Used preview ports 4281 and 4292. An invalid URL originally threw during validation. The final parser rejects the record and continues.

Checked the combined general CPI rows in the [August 2026 release](https://www.mospi.gov.in/uploads/documents/productChartTable/1789491079168-Press%20Release%20of%20CPI%20for%20August%202026.pdf) and [August 2024 release](https://mospi.gov.in/sites/default/files/press_release/CPI_PR_12sep24.pdf). The provisional August values and final July rates were 4.82% and 4.45% in 2026, and 3.65% and 3.60% in 2024. The releases use 2024 and 2012 reference bases respectively.

Reviewed the [desktop](economic-context-desktop.png) and [mobile](economic-context-mobile.png) layouts. With the browser offline after startup, both widths displayed dates and sources, previewed a synthetic 10% spending increase from ₹1,000 to ₹1,100, carried the assumption to F12 and returned to an unchanged ledger. No external request occurred in that flow. Source links were verified without clicking them in the private workspace.

The archive is static and limited to this pair of releases. External PDFs require internet access. No other browser engines, physical devices or personal statements were tested. Vite still warns about bundle size.

### F13 · Home and Spending estimate

Lint, typecheck, 104 unit tests, production build and 60 Chromium tests passed on a synthetic workspace. Verified the Home link at 360px and 1280px, direct entry at /#/context, and the offline path through Transactions → Spending estimate → What-if simulator. Updated the public screenshots for both widths. The prior click failure could not be reproduced independently. The new Home link works without workspace state. The build still warns about bundle size. No other browser engines were tested.

### F13 · Inflation charts and spending benchmarks

The [desktop](economic-context-desktop.png) and [mobile](economic-context-mobile.png) screenshots show the dedicated Economic context page. The India trend uses combined CPI and CFPI readings from the [April](https://www.mospi.gov.in/uploads/PressRelease/CPI%20Press%20Release%20of%20April%202026.pdf), [June](https://www.mospi.gov.in/uploads/documents/productChartTable/1783940849817-Press%20Release%20of%20CPI%20for%20June%202026.pdf) and [August](https://www.mospi.gov.in/uploads/documents/productChartTable/1789491079168-Press%20Release%20of%20CPI%20for%20August%202026.pdf) 2026 MoSPI releases. The historical comparison retains the August 2024 source.

Checked August 2026 annual rates for [US CPI-U](https://www.bls.gov/news.release/archives/cpi_09112026.htm), [UK CPI](https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/consumerpriceinflation/august2026), [Canadian CPI](https://www150.statcan.gc.ca/n1/daily-quotidien/260914/dq260914a-eng.htm) and [euro area HICP](https://ec.europa.eu/eurostat/en/web/products-euro-indicators/w/2-17092026-ap). This is a fixed comparison period, not a live feed.

Lint, typecheck, build, 105 unit tests and 60 Chromium tests passed. Tested offline navigation in both directions at 360px and 1280px, eight source links, chart values, benchmark switching, the INR 2,000 to 2,119 food example and the personal estimate through F12. During testing, returning to Overview failed until scroll handling was corrected. Source checks now distinguish publishers with the same publication date. Used synthetic transactions only. Other browsers and physical devices remain untested. Vite still warns about bundle size.

## F14 Pages vault availability

Verified the live HTTPS response included the expected CSP before rollout. Lint, typecheck, 109 unit tests, production build and 61 Chromium tests passed on local preview port 4284. Served local assets under simulated HTTPS origins to verify a branch preview was rejected and a synthetic production vault could be created, reloaded and unlocked. The existing bundle size warning remains. This does not constitute an independent security review.

## Cloudflare Pages readiness

Production build passed with the existing bundle size warning. Verified dist/_headers matches public/_headers byte for byte. No Git remote or connected Pages project was available. Hosted header enforcement, browser behavior and automatic deployment after a bot merge remain unverified.

## F13 automatic merge checks

Lint, typecheck, 109 unit tests, build and 60 Chromium tests passed with synthetic workspaces on alternate port 4282. Tested threshold boundaries, missing comparisons and month gaps. Workflow YAML parsed and Bash syntax passed. Vite reported a large bundle. No GitHub remote was configured, so hosted permissions, PR creation, failure notifications and squash merging remain unverified.

## F13 official inflation refresh, 2026-12-19

Fetched all five live public endpoints without keys. The first snapshot spans January to November 2026. October US annual change is unavailable. A repeat call returned No changes. Checked workflow YAML syntax locally. GitHub scheduling, permissions, draft creation and deployment remain untested because this workspace has no remote.

Lint, typecheck, 108 unit tests, production build and 60 Chromium tests passed. Browser checks used an alternate preview port 4281 and synthetic statements. F13 opened offline at 360 and 1280 pixels, checked the latest headline, switched to the release archive and applied the current food benchmark locally. Vite still reports a large bundle warning.

## F14 and F15 · Workspace settings and release checks

Scope requested after the inflation deployment was F14 and F15 only. F9 remains deferred. Built Privacy & storage with session-scoped idle controls, saved layout removal, temporary clearing and encrypted backup access. Kept deletion and recovery behind the vault lock. Added strict offline request checks and a Pages smoke workflow. See [release instructions](release.md).

On Windows with Node 24, lint, typecheck, 113 unit tests, production build and 64 Chromium 160.0.8195.19 tests passed. Vite still reports large chunks. The initial vault settings test selected a PDF before the worker was ready. Waiting for the enabled picker fixed the test. Chromium covered a 360 px offline import, cancellation and clearing, two-minute timeout, encrypted layout deletion and backup controls.

Playwright Firefox 162.0 passed both demo widths and the vault settings case. The private import completed but failed the zero-network assertion with six offline XHR attempts to ff.kis.v2.scr.kaspersky-labs.com. No corresponding reference was found in source or package manifests. A simple loopback HTML control did not reproduce the activity. Attribution and transmission remain unverified. No exception was added. Repeat on the clean Linux PR runner before release. The new idle case was added after the Firefox run.

Release smoke workflow YAML parsed and Playwright discovered ten deployed checks. Hosted checks, post-merge deployment verification, independent security review, physical mobile testing, recording and release tagging are outstanding.

## Manual automation test mode

Ran the updater against all five live feeds using a temporary copy of the published snapshot. It emitted routine=true and only verifiedAt changed. YAML parsing, Bash syntax, lint, typecheck, 113 unit tests, production build and 61 Chromium tests passed. The existing bundle size warning remains. Tests cover repeat verification, stale feeds and revised observations. Actual App authentication, protected merge and deployment require a manual run after setup merges into main.

## Protected inflation merges

Confirmed the public main rules require the GitHub Actions verify check, up-to-date branches, squash and resolved conversations with zero approvals. YAML parsing and Bash syntax checks passed. Local lint, typecheck, 111 unit tests and production build passed with the existing bundle size warning. Mocked GitHub responses covered pending, failed, skipped, wrong commit, edited PR, advanced base, blocked, closed, draft and successful SHA-bound merges. First browser run reported a pending route from the simulated vault origin test. After waiting for route cleanup all 61 Chromium tests passed. The installation token, hosted PR trigger and actual protected merge need a configured GitHub App and a changed snapshot to verify.

## Monthly inflation schedule and deployed private import

Validated the monthly cron and manual trigger in the workflow YAML. In fresh Chromium on https://arthatrace.pages.dev/#/private, observed no page requests from synthetic PDF selection through one second after commit. localStorage and sessionStorage entry counts and IndexedDB database count were all zero. This test excludes vault mode, saved layouts, browser cache and other workflows. No application code changed.
