# Engineering decisions

## 2026-12-17 · F0

- Keep the original SRS at the project root. Follow section 13 in feedback-sized slices.
- Isolate Git history from the parent Desktop repository. Review staged paths before each commit.
- Configure Vite directly in this folder. Hash routing keeps static hosting simple. Bundle all browser dependencies locally.
- Generate selectable PDFs during dev and build. Keep expected amounts and balances in tests, outside the public build. September includes two similar purchases and a refund. October and November retain the SRS golden values.
- Avoid a temporary importer or hardcoded dashboard. PDF.js text checks are fixture tests only. F2–F4 must supply the same import path to demo and private modes.
- Until F1 and F14 are ready, expose only synthetic downloads. Reset currently restores the layout selection. Revisit reset and isolation once mutable workspace data exists.

## 2026-12-18 · F1 and F14 memory foundation

- One repository per mounted session. Zustand exposes temporary UI state. Leaving a route locks its repository. A new tab cannot access another tab's workspace.
- Private lock ends the session permanently because there is no encrypted copy. Clear requires confirmation. Session timeout starts at ten minutes and checks elapsed time when the tab becomes visible.
- Publish detached snapshots after validating the whole mutation. Copying the workspace on writes favors simple rollback at this stage. Benchmark before large imports. Block undo with dependent feedback until reversal rules exist.
- Later features must validate full template, merchant, feedback and candidate schemas before accepting external inputs. These operations currently provide internal storage only.

## 2026-12-18 · F2 PDF preview

- Use the same PDF.js extraction path for both modes. Demo fetches a bundled sample. Private mode opens one local File after the same-origin worker is ready. Only text content is requested. No PDF viewer, scripting engine, remote fonts, OCR, attachment handling or embedded link navigation.
- The preview component owns the worker. Its React key binds the revision and demo layout. Each request has a unique AbortController. Cancel destroys the document task, and replacing the component terminates its worker. Discard full document bytes after extraction and retain only reconstructed cells and source tokens in memory.
- Group top-left normalized text baselines within one third of median height. Recompute header boundaries per page. Accept recognized page and closing footers near the bottom. Reject unknown table lines and uncertain page continuations. Keep duplicates and source order for later review.
- Rotation support covers quarter turns. Header labels must be recognizable as individual text items. Full column editing and date interpretation remain downstream. A plausible row is not proof of a correct financial statement.

## 2026-12-18 · F3 mapping and F2 recovery

- Retain selectable lines in the mounted preview so failed header inference can be corrected locally. Render the PDF text layer with boundary guides and a keyboard-accessible list. No embedded PDF viewer or original file persistence.
- Store session layouts in the ephemeral Zustand store. Save header labels, horizontal positions, boundaries, bindings and conventions. No example transactions or account IDs are needed. Require explicit updates and bump the version. Reset and lock drop layouts.
- Try a unique header and geometry match before generic field suggestions. Ambiguous dates require a format. Validate parsed calendar dates, direction, order and adjacent running balances before saving. Reject a header selection that consumes detected payments.
- Require repeating headers with stable geometry. Layouts with missing headers, single fused text items spanning several fields, unexpected footers or custom encodings may remain unreadable. Indistinguishable day/month permutations cannot be detected from values alone. Review the date setting before relying on the preview.

## 2026-12-18 · F2/F3 review refinement

- Supersedes the F3 requirement that every transaction must validate to save a format. Retain structural, header, date selection and naming checks. Always revalidate rows on reuse. A saved layout says nothing about reconciliation.
- Identify review items by page and one-based extracted text line. Replay statement-only corrections from the immutable source on every preview. Keep original text available and confirm metadata exclusions. Allow manual description merges only for suitable continuation lines on the same page.
- Distinguish recoverable lines from missing text, missing page headers, unsafe header height and document limits. Never publish an apparently complete ledger from partial extraction. F4 must gate commitment on resolution and reconciliation.

## 2026-12-18 · Wrapped branch headings and continuation pages

