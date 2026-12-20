# ArthaTrace

Why did my surplus fall? ArthaTrace traces spending changes back to statement rows in your browser. [Try the six-month synthetic demo](https://arthatrace.pages.dev/#/demo) or see the [release checklist and evidence](docs/release.md).

## Workspace navigation

Use **Import statement** to manage accounts and preview PDFs. **Transactions** opens the ledger, where you can search, edit or add cash entries. Merchant Manager is available before import. Review inbox and Insights become available once the ledger has entries.

Switch sections with the sidebar or swipe the navigation row on narrow screens. Switching sections keeps the active statement preview and transaction filters in memory. Leaving the workspace or refreshing clears temporary data. In an unlocked vault, **Lock now** is available from every section.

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

Dev and build generate both synthetic PDFs from source. Tests read generated text with PDF.js and check independent expectations. Playwright starts a production preview on port 4173. For manual inspection use `npm run preview`. Cloudflare Pages publishes dist from main.

## Privacy & storage

In a private session or unlocked vault, select **Privacy & storage** in the sidebar. Shorten the idle timer to two or five minutes for this workspace. The default is ten minutes each time you start or unlock. Finish or discard an active PDF preview before removing saved layouts.

Clearing a temporary workspace retains layouts explicitly remembered on the device. In a vault, export a backup before choosing **Lock and manage vaults**. Restore creates a separate vault. Verify its contents before deleting an older copy. The original PDF and downloaded backups remain on disk. Use synthetic data pending independent review.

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

The preview lists excluded lines by page, line and reason. In Review import, expand Skipped lines and check the source before choosing “Ignore excluded lines and import with partial coverage”. At least one readable transaction is required. Totals may be incomplete. Balance discrepancies still block approval and missing balances require separate acknowledgement. To replace a partial import with a corrected version of the same PDF, undo that batch first. Layout settings can be saved independently of transaction errors.

## Reconcile and commit a statement

In Explore Demo choose Preview sample PDF. In Private Session choose a local PDF using the file picker. Both paths use the same import workflow. Select **Review import** in the sticky preview bar. Add a temporary nickname in the dialog if needed. Close and reopen to return to the preview without losing balances. The Formats shortcut jumps to layout preferences. Choose the account, check statement coverage and enter missing published balances and credit/debit totals where available. The suggested private dates are the first and last transactions. Confirm full coverage only if the statement includes the entire selected period. Unconfirmed or deliberately reduced coverage is partial.

- Credits are positive and debits negative. Amounts use safe integer paise. A refund credit affects the balance without automatically becoming income. Transaction types stay internal. Credits are not assumed to be income.
- Verified requires opening and closing balances, every running balance, and matching available totals. Expected balance equals previous balance plus movement. Closing equals opening plus credits less debits. A difference is reported minus expected. Mismatch blocks approval. Show Page opens the affected running balance in the source guide. Adjust mapping or select a corrected PDF. Missing balances require acknowledgement and remain Unavailable.
- Exact file replay is blocked per account using a local SHA-256 digest. A different export can still overlap. Inspect each candidate and keep it as a separate payment or explicitly exclude it. The original statement is checked before exclusions. The account ledger is independently checked within connected periods. Gaps are reported. Same-day payments retain source order within a batch. Overlapping batches with interleaved same-day rows may require a consolidated export.
- Approve and commit adds the selected batch atomically. Preview filters do not restrict the import. The ledger lists normalized transactions, source page and line, and batch status. Undo last import removes the newest batch. Reopen a PDF to see source text again.
- The demo and Private Session ledgers are temporary. Reloading, locking, leaving the workspace or resetting drops the ledger and file hashes. Remembered mapping preferences are separate. Never add real statements to this repository.

## Supported inputs and limitations

The reader accepts one password-free selectable-text INR PDF up to 10 MiB, 100 pages and 25,000 rows. Tested layouts are the synthetic split debit/credit and signed amount tables. Select the first line of a wrapped header. For Init. with Br underneath, the reader detects the second line automatically. Later pages without headings reuse the column boundaries from page one. Leading fragments and incomplete payments appear in review. Check the first payment on each page because a headerless page cannot confirm the column order. Scans, unusual footers, custom encodings and ambiguous continuations may fail. No real bank format is certified. The reader assumes INR. Summary detection recognizes basic English Opening, Closing, Total credits and Total debits lines. Check the suggested values against the source. Unrecognized summary formats may require manual entry or block import.

GitHub Actions runs the checks and Cloudflare Pages hosts the app. Independent security review is pending.

See the [SRS](ArthaTrace-SRS.md), [decisions](docs/decisions.md) and [evidence pack](docs/evidence.md).

## Encrypted vault · synthetic testing only

Use synthetic data until independent review. Run npm run build and npm run preview on localhost for the production preview with CSP. Keep the same browser profile, hostname and port when returning. The temporary Private Session remains available. There is no login, signup, remote storage or password reset.

1. Choose **Encrypted vault** and **Create vault**. Choose a unique passphrase of at least 12 characters. Each vault has a random identifier.
2. Add accounts and approve PDF imports as usual. Only committed changes persist. Select **Save in vault** to encrypt a mapping with the ledger. The temporary mode’s device formats remain separate.
3. Use **Export encrypted backup** while unlocked. Use an independent backup passphrase and keep the downloaded .arthatrace file safe. The backup contains the last committed workspace, excluding raw PDFs, temporary mappings and previews.
4. Lock or refresh to return to the vault picker. Leaving the workspace or ten minutes idle also locks it. Unlock the same vault to continue. An older tab cannot overwrite newer changes.
5. Choose **Restore backup** from the picker. Supply the file, its backup passphrase and a new vault passphrase. This creates an independent vault without overwriting any existing vault. Keep backups current because browser data can be cleared or evicted.
6. To remove a vault, lock it, choose **Delete vault**, check the identifier and confirm. Deletion includes its layouts and wrapped key. It leaves downloaded backups, original PDFs, other vaults and separate device formats intact.

The vault is available on https://arthatrace.pages.dev and localhost for synthetic testing pending independent security review. Preview subdomains are excluded. A compromised browser, extension, device or deployed script can read unlocked data. JavaScript cannot guarantee memory or disk erasure. The database exposes opaque IDs, revisions, record sizes and cryptographic parameters. A copied database permits offline guessing, so choose a strong passphrase. Neither passphrase can be recovered. Losing both the vault and usable backups loses your data.

See the [encryption architecture and diagrams](docs/encryption-architecture.md) for key storage, unlocking, deletion and backup recovery.

## F5 transaction explorer

Open a workspace and approve a synthetic PDF, or choose **Transactions → Add cash entry** without importing. Cash uses a dedicated account excluded from the PDF account picker. Negative values represent spending. Select a merchant or description in the table to inspect evidence and edit the transaction.

- Search merchant, particulars or reference. Filter by account, inclusive dates, category, absolute amount and review state. Net sums matching parent movements once. Review highlights exceptions such as possible cash duplicates and balance mismatches. Filtering by category also shows the expense amount allocated to that category.
- On a debit, choose **Split expense** to assign positive INR amounts to two or more categories. They must total the debit exactly. The parent keeps no single category. Single-entry edits are independent of merchant rules.
- Amount changes require a reason. Review original values and dated corrections in the editor. Statement and connected-period checks run again. A mismatch remains visible for review. The original PDF is never edited.
- Choose Link transfer to confirm an equal and opposite movement in another owned account within three calendar days. Select Card settlement for a card payment. Choose Link refund to link a credit to an earlier or same-day expense. A split purchase requires choosing one of its original categories. Refunds exceeding the purchase total and cash entries matching an import by posting date and signed amount are flagged for review.
- **Undo edit** restores the last change and its linked entries. Batch removal previews dependencies and clears edit undo history. A surviving unpaired entry returns to review. Vault edits and undo history are included in encrypted backups.

## F6 Merchant Manager

Choose **Merchant Manager** in the sidebar. Demo merchants and the source filter appear only in the demo. Temporary sessions and vaults use your own saved merchants and aliases. Search by name or alias, filter by category, or open **Categories** to add a parent or child. Archive referenced custom categories to preserve earlier labels. Archive also suspends matching for that branch. Unused custom categories can be deleted.

1. Add Shree Balaji Supermarket, enter BALAJI STORE in Aliases, choose Groceries and save. Separate aliases with commas. Use for future matches is on by default. Retrospective changes are off.
2. Approve a synthetic PDF with that exact debit description. Matching happens at commit after Unicode, case, punctuation and whitespace normalization. A match supplies an unconfirmed merchant and category. Investment has its own category with Mutual funds, Stocks and Fixed deposits. Common payment patterns also support extracted names. Similar names remain available for review.
3. To update earlier eligible rows, edit a rule, check Apply to earlier unconfirmed rows and review the affected entries. Confirm to apply. Undo edit reverses the historical transaction update while preserving the rule. Manual decisions, confirmed labels, mixed splits and links are protected.
4. Merge moves the source names to a destination. Edit a merchant and select Split beside a saved alias to create a separate rule. Disabling a rule stops future matches. Reset defaults removes built-in overrides while preserving custom merchants. Conflicting active aliases must be resolved first.
5. Temporary and demo directories clear with their workspace. Vault directories and preferences are encrypted and included in backups.

### Suggestions from imported statements

Approve a statement, then choose the highlighted **Review merchant suggestions** button in Import statement or open **Merchant Manager → Suggestions**. Suggestions cover eligible PDF debits across the current workspace. Suggestions use recurring words and phrases from at least two payments. Search descriptions in Suggestions for partial spellings and one-off names. Review statement examples, select Add merchant and check the proposed fields. Renaming retains the detected name as an alias. Enable Apply to earlier unconfirmed rows to preview and confirm changes to existing payments. Otherwise the rule affects future imports only.

Names are extracted locally using common routing patterns and phrase frequencies. Fuzzy search is available in Merchant Manager, the preview and Transaction Explorer. Only exact approved names and aliases drive automatic matching. Unknown formats, abbreviations and personal names may be missed or misidentified. Review before saving. No suggestion is automatically saved as a rule.

### Combine suggestions and create categories

In **Merchant Manager → Suggestions**, tick two or more names, then choose **Combine selected**. The shortest selected name is the suggested display name. Edit it if needed. The other selected names and detected variants become aliases of the same rule. Use Merge in the Merchants tab for rules already saved.

In the merchant form choose **+ New category** and **+ New subcategory** to create both levels with the rule. You can also add a new subcategory under an existing parent. Saving is atomic. Select **Apply to earlier unconfirmed rows** to preview historical matches and confirm them. Without this option the rule affects future imports only.

### Assign payments when adding a merchant

Open **Merchant Manager → Merchants → Add merchant**. The merchant name starts a fuzzy search across the full ledger. Use **Find statement payments** to search independently by description, assigned merchant or reference. Select any payment or all matches, including previously assigned transactions. Confirming applies the merchant and its category, including to previously confirmed payments. Split allocations and linked transfers keep their own treatment. Linked refunds follow the purchase. You can run another search without losing selected rows. Use **View selected** to check the combined selection. Preview and confirm the assignment to save the rule and explicitly label just those rows. Undo edit reverses the group of labels. The saved rule remains available. Search terms and individual statement descriptions do not become aliases. Enter any reusable exact aliases in the form.

### Reuse a layout across different statements

The **Saved format** picker above the preview lists all available layouts, including stored formats that did not match automatically. Manually choosing a different layout applies its field bindings and settings to the current header. Check the column edges, dates and sample transactions. Confirm the mapping before reviewing the import. Selecting a format does not replace it. Updating a format requires separate confirmation. Only **Save in vault** keeps a format after locking that vault. Device formats from temporary mode are kept separately.

**Reuse a merchant across statements.** Leave **Use for future matches** enabled. When you commit another statement, eligible exact names and aliases receive the saved merchant and category automatically. For a new spelling, select its checkbox in Suggestions and choose **Combine with existing merchant**. Check the affected entries and use the fixed **Confirm changes** button. This adds the new aliases while preserving the destination category. Search descriptions to include one-off payments.

### Shortcuts for imports and merchants

- Use **Saved format** in the sticky import toolbar to choose a layout. Type in **Find section** and press Enter or choose a result to jump to the PDF, columns, dates, preview, excluded lines or format settings.
- In **Review import**, **Exclude all duplicates** skips every flagged incoming row. **Keep all as separate** retains them. Check the counts, adjust any exceptions or reset the choices before approving. Balance checks still apply.
- **Find statement payments** uses the same fuzzy phrase search as **Merchant or details** across all committed transactions, newest first. Additional Explorer filters such as account and date stay in the Explorer. If there are no matches, it tries similar keywords in any order and labels those results. Review the matches before assigning.
- **Delete** previews which payments will lose a custom merchant and its category, including manually selected assignments. Independently edited categories stay. Disable future matching instead if you want to keep previous assignments.

To repair older category assignments, edit the merchant and keep **Update category on existing payments** checked. Save and review the affected rows before confirming. Undo edit restores the previous ledger labels. Review warnings appear under the transaction details and remain searchable with the Review status filter.

## F7 · Transaction classification

Import a synthetic demo statement and open **Metro** in Transaction Explorer. The details show the built-in rule, matched alias and normalization version. The demo salary credit is assigned to **Income → Salary**. A description that provides no reliable purchase purpose stays uncategorized.

To try a spelling suggestion, add **Tuiton** as a synthetic merchant under Education without enabling retrospective assignment. On the demo ledger, choose **Review status → Needs review** and open **Tuition**. The details show the similar name, source and spelling distance. Smaller distances indicate closer text. Scores are not probabilities. No suggestion changes the ledger automatically.

New imports apply exact user aliases and, in demo mode, built-in rules on recognizable merchant payments. A more specific phrase takes precedence over a contained name. Conflicting names require review. Editing the directory refreshes suggestions on uncategorized rows without rewriting prior entries. Confirmed corrections stay protected. Marketplace, cash, person-to-person and processor descriptions can lack reliable evidence. Inspect the original description before deciding.

All processing stays in the browser. F9 is postponed. The app uses exact rules and fuzzy suggestions.

## F8 · Review inbox and feedback

After an import, open **Review inbox**. **Needs review** contains unconfirmed entries with warnings or proposed matches. **Uncategorized** contains entries without a suggestion or warning. The sidebar count covers both queues. Skipped entries and ledger alerts have their own tabs. Search by merchant or description. Recognized merchant names group transactions across accounts. Ambiguous entries remain separate. Open a group to see its source, any suggestion and the reason for review.

1. Choose a transaction. Use a suggested label or enter a merchant and category. **This transaction only** is the default.
2. **Apply to earlier unconfirmed rows** includes other pending entries with the same extracted merchant in this workspace. Check the accounts, dates and amounts in **Preview decision**. Skipped entries stay separate.
3. **Remember this merchant** adds an exact name or alias for future imports. This is off by default. If the statement has no reliable merchant, review the entry individually.
4. **Confirm decision** saves the previewed changes together. **Skip** defers a transaction. Reopen it in **Skipped**. **Split expense** opens the allocation editor, which checks the total in paise. **Alerts** lists ledger issues separately from PDF extraction.
5. **Undo last edit** uses the same chronological undo history as the ledger. It reverses the latest decision and its unchanged rule or alias. Later independent edits to a rule are preserved.

Try the synthetic demo by importing either statement layout, opening the Tuition group and previewing a single payment under Education. Go back, select the group scope, compare the affected rows and confirm. Undo the edit to bring those entries back into the inbox. Temporary sessions clear on refresh. An unlocked vault stores decisions and undo history within its encrypted workspace.

## F10 · Cash flow and evidence

1. Approve the synthetic statement or your own PDF. In the sidebar choose **Cash flow**. Select an account, month and comparison month. The demo starts with November versus October 2026. Personal workspaces start with the latest month.
2. Select a metric, category amount, change or trend bar. **Impact on savings** explains how income or spending changed the surplus before investing. A smaller deficit still means expenses exceeded income. The drawer shows its formula, statement coverage and source entries. Search by account, date, reference, merchant or category. The posted amount is the original ledger movement for the current revision. The right-hand amount is its contribution to the calculation. A split category can contribute only part of a payment.
3. Open a source entry, correct its category and save. The report recalculates from the updated ledger. Try moving November Stream Plus from Recurring digital services to Entertainment. The ₹300 digital increase becomes ₹51 and Entertainment increases by ₹249. Total spending stays the same.
4. Enter optional liquid savings to see months of spending covered. Opening **What-if simulator** carries that value into the draft. Saving a scenario includes the savings amount.

**Demo check.** October net spending is ₹39,300 and November is ₹42,500. Income is ₹60,000 in both months. Surplus falls from ₹20,700 to ₹17,500. The ₹3,200 difference comes from Food ₹1,500, Transport ₹900, Other ₹500 and recurring digital services ₹300. November's surplus rate is 29.17%.

**Coverage.** Confirm full statement dates during import. Partial periods, missing account coverage, balance mismatches and unresolved movements limit comparisons. No coverage displays a dash. Zero means a computed zero. A cash entry by itself does not establish monthly coverage. Investment contributions reduce cash after investing. Linked refunds reduce spending in their posting month. Possible transfers are a subset of unresolved movements. Commitments paid use existing rent, loan and subscription labels. Confirmed recurring payments are also included once.

## F11 · Recurring payments

Each payment card shows the selected month's comparison first, then earlier comparisons in reverse date order. Open **View payment history** for individual statement entries.

Choose **Debits** for expenses, **Credits** for money received, or **Price changes** for changes in expenses. Credits use the same three-month schedule and four-day tolerance, grouped per account by merchant, salary label or normalized description. The chart uses posted amounts for the selected account, source and date range. A recurring credit does not automatically count as income in Cash flow.

Open **Recurring payments** in the sidebar after committing a statement. You can also open it from **Cash flow** to start with that account and month end. Use **Include payments up to** to inspect what the posted entries showed on a specific day. The direct shortcut starts at the latest payment date in a private workspace. The synthetic demo starts at November 30, 2026.

**Demo walkthrough**

1. Import either demo PDF and select **Price changes**. Stream Plus rises from ₹199 to ₹249 in November. The ₹50 change is 25.13% and would add ₹600 over twelve months if it continued. Cloud Box accounts for the remaining ₹250 of the ₹300 digital-services increase.
2. Expand **Price evidence** and **View payment history** to inspect source entries. Set **Include payments up to** to December 31, 2026 to see the repeated increase. Price changes also lists qualifying decreases.
3. The summary covers matched entries posted during the selected month through the chosen date. Subscriptions are included in recurring expenses. Monthly increases sum positive price changes first observed that month. The annual estimate assumes those increases continue for twelve months. Ignored and ambiguous payments stay outside the summary.
4. Payment type is inferred from ledger categories. Use the visible type buttons on a payment card to change how the group is counted. Split and ignore actions appear on the card. You can change the type even when a payment needs review. Extra or equally close payments are excluded by default. Include them for an estimate only if you understand they might contain duplicates. Price changes and overlaps have their own Ignore buttons. Check **Show ignored** to restore individual items. **Undo last change** also reverses the latest split.

**Personal statements.** Assign a consistent merchant to recurring expenses in Merchant Manager or the review inbox. The graph includes posted expenses explicitly labeled as rent, EMI, utilities, subscriptions or recurring payments, even with a short history. Entries labeled From category do not establish a monthly pattern. The detector needs three consecutive monthly payments for the same service in the same account. Raw text similarity alone is insufficient. Intermediaries, linked refunds, common everyday purchase categories and ambiguous histories can suppress findings. Missing months may reflect missing statement coverage. Plan splits apply to selected payment IDs. New payments may need manual plan allocation. Review decisions share the active workspace and are included in encrypted vault backups.

## F12 · What-if simulator

Open **What-if simulator** in the sidebar or Cash flow after committing a statement. Choose an account and a starting month with transactions. Expand Income, Net spending or Investments to inspect the source entries. Open **How are these numbers calculated?** to see the formulas and current amounts. You can run and save estimates with pending reviews or partial coverage. The simulator uses current classifications, excludes unresolved movements and leaves missing days unfilled. Classify rent as Rent and loan payments as EMI, Loan instalments or Debt payments to enable the corresponding adjustments.

1. In the November 2026 demo, enter 20 for Rent change. Check the simulated ₹21,600 rent, ₹46,100 spending and 23.17% surplus rate.
2. Check **Pause income** and enter 127500 for liquid savings. Over three months the uncovered deficit is ₹10,800. Return rent change to zero for exactly three months of runway.
3. Select **Reset**, then **Simulate a loan**. Enter 120000 for principal, 0 for annual rate and 12 for remaining months. The payment is ₹10,000. Choose an existing EMI to replace it once.
4. Name and save a plan to revisit it via **Saved scenario**. Reset clears the draft and leaves saved plans and transactions intact. After ledger changes, rebase the plan, review payment selections and save the update.

Temporary scenarios expire on refresh. Encrypted vault scenarios, including liquid savings and loan inputs, are included in encrypted backups.

### Income and category scenarios

Assign credits in **Review inbox** or **Merchant Manager** to **Income → Salary**, Freelance, Business income, Interest, Dividends, Rental income or Other income. Add your own subcategories under Income for other earnings. In the transaction editor, choose the subcategory by name. Use **Cash flow → Income** to see the included credits. A credit with an unrelated expense category stays outside income. Check those labels after opening an older vault.

In **What-if simulator**, choose **Add a category** once per adjustment. Pick a parent for its total or a subcategory for a narrower change. Try reducing Transport / Fuel by 20% and setting Income / Freelance to ₹5,000. **New amount ₹** replaces the monthly amount, including when the current amount is zero. Expense changes use purchases before refunds. Investment changes affect cash after investing. Remove an individual change with × or reset the draft.

### Finding categories and reading graphs

Open **Merchant Manager → Categories** and search for a parent or child, for example Salary. Income appears first. In the merchant form choose **Income** in Category to reveal Salary and the other income subcategories. Choose Income as the parent when adding your own income source. The same active choices appear in Review inbox, the transaction editor and the simulator. Transaction Explorer filters include subcategory paths present in the ledger.

- **Cash flow** compares income and net spending across up to six months. An asterisk flags partial or unresolved months.
- **Recurring payments** stacks recurring payments, subscriptions, rent, EMIs and variable bills for the current service and account filters. **Price changes** plots increases above zero and decreases below zero.
- **What-if simulator** compares income, spending, surplus and cash after investing before and after the changes.

Hover over a graph for amounts or select **Show values** for the exact INR table. Missing coverage appears as a dash. Recurring history uses the payment series identified through the selected date and includes only available records.

### Savings projection and monthly targets

**Liquid savings** is the cash available at the start of the scenario. Leave it blank for an unknown balance or enter 0 for no reserve. **Duration in months** repeats the same monthly budget. The projection assumes all spare cash after investments goes into savings. A shortfall draws down savings until they reach zero. Further shortfalls appear as an uncovered deficit. Runway measures how long the starting reserve covers the monthly shortfall.

For salary and rent, select **New amount ₹** to enter the replacement monthly value. For example, to raise ₹18,000 rent to ₹20,000, enter 20000. The salary target preserves other income sources. If the baseline has no identified salary, the Income control changes total income.

## F13 · Economic context

Select **Economic context** in the start navigation to open a dedicated page at `/#/context`. Overview stays separate. The public page never reads a ledger. Its August 2026 archive contains eight official releases from five publishers. Expand Source details for the supporting text and review date.

The page opens on the latest comparison month. Choose an earlier month or the August 2026 release archive. The line chart shows six months of Indian annual rates. The bar chart compares available headline rates for the same month across five economies.

Choose an Indian headline or food card or a country bar and enter a monthly budget. The illustration applies the selected annual rate once. For example, at 5.95%, the same purchases costing INR 2,000 would cost INR 2,119. No exchange rate or monthly compounding is involved.

In a workspace, choose **Transactions → Spending estimate**. Select a month and category, then choose an inflation benchmark or enter your own percentage. The change applies to purchases across accounts before refunds. **Open in what-if simulator** carries the draft into F12. No change is made to transactions.

### Updating public inflation data

Use Node 24 and run **npm ci** then **npm run inflation:update**. Review src/content/inflation.json with git diff. Each integer is one hundredth of a percentage point. Only this file is generated. An unchanged download leaves the original fetch date intact. The browser reads the bundled snapshot offline and falls back to the release archive if validation fails.

1. Publish the project including .github/workflows/inflation.yml and the initial snapshot to your GitHub default branch.
2. Allow GitHub-owned actions including checkout, setup-node and create-github-app-token. Keep the default token read-only in repository settings. The refresh job requests contents write, actions read and pull requests read. It uses a dedicated GitHub App to open PRs so Checks starts automatically. No bot approval or ruleset bypass is needed.
3. Under Actions > Refresh inflation choose **Run workflow** on the default branch. The scheduled check runs on the 28th of each month at 04:23 UTC (09:53 India). If a source is late or unavailable, run the workflow manually or wait for next month. Unchanged data creates no PR.
4. Under Settings > General > Pull Requests, enable **Allow squash merging**. Under Settings > Secrets and variables > Actions > Variables, add a repository variable named **INFLATION_AUTO_MERGE** with value **true**. Remove it or set it to false to return to draft-only mode. Close or merge existing inflation drafts before enabling.
5. Register a private GitHub App at https://github.com/settings/apps/new with a unique name and the repository URL as homepage. Disable webhooks, leave callbacks blank and grant only Pull requests read and write plus automatic Metadata read. Install it on ArthaTrace only. Copy its Client ID to the Actions repository variable INFLATION_APP_CLIENT_ID. Generate a private key in the app settings. Store the entire PEM including both boundary lines as the Actions repository secret INFLATION_APP_PRIVATE_KEY. Keep the key outside the repository and never share it. Both values are required even for draft PRs.
6. Keep the main ruleset active with zero required approvals, resolved conversations, squash merging and the up-to-date verify check from GitHub Actions. No bypass or native auto-merge setting is needed. After local candidate checks, the refresh waits about 20 minutes for the Checks PR run and verify job on the tested commit. GitHub must report a clean merge state. Changed commits, an advanced base, failed checks or a timeout leave the PR for manual handling. Close stale PRs and rerun from main to regenerate. The workflow never merges an existing PR.
7. Enable GitHub Actions failure notifications. Review flagged drafts against the five official sources. Cloudflare Pages follows main directly. An ordinary no-change run verifies the data fetch only.

#### Test the bot and protected merge on demand

After merging this workflow into main, select **Actions > Refresh inflation > Run workflow**, choose main and check **Test bot and automatic merging**. This creates a real pull request and production deployment. Leave the option unchecked for normal updates. The monthly schedule never selects it.

The test requires the configured GitHub App, automatic merging enabled, no pending inflation PR and identical validated observations from all five providers. If rates differ, run a normal refresh first. A test updates only the UTC verifiedAt timestamp in src/content/inflation.json. The original fetched date and every financial observation stay unchanged. A subsequent real update clears the previous verification timestamp.

Follow the PR link in the run summary. Check the single-file timestamp diff, the successful verify job and the merged status. Compare the squash commit with the production deployment in Cloudflare Pages. The workflow confirms the merge, while Cloudflare reports deployment separately. A missing PR or skipped merge step does not establish success.

The five URLs and series identifiers are in src/domain/inflation.ts. No personal records enter the refresh. Archived bulletin excerpts in src/content/events remain separately reviewed.

### Automatic production deployments on Cloudflare Pages

Connect the GitHub repository in Cloudflare Workers & Pages using Pages Git integration. Select the GitHub default branch as production and enable automatic production deployments. Use the repository root, NODE_VERSION=24, build command npm run build and output directory dist. Disable preview branch deployments if only production builds are needed. Keep analytics and script injection disabled. The Pages Git integration watches the production branch directly, including squash merges from Refresh inflation. No deployment secret or additional push workflow is required.

Check the production deployment commit against the merged commit. Confirm the HTTPS response includes the policy from public/_headers, open /#/context and compare the month and rates to the merged snapshot. Verify PDF import with a synthetic statement. Reload existing tabs to load the new build. Use one stable production hostname because browser vaults are origin-specific. Export an encrypted backup before changing hosts.
