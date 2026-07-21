# Route B Video Beta production deployment — gate report

**Task:** `ROUTE-B-VIDEO-BETA-PRODUCTION-DEPLOYMENT`  
**Classification:** S4 controlled production deployment  
**Executed:** 2026-07-21T06:11:22Z (UTC)  
**Disposition:** **BLOCKED BEFORE CANDIDATE BUILD OR PRODUCTION MUTATION**

## Frozen source and local state

- Required branch: `feature/ppt-clean-geometric`; observed branch: `feature/ppt-clean-geometric`.
- Required commit and observed `HEAD`: `31e4b33919b9e72ffa81c550eb9895975d6d4f61`.
- `git diff --check` against the frozen commit passed.
- The only observed worktree item before this report was the untracked frozen Task Packet `tasks/ROUTE-B-VIDEO-BETA-PRODUCTION-DEPLOYMENT.md`; it was preserved and not included in any image or change.
- No source, configuration, provider, point-price, Nginx, database, schema, data, or remote compose change was made.
- A source scan found no migration/schema change in the frozen diff. Existing migration-related code remains outside this release change.

## Commands and safe observations

The following commands were run without reading, printing, copying, or committing `.env` content, tokens, cookies, passwords, private keys, or other credentials.

```text
git branch --show-current
git rev-parse HEAD
git status --short
git diff --check <frozen-sha>
git diff --name-only <frozen-sha>
git log --oneline -15 -- deploy
rg --files … deployment files
rg -n -i … migration/schema scan
corepack pnpm --version
corepack pnpm --filter @taolong/web exec vitest run -c vitest.config.ts <four Route-B web files>
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts <Route-B daemon files>
corepack pnpm --filter @taolong/web typecheck
corepack pnpm --filter @taolong/daemon typecheck
corepack pnpm --filter @taolong/daemon build
NEXT_DISABLE_TURBOPACK=1 corepack pnpm --filter @taolong/web exec next build
ssh -o BatchMode=yes -o ConnectTimeout=12 jinsha-prod <safe hostname/pwd/compose-location probe>
```

The authenticated SSH probe established that the existing production deployment path is `/www/wwwroot/ai.taolong.com/deploy/docker-compose.yml`. It did not read remote environment files, credentials, or arbitrary compose configuration and did not change remote state.

## Passed focused checks

| Check | Result |
| --- | --- |
| Route-B Web UI/registry test files | **22/22 passed** |
| Route-B video route test file | **4/4 passed** |
| `@taolong/web` typecheck | passed |
| `@taolong/daemon` typecheck | passed |
| `@taolong/daemon` production build | passed |
| Web production `next build` with equivalent Windows environment assignment | passed; static routes generated |
| Frozen-diff whitespace check | passed |

## Blocking local regressions

1. `apps/daemon/tests/media-tasks-routes.test.ts` fails consistently when run alone. After boot reconciliation reports that it interrupted one running task, the task endpoint returns `failed` rather than the required `interrupted` state. This is directly relevant to the frozen acceptance requirement for a recoverable queued → running → succeeded lifecycle, so production release and the one paid request are unsafe.
2. `apps/daemon/tests/deploy.test.ts` has an independent existing failure: `NOT NULL constraint failed: projects.user_id` in the Cloudflare Pages typed-info test.
3. Full workspace typecheck is blocked by an independent `@taolong/sidecar-proto` test typecheck error: missing export `OPEN_DESIGN_SIDECAR_CONTRACT` from `packages/sidecar-proto/tests/index.test.ts`.
4. The package-level Web `build` script uses POSIX inline environment syntax and cannot start under Windows PowerShell. The equivalent direct `next build` passed; no script was changed.
5. An initial package-script Web test invocation forwarded a literal `--` and therefore executed the full Web suite. It exposed pre-existing unrelated localization/settings failures. The focused Route-B files were then run directly and passed as recorded above.

## Production and acceptance actions deliberately not performed

- No immutable `video-31e4b33+UTC` image tag was built, pushed, archived, transferred, loaded, or applied. Image ID/digest/size: not created.
- No production health, route, Nginx, container, logs, or served-asset check was performed after the local lifecycle blocker; no production state was modified.
- No remote compose line was backed up or edited; no container was recreated; rollback is not applicable.
- Browser automation was not initialized. No desktop/mobile UI acceptance, project, task, provider request, charge, point balance observation, artifact, MP4 preview, or download was created.
- Exactly zero real provider requests and zero release-created projects/tasks/charges/artifacts occurred in this attempt.

## Independent Luna read-only review

Luna independently reviewed the frozen source, the packet, this evidence, and
the relevant tests without any production, browser, Provider, or secret
access. Its decision is **NO-GO / BLOCKED (P1 evidence and test-contract
blockers; no observed P0)** and **no rollback**.

It confirmed the source identity and that `31e4b33` contains no deployment,
compose, Provider, Nginx, database, or schema change. It also confirmed the
reported zero candidate/release/provider/browser/project/task/charge/artifact
actions are correctly scoped as execution evidence, while no independent
remote-mutation proof was collected because production was intentionally not
entered.

Luna found an important qualification to the first blocker: the failing
`media-tasks-routes.test.ts` fixture uses legacy `seedance-2`, whereas
`585d98f` intentionally changes boot reconciliation for `surface='video'` to
`failed`; its new persistence test explicitly expects the frozen Video Beta
`grok-imagine-video` recovery to be `failed`. Thus the failure is a P1
test/contract inconsistency, not evidence that a normal paid
queued-to-running-to-succeeded request would necessarily fail. It still
prevents a GO until the ownership/expected behavior is explicitly reconciled
and all required preflight checks are green. The `deploy.test.ts` `user_id`
fixture issue and stale sidecar export are independent P1 evidence blockers;
the PowerShell package-build syntax is a lower portability issue because the
equivalent build passed.

## Residual risk and next action

The daemon's persisted-running-task recovery contract is contradicted by an
older generic-video regression expectation. Releasing before its intended
failure-on-restart policy and the test contract are explicitly reconciled and
independently rechecked risks an unclear recovery/charge outcome during the
sole authorized paid 5-second request.

Next action: the source owner should repair or explicitly resolve the two independent failing daemon tests (especially `media-tasks-routes.test.ts`) and the workspace typecheck blocker, then request a fresh controlled deployment run. That run must repeat preflight before building a new timestamped candidate tag and must submit at most one real video request.

## Historical NO-GO follow-up (2026-07-21)

This report's historical **NO-GO / BLOCKED** decision and its zero-production-
action evidence are unchanged. The three local P1 blockers are addressed in
[the separate blocker-closure report](ROUTE-B-VIDEO-BETA-DEPLOYMENT-BLOCKER-CLOSURE-gate-report.md).
That local closure is not a production release or acceptance decision: any
deployment attempt must repeat the frozen controlled-deployment preflight and
authorization boundary.