- Determine the height of the Init. / Br heading per occurrence. A one-line repeat must not consume the first transaction. Accept split heading tokens when their ordered labels and positions match.
- A missing repeated header is allowed only on a later page starting with a payment aligned to the original date, description and monetary fields, optionally after a page number. Other leading lines block this fallback to avoid overlooking changed headings or orphan text. A headerless page cannot independently identify swapped debit and credit columns. Inspect the preview and balance warnings.

## 2026-12-18 · Headerless pages with incomplete first lines

Supersedes the first-payment requirement above. Start later headerless pages with the selected mapping and zero header lines skipped. Keep ambiguous leading text in review, never append it automatically to the preceding page. Recognize page-number labels. Continue blocking conflicting table headings. The assumed column positions still need user verification.

## 2026-12-18 · F3 opt-in device settings

User-approved amendment to the SRS F3 memory-only template rule. This session only remains the default. An explicit device save stores mapping preferences via Dexie, separate from the temporary workspace. It never enables persistent statements or transactions. Templates are visible across demo and private views on the same origin. The chosen label is visible, so use a generic name.

Project an explicit field list into a strict schema. Use a SHA-256 digest of the normalized header array for compatibility. Only the current PDF supplies header text. Require a compatible signature and positions before automatic application. Reject stale writes and unexpected fields. A failed save is reported without claiming success. Device formats are independent of the future encrypted vault.

## 2026-12-18 · Wrapped Particulars

Group contiguous description-only lines before validation. Use dated payment anchors, column alignment and gaps up to 2.8 text heights. Prefer the largest gap between adjacent payments, defaulting to first-line dates on ties. Offer first, middle and last alignment and optional no-space joining for the entire layout. Do not silently merge across pages or include standalone amounts and dates. Keep source tokens and original payment line numbers. Existing stored templates default to automatic spacing with spaces.

## 2026-12-18 · Cross-page Particulars and simplified preview

User requested removal of statement corrections. Remove the form and keep a collapsed exclusion summary. Retain incomplete status. Group only description-column text at adjacent page boundaries before reversing rows. Preserve token page numbers. Automatic mode uses the bottom and top 30% of successive pages. Explicit first/last alignment supports wider margins. These are heuristics, and uncertain middle-aligned splits and independent numeric lines can remain excluded. No new stored fields.

## 2026-12-18 · Multi-line page-break follow-up and filters

The original cross-page join stopped at large line gaps. Gather consecutive eligible description rows before applying placement. Automatic mode also accepts a leading multi-line run separated from a later payment despite a wide prior bottom margin. Store only the page-break preference with the layout, defaulting old formats to automatic. Show every source page on a joined row. Filter after validation and before pagination. Compare absolute amounts in paise. Keep filter text out of storage and URLs.

Automatic page-break detection now prioritizes the leading text immediately above a dated payment on that page. Use automatic spacing for date alignment as well. Explicit first-line or previous-payment overrides can attach the entire run backward.

## 2026-12-18 · F4 reconciliation and session ledger

- Calculate SHA-256 before handing the PDF buffer to the worker. Compare file digest within the selected account, including a second check in the repository write. The hash and normalized financial rows live only in memory.
- Reconcile before overlap filtering. Report differences as reported minus expected. Require all balances for Verified. Missing balances require explicit acknowledgement. No row correction surface was reintroduced. Mapping changes recompute the preview. Unresolved parsing issues block import.
- Request explicit decisions for reference and fallback matches. Compare normalized description, signed paise and posting date one-to-one. Preserve repeated charges. Record exclusion decisions and mark reduced coverage partial. Check adjacent balances within connected account periods independently of the original statement. Do not claim verification across gaps.
- Keep credits, including possible refunds, unclassified until later features. Preserve normalized description, value date, source page and line, reference and fingerprint. Drop preview and PDF tokens after commit. Use the same session repository for demo and private imports. Demo starts with Asha and known synthetic coverage. Private coverage initially spans observed payments and needs confirmation.

## 2026-12-18 · F4 approval navigation

