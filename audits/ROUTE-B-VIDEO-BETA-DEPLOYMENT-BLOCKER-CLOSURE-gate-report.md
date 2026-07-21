# Route B Video Beta deployment blocker closure — gate report

**Task:** `ROUTE-B-VIDEO-BETA-DEPLOYMENT-BLOCKER-CLOSURE`
**Classification:** S3 local P1 closure
**Decision:** **LOCAL BLOCKERS CLOSED; production deployment remains unexecuted**

## Scope and evidence

This closure addresses the three P1 blockers in the prior production NO-GO
report. The required workspace TypeScript check also exposed two classes of
same-source compatibility-test references; their minimal repairs are recorded
separately below and are not additional production P1s. The historical NO-GO
decision is retained; this report is not a deployment gate and does not claim
production verification.

| Blocker | Closure |
| --- | --- |
| Restart test expected public `interrupted` for Video Beta | The test now seeds an actual `grok-imagine-video` task with a reserved consume transaction but no durable Provider `request_id`. It verifies safe `failed` state, one idempotent refund, no generator call, refreshed project `failed` metadata, second daemon boot, and concurrent duplicate request deduplication. |
| Deploy fixture omitted `user_id` | The typed Cloudflare Pages fixture now passes `userId`; existing deployment round-trip and metadata assertions remain intact. |
| Stale sidecar export | The contract test imports and asserts the actual `TAOLONG_SIDECAR_CONTRACT` export, without restoring the removed old API. |
| **Workspace TypeScript compatibility references (not production P1s)** | **Minimal test-only corrections discovered while running the required full typecheck.** |
| Discovered stale sidecar package import | The tools-dev desktop-auth-gate test now imports the installed workspace package `@taolong/sidecar-proto`; its gate-state test intent is unchanged. |
| Discovered stale desktop/test-contract imports | The three packaged desktop tests now use the exported `@taolong/desktop/main` module, while the tools-dev diagnostics assertion matches the current `@taolong/daemon` rebuild advice. No production implementation changed. |

The source still rejects stub/empty/non-MP4 Video Beta results before they can
become a succeeded artifact. No test fixture is presented as a real Provider
result.

## Reproduced failures before repair

1. `tests/media-tasks-routes.test.ts`: expected `interrupted`, received
   `failed` after boot reconciliation.
2. `tests/deploy.test.ts`: `NOT NULL constraint failed: projects.user_id`.
3. `@taolong/sidecar-proto` typecheck: no exported member
   `OPEN_DESIGN_SIDECAR_CONTRACT`.
4. Equivalent workspace typecheck then exposed
   `tools/dev/tests/desktop-auth-gate.test.ts` importing the removed package
   name `@open-design/sidecar-proto`.
5. The packaged typecheck's desktop build then exposed three test imports of
   `@open-design/desktop/main`; the tools-dev full test also exposed one stale
   `@open-design/daemon` diagnostic-text expectation.

## Passed local checks

| Check | Result |
| --- | --- |
| Daemon Video Beta/restart/persistence focused tests | 13 passed |
| Daemon deploy fixture suite | 75 passed |
| Sidecar proto typecheck | passed |
| Sidecar proto contract suite | 12 passed |
| Tools-dev compatibility suite | 13 passed |
| Desktop build plus packaged source/test TypeScript checks | passed |
| Daemon build and Web production build | passed |

## Safety and residual risk

No Provider call, paid generation, deployment, remote write, push, secret
access, or production/database mutation occurred. Because no durable Provider
`request_id`/resume poller exists, all interrupted in-flight Video Beta tasks
remain intentionally unrecoverable and are failed/refunded once. Any future
production release still requires a new controlled preflight and the separate
authorized deployment procedure.

The root typecheck script and packaged typecheck script invoke the globally
installed pnpm 11, while the repository requires pnpm 10.x. Their equivalent
Corepack 10.x package checks passed after the compatibility-test import fixes.
Best-effort full daemon and packaged/Web runs still expose unrelated legacy
fixture/UI failures and an incomplete local Electron installation; they are
not treated as evidence for this closure.
