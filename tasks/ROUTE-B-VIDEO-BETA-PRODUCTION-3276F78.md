# Route B Video Beta production deployment — 3276f78

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-3276F78`  
Status: **BLOCKED — remote xAI credential for Video E2E absent**

## Scope and boundaries

- Frozen source: `3276f7858e93ffcf03decfc87510d5c73d22aa8e` (`fix(video): preflight provider billing`).
- Only `taolong` was recreated. Existing e7 and 74 rollback evidence remains retained; a protected pre-switch image-line restore script was created for this activation.
- No Provider request, source/configuration secret, direct SQL update, registry push, other service action, or cleanup was performed.

## Evidence

| Milestone | Result | Evidence |
| --- | --- | --- |
| Local candidate smoke | PASS | API health 200, SSR web 200, unauthenticated admin 401 under 384 MiB / 256-pid limits. |
| Offline transfer | PASS | Archive was 466,638,336 bytes; SHA-256 `9909d21ef4f1ba9ac9be774e003b83c8d8aba7f6ec49a3cc0dda5c30a56e326e` matched before remote load. |
| Service-only activation | PASS | Remote image `sha256:b1b8161f485ba31c87b5204c5f1466fe7349163dadd8048cfe254055682abc86`; `taolong` reached running/healthy, restart count 0. Public `/`, `/showcase`, `/projects`, and `/api/health` returned 200; short serious-log keyword count was 0. |
| Remote credential preflight | BLOCKED | Remote host environment, Compose declarations, and running-container XAI/OD_GROK credentials were absent. A persisted media-config file exists, but the effective Grok credential boolean was false. |
| Historical refund safety | PASS — no write required | A consistent pre-refund database backup completed. The project-anchored failed Video task has exactly one linked `-1` consume and exactly one idempotent refund referencing that consume. No second refund was eligible or attempted. |

## Project-anchored ledger reconciliation

- Anchor project: `c743f6ec-78f9-4487-9811-71547e3842bc`; its persisted Video generation task is `c6b40955-f743-4fb2-8c60-8f7613c5be4d`, with failed status and an error marker. The legacy `media_tasks` table contains no row for this task; the project metadata and ledger linkage are the durable relation.
- In the bounded acceptance window, the user ledger contains one Video consume (`-1`, `video beta grok-imagine-video/5s`) with matching `mediaTaskId`, followed by one `Refund: media_task_failed` whose `refTxId` matches that consume. The Video consume metadata has no project-id field; project-to-task metadata supplies that link.
- The same window also contains non-Video `-1` consumes before the Video consume/refund pair. This is the **video already refunded plus other consumption** classification, not duplicate Video consumption and not an outstanding two-point charge. Their legitimacy was not assessed by this focused reconciliation.
- Neither the project root metadata, its `videoGeneration` object, nor the linked consume metadata carries a legacy `billing.consumeTxId` or `billing.points` object. The task-id/consume-transaction/refund-reference chain above is the available authoritative linkage.
- Video consume `balance_after` was 86; its refund `balance_after` was 87; the current user balance is 87 and matches the refund ledger value. The difference from 89 is accounted for by the earlier non-Video ledger entries in this window, but this check does not establish whether those entries were legitimate.

## Required next authority

An authorized operator must make the xAI credential available to the non-interactive production Compose process, then permit a fresh boolean-only verification and the remaining UI/Provider E2E gates. The historical Video refund is already reconciled; do not issue an additional refund for this task.
