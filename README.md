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

## Scope and next step

F2 provides a read-only preview. Under Private Session, wait for the file picker and choose a downloaded synthetic sample. Extraction runs locally. Account changes, navigation, lock or Discard preview remove the preview. Downloaded files remain on disk. Never add real statements to this repository.

The reader accepts one password-free selectable-text INR PDF up to 10 MiB, 100 pages and 25,000 rows. Tested layouts are the synthetic split debit/credit and signed amount tables. Each page needs a recognized header and transaction rows. Scans, unusual footers, custom encodings and ambiguous continuations may fail. No real bank format is certified. Source order and displayed amounts are provisional. No date interpretation, currency verification, balance reconciliation or ledger commit occurs yet.

Next implement F3 interactive mapping before F4 reconciliation. There is no protected vault or backup. Keep saved imports disabled until protected storage and recovery pass review. Hosted CI and deployment remain pending.

See the [SRS](ArthaTrace-SRS.md), [decisions](docs/decisions.md) and [evidence pack](docs/evidence.md).
