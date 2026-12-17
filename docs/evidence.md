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
