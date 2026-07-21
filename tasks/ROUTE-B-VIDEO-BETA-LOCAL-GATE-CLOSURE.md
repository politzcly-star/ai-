# Route B Video Beta local Gate closure

Task ID: `ROUTE-B-VIDEO-BETA-LOCAL-GATE-CLOSURE`
Status: **COMPLETE — local sub-Gates closed; overall release Gate remains PENDING / NO-GO**

## Goal and acceptance

Close the local release blockers observed at `c5715afb910b702ccf71f7d5fad37a33fb863309` without changing the frozen Video Beta feature contract:

1. `corepack pnpm` selects the root-pinned `pnpm@10.33.2` at every repository script hop that invokes pnpm.
2. `pnpm guard` accepts only the actual, documented compatibility/runtime JavaScript paths present in this source tree.
3. The root recursive typecheck no longer falls back to PATH pnpm 11.
4. A same-Node, same-Corepack-pnpm, same-install isolated comparison of `c5715af` and Video freeze `5d6d5c9` classifies the full Web failures; repair only Video failures or an evidenced shared root cause.
5. Run guard, recursive typecheck, full Web tests, a named current 20-Web + 9-daemon Video candidate, broader current Video supplements, Web/daemon production builds, and Git artifact checks; preserve any historical test-selection traceability gap instead of inferring it.

## Boundaries

Classification: **S3 local source/Gate repair**. This packet authorizes only local source, tests, audit documents, temporary isolated Git worktrees, and local commits. It does not authorize deployment, remote access or mutation, Provider calls, secrets, production operations, database mutation, global tool changes, push, or any broad test exclusion/guard weakening.

Compatibility: preserve Video Beta, the existing public service-worker URLs, daemon build compatibility entry, and evaluation script behavior. The Linux packaging container bootstrap remains separately documented because that image lacks Corepack.

## Baseline and verification

- Start: branch `feature/ppt-clean-geometric`, HEAD `c5715afb910b702ccf71f7d5fad37a33fb863309`, clean worktree.
- Comparison baselines: current `c5715af` (A) and Video freeze `5d6d5c9` (B), each installed and tested with Node 24 and Corepack-selected pnpm 10.33.2.
- Required evidence: exact commands, versions, exits, comparison classification, changed-path audit, residual risk, and separate functional and docs-only local commits.

## Stop conditions

Stop for a required secret/credential, Provider or production action, database mutation, deployment/restart, remote mutation, destructive action, a changed feature contract, or an unlisted source area needed for repair.

## Gate disposition

Passing the Corepack, guard, typecheck, focused Video, and production-build
sub-Gates does not clear the release Gate. The historical full Web suite is an
identical 70-test failure on both isolated source baselines and remains
unrepaired here; therefore this Packet closes with **PENDING / NO-GO** until a
separately authorized Web maintenance task produces a green full-suite result.

The historical final report records only the totals Web 20 + daemon 9, not the
original test-file command; Git cannot prove that original selection. A named
current candidate reaches 29/29 with Web `NewProjectPanel.test.tsx`,
`NewProjectPanel.media.test.tsx`, and `EntryView.mobile-create.test.tsx` (20),
plus daemon `modules/video/routes.test.ts` and `media-tasks-routes.test.ts`
(9). The frozen commit contains the same per-file counts, but this is not
evidence that it was the original historical command. This unresolved
historical-test provenance is a P1 audit-traceability gap.