The same PDF preview and F4 service support demo and private files. Expose review from a sticky preview toolbar even when mapping is incomplete. Keep the dialog mounted so account and opening/closing inputs survive closing it. Mapping changes still invalidate the review. Allow inline account creation and keep actions visible while only the details scroll. Block incomplete imports and direct the user to the mapping.

## 2026-12-18 · F4 partial imports

Allow an explicit exception for excluded lines when readable transactions remain. Show source locations and reasons before approval and retain those details in the session batch. Force partial coverage even when all readable balances agree. Keep readable running balance mismatches in reconciliation. Missing balance consent, ledger checks, overlap decisions and file replay protection still apply.

## 2026-12-18 · Account selection during review

Account nicknames group transactions within the session. Show the destination first in Review import. Select a sole account automatically, require a choice for multiple accounts and select an account just created in the dialog. Keep the destination visible beside approval when ready. Reset overlap choices and acknowledgements on account changes.

## F14 · Local vault preview before F5

Allow the protected workflow on loopback origins for synthetic evaluation only. Keep ordinary temporary and demo sessions separate. Use Web Crypto PBKDF2-HMAC-SHA-256 at 600,000 iterations with independent 16-byte salts. A passphrase-derived AES key wraps a random 256-bit data key. AES-256-GCM uses fresh 96-bit random IVs. Authenticated context binds type, version, vault and record IDs, derivation parameters and workspace revision. Keys used for data operations are non-extractable.

Store one encrypted workspace snapshot per vault plus minimal metadata in two Dexie stores. Compare prior revision and both record contents within the write transaction. Publish in memory only after successful storage. Rewriting the snapshot simplifies atomicity at the cost of write latency and memory. Limit plaintext to 32 MiB and backup files to 48 MiB. Reject unsupported versions before deriving keys. An independent backup passphrase protects a snapshot with its own salt, authenticated header and IV. Restore only after validation to a separate random vault with a fresh key.

Broadcast locks by opaque vault ID. Delete only that vault’s records atomically, reopen storage and verify absence. Other vaults can share the database. Storage eviction, full rollback of both records, compromised clients, malicious extensions, secret recovery and forensic erasure remain outside these guarantees. Review, device benchmarks and deployment controls are required before personal use.

## F5 · Transaction explorer

Use the existing ledger for demo, temporary and protected modes. Store signed integer paise on parents and positive expense allocations on children. Cash is a separate account with one removable batch per entry. Candidate transfers use opposite equal amounts within three days. Relationships need confirmation. Cash duplicate warnings use date and amount and never discard entries. Refunds on mixed purchases require an original category choice. Corrections retain original amount, reason and UTC audit time, including reversals.

Repository revisions guard edits, linked changes and removals in a single write. A stack of affected row snapshots enables undo. Removing a batch clears this stack to prevent resurrection. If removal discards feedback, invalidate all model versions because granular model lineage is unavailable before F8. Explorer facts derive from current rows. Manual labels are independent of future merchant rules.

## F6 · Merchant and category directory

Seed 14 category groups, subcategories and six versioned merchants. Store custom entries, built-in overrides, category state and the pending directory revision count inside the workspace. Merchant and Model views reuse the active workspace without unlocking another vault. No personal values enter route state.

Match exact normalized descriptions on eligible imported debits at commit. Never infer income or expense from a merchant. Reject ambiguous active aliases independent of insertion order. Declared aliases may move atomically by merge or split. Existing confirmed or manual labels, linked entries and split allocations are protected from retroactive changes. Preview and commit use the same revision-checked plan. Archiving a referenced category suspends that branch without rewriting history. Training is independent from exact matching and remains opt-in.

## F6 feedback · Merchant suggestions

Compute suggestions in memory across committed PDF debits, ranked by frequency. Show a recognized brand after one occurrence or another plausible name after two. Keep payment evidence available for inspection. Exclude linked, split, confirmed, manual, already identified and disabled names. No new training or storage path. Exact full description rules take priority over extracted names. Use the same extraction when previewing retrospective application and importing future statements. Retain independent consent for retroactive updates and training.

