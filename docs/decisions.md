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
