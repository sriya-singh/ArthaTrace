# ArthaTrace

Why did my surplus fall? ArthaTrace aims to trace spending changes back to statement rows, entirely in the browser. This first build offers a fictional six-month account in two PDF layouts.

## Run locally

Use Node 24 and npm. In PowerShell use npm.cmd or npx.cmd if script execution is restricted.

```sh
npm ci
npm run dev
```

Open the printed URL and choose **Explore Demo**. Download either statement, then reset to the debit/credit layout. Compare October and November manually. Asha's surplus drops from ₹20,700 to ₹17,500. Stream Plus explains ₹50 of the ₹300 increase in digital services.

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

## Scope and next step

F0 setup is in place. No bank layout is supported yet. The app accepts no files and saves no workspace, so backup and recovery are unavailable. Never put real statements in this repository. The PDFs in public/demo are generated locally and ignored by Git.

F1–F14 product functionality is pending. F15 has a CI definition only. Next build F1 memory storage with F14 lock and reset boundaries, then F2–F4 shared import and reconciliation. Keep personal persistence disabled until protection and recovery pass review.

See the [SRS](ArthaTrace-SRS.md), [decisions](docs/decisions.md) and [evidence pack](docs/evidence.md).