## Merchant discovery and review feedback

Removed the brand-specific suggestion list. Count distinct eligible payments containing each normalized phrase, preferring repeated complete names, then longer shared phrases. Include observed variants as editable aliases. Show one-off candidates only in explicit search. Existing saved merchants and the F6 built-in directory remain separate from discovery. Fuzzy matches using Fuse.js support discovery, never automatic classification.

Remove manual kind selection, the kind filter and kind column. Keep internal types for reconciliation, linked movements, refunds, investments and splits. Review now shows actual warning reasons. A dash means no current flag, without claiming a verified statement. Suppress obsolete type prompts in existing vaults without rewriting original records.

## F6 · Combined suggestions and inline categories

Keep category creation available on its own tab and inside merchant forms. Pending parents and children share the merchant save transaction. Cancelled previews and rejected collisions create no orphan categories. Suggest the shortest selected name as the editable display name and retain every selected name as an exact alias after normalization. Preserve the separate choice to apply to earlier unconfirmed rows.

## Bulk merchant assignments and saved layout visibility

Fuzzy search may nominate eligible PDF debits for manual selection, including descriptions the suggestion parser missed. A revision-checked preview limits the write to the explicitly selected IDs and protects confirmed, split and linked rows. Never turn fuzzy results into automatic aliases. Keep the rule and assignments atomic, with a single ledger undo group.

Separate the format picker inventory from header compatibility. Use matching signatures for automatic selection. Manual fallback takes headings from the current PDF, keeps saved boundaries, opens mapping review and requires explicit confirmation. Saved settings remain unchanged unless the user chooses to update them.

## F3, F4 and F6 review controls

Keep format selection and section search visible while scrolling. Bulk overlap choices write the same per-row decisions as individual review. The original statement, reconciliation checks and existing ledger remain intact.

Payment search ranks exact matches ahead of fuzzy matches and requires every normalized keyword. A confirmed custom merchant deletion unlinks rows by merchant ID, including explicitly assigned payments. Remove references in undo snapshots so reversing a later correction cannot restore a deleted merchant. Retain independently edited categories, source evidence, amounts, splits and links. A refunded purchase remains an expense for the link.

## F6 payment search parity

Use the F5 ledger phrase matcher on eligible payments first. This supersedes the requirement to match every keyword independently. Only when that search returns no eligible rows, show labeled keyword matches in any order. Search never changes automatic matching rules or assignment eligibility.

## F5 and F6 search visibility

Supersedes the eligible-only search above. Both search fields match the full committed ledger and share phrase matching, keyword fallback and date ordering. Additional Explorer filters remain local to the Explorer. Evaluate assignment eligibility after search. Show protected results with a reason and exclude them from bulk selection. Require a meaningful query before offering bulk selection.

## F6 explicit merchant reassignment

All ledger matches can be selected, including across pages and searches. This supersedes the read-only picker restriction. Explicit selection and confirmation authorize replacing the merchant on those IDs only. Preserve independent categories, splits, transfer and refund links, credits and financial evidence. Apply the merchant category to ordinary unconfirmed payments. Keep automatic rule matching and retrospective application restricted. Preview the previous merchant and save one undo group.

## F5 and F6 category synchronization

Explicit assignment now includes the merchant category and subcategory, superseding the former merchant-only handling for confirmed entries. Merchant edits offer a preview of category mismatches on existing payments identified by merchant ID. Users can opt out or undo ledger changes. Normal automatic matching still protects confirmed rows. Preserve split allocations and transfer links. Refunds inherit the purchase category. Present actionable review reasons inline and keep the review filter.

## F7 · Classification and evidence

Use normalization version 1 for NFKC, uppercase and boundary cleanup. Derive conservative kind evidence before applying an unambiguous exact rule. Preserve human decisions, linked rows and splits. A user alias may shadow an untouched built-in key. Two user rules sharing a normalized key remain invalid. Nested token spans favor the most specific name. Distinct competing rules remain suggestions.

