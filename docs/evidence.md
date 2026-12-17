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
