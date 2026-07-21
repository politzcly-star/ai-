# Route B Video Beta deployment blocker closure

Task ID: `ROUTE-B-VIDEO-BETA-DEPLOYMENT-BLOCKER-CLOSURE`
Status: local P1 closure only — no production action authorized by this file

## Frozen scope

Close the three P1 local blockers recorded in
[the production NO-GO report](../audits/ROUTE-B-VIDEO-BETA-PRODUCTION-DEPLOYMENT-gate-report.md):

1. Reconcile the Video Beta daemon-restart test with the existing safe
   unrecoverable-task behavior.
2. Supply the required `projects.user_id` fixture value in `deploy.test.ts`.
3. Replace the stale `OPEN_DESIGN_SIDECAR_CONTRACT` test import with the actual
   `TAOLONG_SIDECAR_CONTRACT` export.

During the required workspace TypeScript check, two classes of same-source
compatibility-test references were also repaired. They are not additional
production P1s:

1. The stale `@open-design/sidecar-proto` package import in the tools-dev
   desktop-auth-gate test now names `@taolong/sidecar-proto`.
2. The stale `@open-design/desktop/main` package imports in three packaged
   desktop tests now name `@taolong/desktop/main`; the related tools-dev
   diagnostics assertion now matches the current `@taolong/daemon` advice.

No schema/migration, Provider protocol, point price, deployment configuration,
remote system, database data, or production process is in scope.

## Restart contract resolved

The current media task persistence contains no durable Provider `request_id`
field and no restart polling/resume seam. A crash therefore cannot prove that
polling the same Provider request is safe. Video Beta must take the safe
unrecoverable branch: it becomes `failed`, has no success artifact, refunds
the consumed transaction idempotently, and exposes `failed` (never
`interrupted`) through task and project metadata. A future change may resume
only after it durably persists the Provider request identifier and verifies
that the same request can be polled without a second submission.

The closure test covers one unrecoverable Video Beta task, one refund, a
project refresh showing `failed`, a second daemon boot, and two concurrent
same-`clientRequestId` submissions. It asserts no test Provider generator call
and no second refund.

## Authorization boundary

Local source/tests/documentation and a local commit are permitted. No real
Provider request, paid generation, deployment, push, remote mutation, secret
access, or production/database mutation is permitted.