Store applied rule ID, version, alias, channel and normalization version inside the existing transaction classification. Compute suggestion evidence in browser memory against the current directory, including on existing unclassified ledger rows. A maximum of three distinct merchants is shown with Fuse distance and score direction. Generic intermediaries and ambiguous transfers do not supply labels. An optional prediction function accepts a normalized name after fuzzy matching fails, with model ID, version and score direction. There is no active predictor before F9.

Keep transaction search separate from classification. A search hit alone never applies a category. Classification warnings use the existing review filter and transaction details. F8 owns grouped decisions and training consent.

## F8 · Review scope and feedback

Group unconfirmed, uncategorized ledger transactions by conservative F7 merchant key and payment direction. Keep weak descriptions separate. Never group by fuzzy similarity alone. Pending and skipped entries have separate scopes. Route #/review through the active workspace, keeping financial details out of the URL. Ledger alerts and PDF extraction issues remain distinct.

Preview and commit run the same plan with repository revision checks. Default to one transaction, future rule creation off and training consent off. Reuse an existing rule only if the category agrees. An exact remembered alias may extend that rule. Decline conflicting aliases atomically. Group confirmation records one consent decision. Trainable label selection returns only a normalized merchant, category ID and lineage ID. Save previous suggestion, choice, scope, timestamp and consent inside the workspace.

The ledger undo stack reverses the affected rows together. Restore an unchanged remembered rule to its previous version and recompute automatic assignments from that version on subsequent imports. Later independent rule edits take precedence. Count opted-in active feedback separately from directory changes when adjusting the pending count. Withdrawals clear model artifacts conservatively until F9 provides granular lineage. A subsequent manual edit suspends the previous label and undo may reactivate it. An explicit withdrawal persists. Batch removal clears the affected feedback and undo history.

## F9 postponed and F10 cash flow

Removed the model route, model tab, training selections, review consent screen and prediction copy. New interactive decisions do not opt into training. Existing serialized fields remain readable so prior encrypted snapshots and backup history are preserved. No trainer is invoked.

The dashboard renders revision-scoped facts on demand in the active workspace. Each fact supplies its unit, formula version, source batches, ledger IDs, contribution amounts, period and assumptions. Calculate paise with checked integer addition and ratios with Decimal half-up rounding. Missing periods have null values. Use calendar month boundaries and require full matching account coverage for definitive comparisons. The demo PDF receives declared synthetic classifications for the SRS category totals. Private files do not receive those fixture labels. A debit explicitly described as EMI is a household expense.

Route #/dashboard keeps the current session and does not put values in the URL. User-entered savings are ephemeral. The report uses actual entries and category-based commitments. Recurrence inference and simulation are separate future features. Any saved correction changes the ledger revision and rebuilds evidence and comparisons. Drawer search filters the source list only.

## F11 · Monthly recurrence v1

Use confirmed merchant names, stable merchant IDs for exact directory assignments, and explicitly labeled rent or EMI identities. Keep accounts and manually named plans separate. Ignore credits, linked reversals and refunds known by the reporting date, split allocations, payment processors and common everyday shopping categories. Match a monthly schedule from the original day with month-end clamping. Choose the nearest unused charge within four days. A run needs three consecutive cycles. Preserve source IDs and show ambiguous extra charges, ties and later missed cycles. Treat gaps as missing observations.

Compare a positive, half-up paise median of the preceding two consecutive payments with a new debit. Require each baseline payment to be within 2% of that median, and a rise of at least ₹10 and 5%. The next consecutive payment must be above baseline and within 2% of the higher payment to support a sustained finding. Suppress known variable bills, ambiguous series and one-off spikes that reverse in the next cycle. Annual differences are conditional illustrations only.

The versioned review history is optional for legacy vaults. Scope findings to account, service, plan, type and effective date. Re-evaluate after ledger edits. A plan split records selected transaction IDs under a manual plan label. Require two distinct unambiguous series for one service with at least two shared expected months before surfacing possible overlap. Keep ambiguity and overlap separate. Allow undo on individual confirmations and dismissals, and chronological undo for plan splits. Dismissals do not mask later increases. Remove references to deleted rows. No additional plaintext storage or network request is introduced.

