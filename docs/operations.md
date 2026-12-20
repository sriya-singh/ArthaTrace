# ArthaTrace operations

[Architecture and development](../README.md) | [Release checklist](release.md)

## Updating public inflation data

Use Node 24 and run **npm ci** then **npm run inflation:update**. Review src/content/inflation.json with git diff. Each integer is one hundredth of a percentage point. Only this file is generated. An unchanged download leaves the original fetch date intact. The browser reads the bundled snapshot offline and falls back to the release archive if validation fails.

1. Publish the project including .github/workflows/inflation.yml and the initial snapshot to your GitHub default branch.
2. Allow GitHub-owned actions including checkout, setup-node and create-github-app-token. Keep the default token read-only in repository settings. The refresh job requests contents write, actions read and pull requests read. It uses a dedicated GitHub App to open PRs so Checks starts automatically. No bot approval or ruleset bypass is needed.
3. Under Actions > Refresh inflation choose **Run workflow** on the default branch. The scheduled check runs on the 28th of each month at 04:23 UTC (09:53 India). If a source is late or unavailable, run the workflow manually or wait for next month. Unchanged data creates no PR.
4. Under Settings > General > Pull Requests, enable **Allow squash merging**. Under Settings > Secrets and variables > Actions > Variables, add a repository variable named **INFLATION_AUTO_MERGE** with value **true**. Remove it or set it to false to return to draft-only mode. Close or merge existing inflation drafts before enabling.
5. Register a private GitHub App at [GitHub Developer Settings](https://github.com/settings/apps/new) with a unique name and the repository URL as homepage. Disable webhooks, leave callbacks blank and grant only Pull requests read and write plus automatic Metadata read. Install it on ArthaTrace only. Copy its Client ID to the Actions repository variable INFLATION_APP_CLIENT_ID. Generate a private key in the app settings. Store the entire PEM including both boundary lines as the Actions repository secret INFLATION_APP_PRIVATE_KEY. Keep the key outside the repository and never share it. Both values are required even for draft PRs.
6. Keep the main ruleset active with zero required approvals, resolved conversations, squash merging and the up-to-date verify check from GitHub Actions. No bypass or native auto-merge setting is needed. After local candidate checks, the refresh waits about 20 minutes for the Checks PR run and verify job on the tested commit. GitHub must report a clean merge state. Changed commits, an advanced base, failed checks or a timeout leave the PR for manual handling. Close stale PRs and rerun from main to regenerate. The workflow never merges an existing PR.
7. Enable GitHub Actions failure notifications. Review flagged drafts against the five official sources. Cloudflare Pages follows main directly. An ordinary no-change run verifies the data fetch only.

### Test the bot and protected merge on demand

After merging this workflow into main, select **Actions > Refresh inflation > Run workflow**, choose main and check **Test bot and automatic merging**. This creates a real pull request and production deployment. Leave the option unchecked for normal updates. The monthly schedule never selects it.

The test requires the configured GitHub App, automatic merging enabled, no pending inflation PR and identical validated observations from all five providers. If rates differ, run a normal refresh first. A test updates only the UTC verifiedAt timestamp in src/content/inflation.json. The original fetched date and every financial observation stay unchanged. A subsequent real update clears the previous verification timestamp.

Follow the PR link in the run summary. Check the single-file timestamp diff, the successful verify job and the merged status. Compare the squash commit with the production deployment in Cloudflare Pages. The workflow confirms the merge, while Cloudflare reports deployment separately. A missing PR or skipped merge step does not establish success.

The five URLs and series identifiers are in src/domain/inflation.ts. No personal records enter the refresh. Archived bulletin excerpts in src/content/events remain separately reviewed.

## Automatic production deployments on Cloudflare Pages

Connect the GitHub repository in Cloudflare Workers & Pages using Pages Git integration. Select the GitHub default branch as production and enable automatic production deployments. Use the repository root, NODE_VERSION=24, build command npm run build and output directory dist. Disable preview branch deployments if only production builds are needed. Keep analytics and script injection disabled. The Pages Git integration watches the production branch directly, including squash merges from Refresh inflation. No deployment secret or additional push workflow is required.

Check the production deployment commit against the merged commit. Confirm the HTTPS response includes the policy from public/_headers, open /#/context and compare the month and rates to the merged snapshot. Verify PDF import with a synthetic statement. Reload existing tabs to load the new build. Use one stable production hostname because browser vaults are origin-specific. Export an encrypted backup before changing hosts.
