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
