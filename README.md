# ArthaTrace

Why did my surplus fall? ArthaTrace aims to trace spending changes back to statement rows, entirely in the browser. This first build offers a fictional six-month account in two PDF layouts.

## Run locally

Use Node 24 and npm. In PowerShell use npm.cmd or npx.cmd if script execution is restricted.

```sh
npm ci
npm run dev
```

Open the printed URL and choose **Explore Demo**. Choose either layout and click **Preview sample PDF**. Both produce 54 rows across six pages. Use Next to inspect the rows, download the sample or reset to the debit/credit layout. Compare October and November manually. Asha's surplus drops from ₹20,700 to ₹17,500. Stream Plus explains ₹50 of the ₹300 increase in digital services.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Dev and build generate both synthetic PDFs from source. Tests read generated text with PDF.js and check independent expectations. Playwright starts a production preview on port 4173. For manual inspection use `npm run preview`. For future HTTPS hosting, publish only dist on a stable origin.

## Private Session

From home, choose Private Session and add a fictional INR account nickname. Try a duplicate, cancel or confirm Clear session, or choose Lock and end session. Each tab starts empty. Refreshing, leaving the private route or ten minutes without interaction ends the temporary workspace. Lock is final in this mode. There is no saved copy or recovery. JavaScript cannot guarantee physical erasure of memory.

## Map and reuse a layout

Choose **Edit mapping** or use the editor that opens when recognition fails. Pick the header line above the first payment. The guide shows positioned PDF text without graphics. Adjust end percentages, split or combine columns, and assign each role once. Ignore unused fields. Use a posting date, description and either debit plus credit or amount with optional direction. Select the date format explicitly for ambiguous dates. Check source order, wrapped descriptions and header height.

Review the normalized table and any flagged rows. Enter a generic name and choose **Save this format**. The default **This session only** keeps the format in memory. Select **Remember on this device** before saving to reuse the layout after a reload in this browser profile and site origin. Edit and confirm an update to increment its version, or delete it. Multiple matching formats require manual selection. Session formats disappear on reset, lock, navigation away or reload. No account identifier is needed.

### Remembered formats

The device option uses a separate IndexedDB database (ArthaTraceFormats). It keeps the generic name you enter, ID, version, column roles, relative positions and boundaries, a SHA-256 fingerprint of normalized headings, date pattern, ordering, sign, header height and wrapping preferences. No file, filename, extracted text, account, amount, balance, merchant or correction is included. Use a neutral label without personal details. Settings are unencrypted and visible to anyone with access to this browser profile, including in demo mode.

Open the preview area without a PDF to see or delete remembered formats. With a compatible PDF open, select a format and update it to change settings. Switching a device format to session only removes its device copy after confirmation. Clearing the session leaves remembered formats intact. Clearing site data, browser eviction or ending a browser incognito session can remove them. Formats do not sync to other origins or browsers.

## Wrapped Particulars

Enable **Merge wrapped descriptions**. Automatic spacing groups adjacent description lines around dated payments. If evenly spaced names attach to the wrong payment, choose **Date and amount position** once for the layout. First line appends following text, last line prepends preceding text, and middle line splits intervening lines between payments. Use **Join line breaks without spaces** only for words or identifiers split mid-token. Preview the first few payments and update the format to retain the settings. Device formats store these preferences without storing the descriptions.

At page breaks, automatic spacing joins aligned description fragments near the top of the next page to a payment near the bottom of the preceding page. Use First line for layouts where amounts precede wrapped text even with wide margins. Last line can carry a trailing name forward to the next payment. Middle line leaves uncertain splits flagged. Check the first and last payment on consecutive pages before saving the layout.

For statements where text at the top of the next page always finishes the previous payment, set **Text at top of next page** to **Append to previous payment** and update the format. Choose **Prepend to next payment** for leading descriptions, or **Keep separate** when uncertain. Only consecutive description-only fragments qualify.

## Filter the preview

Search Particulars or reference text across all preview rows. Combine this with debit or credit, PDF page, inclusive posting dates and minimum or maximum absolute INR amount. A payment spanning two pages matches either page. Choose a date format before filtering dates. Clear filters returns to the first page. Filters stay in the current preview and never affect the saved layout or completeness checks.

## Incomplete previews

The preview shows a compact count and an expandable list of excluded lines with page, line and reason. Check the mapping against the PDF text view. There is no per-line correction form. Unresolved lines keep the statement incomplete. Layout settings can still be saved independently of transaction errors.

## Reconcile and commit a statement

In Explore Demo choose Preview sample PDF. In Private Session choose a local PDF using the file picker. Both paths use the same import workflow. Select **Review import** in the sticky preview bar. Add a temporary nickname in the dialog if needed. Close and reopen to return to the preview without losing balances. The Formats shortcut jumps to layout preferences. Choose the account, check statement coverage and enter missing published balances and credit/debit totals where available. The suggested private dates are the first and last transactions. Confirm full coverage only if the statement includes the entire selected period. Unconfirmed or deliberately reduced coverage is partial.

- Credits are positive and debits negative. Amounts use safe integer paise. A refund credit affects the balance without automatically becoming income. All transaction kinds remain unresolved for later classification.
- Verified requires opening and closing balances, every running balance, and matching available totals. Expected balance equals previous balance plus movement. Closing equals opening plus credits less debits. A difference is reported minus expected. Mismatch blocks approval. Show Page opens the affected running balance in the source guide. Adjust mapping or select a corrected PDF. Missing balances require acknowledgement and remain Unavailable.
- Exact file replay is blocked per account using a local SHA-256 digest. A different export can still overlap. Inspect each candidate and keep it as a separate payment or explicitly exclude it. The original statement is checked before exclusions. The account ledger is independently checked within connected periods. Gaps are reported. Same-day payments retain source order within a batch. Overlapping batches with interleaved same-day rows may require a consolidated export.
- Approve and commit adds the selected batch atomically. Preview filters do not restrict the import. The ledger lists normalized transactions, source page and line, and batch status. Undo last import removes the newest batch. Reopen a PDF to see source text again.
- Both ledgers are temporary. Reloading, locking, leaving the workspace or resetting drops the ledger and file hashes. Remembered mapping preferences are separate. Never add real statements to this repository.

## Scope and next step

The reader accepts one password-free selectable-text INR PDF up to 10 MiB, 100 pages and 25,000 rows. Tested layouts are the synthetic split debit/credit and signed amount tables. Select the first line of a wrapped header. For Init. with Br underneath, the reader detects the second line automatically. Later pages without headings reuse the column boundaries from page one. Leading fragments and incomplete payments appear in review. Check the first payment on each page because a headerless page cannot confirm the column order. Scans, unusual footers, custom encodings and ambiguous continuations may fail. No real bank format is certified. The reader assumes INR. Summary detection recognizes basic English Opening, Closing, Total credits and Total debits lines. Check the suggested values against the source. Unrecognized summary formats may require manual entry or block import.

Next implement the F5 transaction explorer. There is no protected vault or backup. Keep saved imports disabled until protected storage and recovery pass review. Hosted CI and deployment remain pending.

See the [SRS](ArthaTrace-SRS.md), [decisions](docs/decisions.md) and [evidence pack](docs/evidence.md).
