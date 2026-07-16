# DESIGN-PPT Content Planner Production M7 Gate Report

Task: `PPT-M7-CONTENT-PLANNER-PRODUCTION-20260715`
Status: **IN PROGRESS**

## Baseline and authorization

- Baseline: `12bcd8a9d9d4943e7e3bfb4bc2c76c7ed9e6e8d5`
- Worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Branch: `feature/ppt-clean-geometric`
- Human authorized Goal mode, local commit, and production deployment after passing self-review.
- Secret reads/exposure, paid provider calls, database writes/migrations, and unrelated cleanup remain excluded.

## Frozen route

See `tasks/DESIGN-PPT-CONTENT-PLANNER-PRODUCTION-M7.md`.

## Implementation evidence

- Added the versioned `ppt-content-m7@1` planner-content contract and structured `evidenceUnits` seam across prompt parsing, schema, normalization, repair, revision, and production compilation.
- The planner contract rejects generic residue, invalid role/count contracts, visual/geometry instructions in semantic units, overlong content, and non-finite chart values before normalization can discard or truncate evidence.
- The Clean Geometric compiler binds data, process, comparison, capability-matrix, and synthesis roles to topic evidence. Executive Editorial keeps the approved V4 geometry and binds exact structured-unit counts without truncation.
- Offline deterministic production content now covers the approved ten-role sequence for both an annual operating review and an AI product delivery narrative. No online provider was called.
- Additive evidence rounds `m7-content-planner-r1` through `r9` were retained. Root rejected r1-r8 for semantic/content defects; Luna rejected r9 because the raw seam could restore missing evidence units, two audience-copy surfaces escaped the generic-residue scan, and several bound labels repeated or contradicted topic semantics. No failed evidence was overwritten.
- Final source/evidence candidate: `evals/ppt-agent/.artifacts/m7-content-planner-r10/manifest.json`.
- Final browser preview: 10/10 slides for each approved visual system.
- Final local PowerPoint export: 10/10 slides for each approved visual system, all 1920×1080, with Office cleanup recorded and no Office profile/log read.
- Evidence manifest records `providerCalls: 0`, SHA-256 hashes, preview/PPTX parity checks, and PowerPoint render records.

### Focused checks

- Daemon PPT suite: PASS — 28 files, 204 tests.
- Web selector/API suite: PASS — 2 files, 6 tests.
- Daemon TypeScript build: PASS — `tsc --skipLibCheck -p tsconfig.json`.
- Web optimized production build: PASS — Windows-equivalent `NEXT_DISABLE_TURBOPACK=1 next build`.
- `git diff --check`: PASS.
- The route suite emits the known scheduler-after-test stderr after fixture databases close; the test process exits 0 and no production/external database was used.

## Self-review

- **ROOT ENGINEERING GO**: missing `evidenceUnits` now fails closed at the raw planner seam; notes and strategy roles enter the residue scan; exact-unit binding, focused tests, builds, and diff checks pass.
- **ROOT CONTENT GO**: Clean opener/roadmap/synthesis labels now follow the annual-review evidence chain; Executive reorder metadata follows actual page order; duplicate subtitle/body copy and duplicated bento evidence were removed.
- **ROOT VISUAL GO**: all 20 PowerPoint PNGs are 1920×1080. High-risk Clean pages 2/7/9 and Executive pages 2/6/7/9 were inspected at full size. The Clean chart direction and visible labels now match PowerPoint without a preview-only unit label; no overlap, clipping, off-canvas content, or unequal repeated-card geometry was found.
- This self-review is an engineering/content acceptance for deployment readiness, not a claim that automated checks replace future Human aesthetic review of arbitrary user prompts.

## Independent review

Luna r9 review: **NO-GO**. No P0. P1 findings covered missing-unit restoration, unscanned notes/roles, generic Clean structural labels, and stale Executive page-role metadata. P2 findings covered repeated content and preview/Office chart mismatch. The r10 repair above addresses those findings.

Luna r10 read-only re-review: **ENGINEERING GO / CONTENT GO / DEPLOYMENT GO**, with no P0/P1. Luna independently matched all 46 evidence-file SHA-256 entries, confirmed both Office exports at 10/10 and 1920×1080, and found no overlap, clipping, off-canvas content, or residual visual artifact on the reviewed key pages.

Luna reported a possible P2 metadata-encoding display issue for manifest `prompt/topicTerms`. Root re-read the JSON explicitly as UTF-8 and confirmed the Chinese strings parse correctly; the files, hashes, spec, HTML, and PPTX are unchanged. This is recorded as a reader-default caveat, not an artifact corruption.

## Commit and deployment

- Local source commit: `ee84d56a7bb1f95813b94d9e390abfd6970a8d49` (`feat(ppt): harden production content planning`).
- Docker Desktop production image build: PASS. Local release tag `taolong-ai:ppt-m7-ee84d56`; manifest digest `sha256:673ada11be7ab2a45d0f970ed27b69dca596b529f12950a0e84e02451f5c0893`.
- Database-free container smoke: PASS. The temporary container used a read-only root filesystem, no persistent mounts, and a Web-only command override. `/` and `/showcase` returned HTTP 200; the image contains `ppt-content-m7@1`. The temporary container was removed.
- Production-host staging: PASS. The verified image archive (`SHA-256 2205b078aacfe60dea957ec7338eafea7850470857d417adf2bf8f7773bef936`) was loaded on `jinsha-prod` and tagged `vanjayak/taolong:ppt-m7-ee84d56` (`sha256:49a13733942476bd8289558f954fdfbf215fcf7ddf8505acb7bf3e305e0c4ec4`).
- Rollback tag: `vanjayak/taolong:pre-m7-ee84d56-20260716` points to the current production image `sha256:41d93a668d839c28acc05cf70c7180e2af80a7893761d4b225ad39e2a79390af`.
- Production activation: **NOT PERFORMED**. The current `taolong` container remains healthy on `vanjayak/taolong:incident-fix-20260714-r1`, restart count 0. Source inspection proves daemon startup unconditionally invokes `migrate(db)`, `migrateTestimonials(db)`, and `seedTestimonials(db)`. Recreating the full Web+daemon topology would therefore cross the frozen no-database-write/no-migration boundary. Human authorization must explicitly expand that boundary before activation.

## Residual risk

- Live-provider prompt adherence is not proven because an online model call would require secret access and might incur cost; it was intentionally skipped.
- The deterministic fallbacks prove two production topics, not all possible topics or languages. Unknown topics still depend on provider quality plus the fail-closed content contract.
- PowerPoint rendering is proven on this Windows/Office installation; other Office/font environments may vary.
- Full repository-wide web typecheck remains outside this focused M7 gate; the touched selection path is covered by focused tests and a successful optimized build.
- The release image is staged on the confirmed production host but is not the active runtime. Production health and PPT-route smoke against the new image remain pending activation.
- A production PPT-route smoke would require authenticated state and may consume points/provider capacity; it was not run without separate authorization.