## F11 simplified recurring payments

Replace confirmation prompts with two views, Recurring payments and Price changes. Infer a payment type from ledger labels and allow corrections through the three-dot menu. Preserve legacy review actions for vault compatibility. Show ignored items on request. Use the same stability and magnitude thresholds for decreases as increases. Monthly summaries use posted dates through the cutoff and the current service and account filters. Annual estimates multiply new positive monthly increases by twelve. They exclude decreases and stay outside the ledger.

## F12 · What-if simulator

Derive the baseline from available F10 facts and F11 payment IDs through month end. Allow estimates for any month with transactions, including partial coverage and outstanding reviews. Warn about coverage and excluded unresolved movements without extrapolating missing days. Recalculate warnings when a scenario opens. F10 coverage rules remain unchanged.

Keep inputs separate from transactions. Recalculate each change from the original integer paise amounts. Apply salary changes to income categorized as salary, wages or payroll. When none qualify, offer a separate general income change. Pause income removes all income. Contributions affect available cash separately from spending.

Repeat the simulated monthly shortfall for the selected duration, including the EMI. Warn when duration exceeds the loan term. Use decimal arithmetic and round EMI once to paise. Never infer a loan rate from policy changes.

Store assumptions, source month, account, selected payment IDs and workspace revision in the active repository. Changes to transactions, coverage or recurring decisions invalidate saved scenarios conservatively across accounts. Rebase clears removals and EMI selection and disables the loan pending review. Existing encrypted workspaces can omit scenarios.

## Category-based financial reports and scenarios

This change supersedes the separate transaction classification field in the original SRS and earlier decisions. Category and subcategory determine income, investments and expenses. Signed amounts enforce direction. Confirmed transfer and refund links preserve the relationship with the other ledger row. Splits retain their individual expense allocations. An unidentified credit stays unresolved. A recognized purchase with unknown purpose is Uncategorized and can still be reviewed. Exact income merchant rules match credits and expense rules match debits.

The protected workspace reader removes the retired field from older ledger and undo rows. Existing category labels take precedence. Unlabeled prior income, expenses and investments receive corresponding categories. Older scenarios require explicit rebasing. No additional personal storage is introduced.

Simulator category adjustments use the selected month's category totals. Parent totals include child allocations. Apply percentage changes once in paise or replace the monthly amount directly. Linked refunds stay fixed. Prevent parent and child changes together and overlapping loan, commitment, rent, salary or contribution adjustments. Saved scenarios include the selected labels, mode and input values.

## Category visibility and report graphs

Use one active category list for the manager, transaction editor, review and simulation. Keep Income first and show children beside each parent in the searchable directory. Reuse matching active legacy IDs under the same parent. Preserve historical assignments when custom names collide with a built-in income label. Archived custom entries remain manageable. Filter historical transactions by the paths actually recorded.

Load Recharts only when a report graph is opened. Keep chart values in paise and reuse the report calculations. Plot recurring subscriptions and other payments separately to avoid double counting. Monthly history describes currently detected series through the cutoff. Display absent coverage as a gap. Each graph has a table alternative.

## F11 · Payment types on entries needing review

Allow a payment type change for a series with extra or equally close payments. Keep the review label, suppress price and overlap findings and continue excluding ambiguous series from recurring totals. Changing a type cannot confirm a match. Keep the payment menu for payment actions and expose separate Ignore buttons on price and overlap findings. Restore ignored payments before editing them.

## F11 and F12 · Recurring breakdown and duration projection

Use one stacked series for each available payment type, including zero amounts for covered months. Aggregate each eligible payment once and derive the monthly headline total from the same entries. The separate price graph retains increases and decreases.

Store optional salary and rent input modes with the scenario. Older scenarios keep percentage semantics. Direct values replace the monthly amount in integer paise. Project monthly cash after investing over the selected duration. Retain all positive cash in savings, assume no investment return and show any negative ending balance as an uncovered deficit. An omitted starting balance leaves ending savings and deficit unknown.

## F11 and F12 · Visible classifications and calculation details

Separate monthly schedule detection from category evidence. Include explicitly categorized expense debits even with short history or no merchant, using posted dates and the selected cutoff. Reserve detected transaction IDs before grouping remaining category evidence. Category-only groups cannot generate price or overlap findings. Exclude linked reversals, split purchases, ignored groups and ambiguous matches. A temporary estimate can include all rows in ambiguous groups with a duplicate warning. Manual type choices override individual labels for the group.

Show the reporting window beside the cutoff. Present the simulator as starting month, adjustments and impact. Use F10 entries for expandable source totals. Show how net spending, surplus, investment contributions, shortfalls and savings relate to the selected assumptions.

## F10 · Plain-language surplus comparison

Show the direction of income and spending changes in words. Label each monthly result as a surplus, deficit or break-even amount. Explain improvements separately from the ending position. The comparison measures income minus net spending before investment contributions. Retain signed amounts in the evidence drawer. Keep incomplete comparisons provisional and distinguish missing coverage from zero change.

## Workspace navigation and dark theme

Keep one mounted workspace per demo, temporary session or unlocked vault. Render reports and managers beside the navigation through a portal so users can switch directly between sections. Keep approvals, evidence and edits modal to prevent accidental navigation during a decision. Route state carries the workspace path and return destination. No new persistent storage is needed.

Use shared dark colors for controls, tables, statement previews and reports. Show the current section with an icon, label and selected background. At widths up to 850px use a horizontally scrollable navigation row to preserve space for financial tables.

## F5, F6, F7 and F8 · Personal workspaces and later statements

Render the explorer only on Transactions. Import statement retains the latest receipt and undo action. Hold explorer filters in the mounted workspace. Keep the rule catalog private by default and opt into sample rules only for demo sessions. Preserve earlier saved rules, overrides and historical assignments.

At commit, use the existing direction-aware exact matcher with the active directory. Continue to protect manual labels, links and splits. Keep fuzzy matches in Needs review and ordinary unknowns in Uncategorized. The highlighted Suggestions action opens a separate workflow for repeated descriptions. Combining with a saved merchant adds normalized aliases to the enabled destination. Limit the preview to newly matched, unassigned rows, then save the aliases and assignments together. Keep confirmation outside the scroll area.

## F11 · Recurring credits

Reuse the monthly schedule and cutoff with a distinct credit identity per account. Preserve existing debit identifiers and decisions. Check merchant, salary label and normalized statement description in that order. Strip long reference numbers and reject generic transfer descriptions. Count posted credits separately in integer paise. Exclude linked reversals, splits and ignored groups. Keep price changes, expense types and overlap alerts debit-only. Identifying a recurring credit does not change its ledger category.

## F11 · Explicit monthly changes

Compare the selected month through the reporting cutoff with the preceding calendar month. Use posted debit or credit magnitudes for the filtered report and for individual groups. Sum multiple posts in a month before comparing. Round the absolute difference as a share of the prior total to two decimal places using integer paise. Omit percentages on a zero baseline. Use words for direction, with mint for lower spending or higher receipts and peach for the opposite. Mark partial coverage in the summary. Skip history comparisons across gaps. The separate price alert logic still uses two earlier payments and the existing materiality checks.

## F11 · Visible payment changes

Show historical month-to-month comparisons directly below the current comparison on debit and credit cards, newest first. Keep individual statement entries under View payment history. Retain the existing rules for gaps, reporting dates and ambiguous transactions.

## F13 · Reviewed inflation releases and local assumptions

Start with two archived Indian CPI releases. Compare like-for-like measures from the original releases, including their original provisional status. CPI observations cover a month and have no separate policy-effective date. Store rates as integer basis points. The observed change is a difference between two annual rates, expressed in percentage points.

Bundle optional records through a build-time glob. Reject invalid metadata and missing or non-MoSPI source links. Select earlier same-topic episodes by geography, direction, recency and ID. Show the comparison only when geography and direction agree and a different index base documents a structural difference. Editorial verification of the underlying PDFs remains manual.

Keep the scenario separate. Reuse F12 snapshots and calculations for an explicit user-entered adjustment. Keep personal selections in component memory. Browser navigation carries only workspace and screen identifiers. External PDF links use no referrer and require a click. No remote fetch, model, tracking, schema migration or new storage is introduced.

## F13 · Public context on Home

Render the public CPI cards on the landing page. The start navigation and direct hash route focus the section without opening a session. Keep the expense calculator in Transactions as Spending estimate with its existing F12 handoff. Preserve workspace state for previously opened in-session routes. No API or API key is used. Public data updates require a reviewed content change and rebuild.

## F13 · Dedicated international inflation page

Keep Overview and Economic context as separate routes. The public calculator reads a sample amount and a selected archived rate in memory. The private calculator offers the same benchmarks as an opt-in percentage. Neither calculator sends user entries to a publisher or applies a rate to the ledger.

Compare annual headline rates for the same month across five economies. Keep food prices separate. The Indian chart pairs the prior final reading with the current provisional reading in each of three MoSPI bulletins. Missing months break the line. Distinguish index definitions and avoid treating national figures as a household forecast. The monthly budget example applies the annual rate once and rounds the result to integer paise.

## F13 automatic inflation merges

Opt in with INFLATION_AUTO_MERGE=true. Only the numerical snapshot can merge. Compare new readings to the last published month and revisions to their original month. Changes exceeding 200 and 50 basis points respectively require review. These are operational thresholds chosen for this app. Missing comparisons, unexpected month sequences, first snapshots and backwards fetch dates also require review. Invalid or stale feeds fail before publication. Verify the exact file and commit, check the PR base and request a SHA-bound squash merge immediately. Never queue a later merge of potentially edited content. Keep all editorial changes under human review.

### Protected main

The protected branch supersedes the immediate merge above. A private App with only PR write access opens the PR to trigger the normal pull_request checks. The workflow token pushes the candidate and requests a SHA-bound squash only after the matching Checks run and verify job pass and GitHub reports clean status. No approval, bypass, queued merge or privileged execution of PR code is added. Keep the App key outside the repository. An open review from another fork cannot suppress a refresh.

### Manual verification of the protected merge

Only an explicit workflow dispatch on the default branch may request a timestamp-only update. Reuse the live feeds, validation, branch, App, checks and exact-commit merge path. Reject differing observations and independently compare the staged JSON with HEAD after removing verifiedAt. This records a real verification time and leaves the original download date intact. No synthetic rates or branch protection exceptions are used.

## F13 official inflation snapshots

Use a scheduled review PR to separate public data collection from private offline use. Show up to twelve months shared by MoSPI, ONS, Eurostat and Statistics Canada. BLS CPI-U lacks some calendar comparisons. Keep those observations unavailable and never substitute zero or an adjacent month. US and Canadian annual rates use the index divided by its value twelve months earlier, minus one, rounded to tenths of a percent. The other three providers supply annual rates directly. The MoSPI 2024 food and beverages division differs from archived CFPI. Keep their chart series separate. Never generate commentary or review dates from a feed.

## F14 workspace settings and F15 verification

Private and encrypted workspaces share a Privacy & storage route. Auto-lock can be shortened for the current workspace only. Refresh and lock retain their existing behavior. Keep restoration and deletion behind the locked vault picker. Prevent deleting layouts used by a live preview. Reuse the existing backup and transactional storage paths.

Reject unexpected offline HTTP and WebSocket activity even if the environment appears to inject it. Run Firefox smoke tests on a clean Linux runner for privacy changes. Check the live Pages site separately after deployment using synthetic workspaces and fresh profiles.

## F14 production origin

Allow the encrypted vault on the stable HTTPS origin https://arthatrace.pages.dev alongside local development. Keep branch previews excluded and require secure context, Web Crypto, IndexedDB and BroadcastChannel. The origin change does not migrate existing browser storage. Keep synthetic-only guidance pending independent review.
