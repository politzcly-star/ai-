# Route B Video Beta production deployment — 3276f78

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-3276F78`  
Status: **BLOCKED — remote xAI credential and exact historical refund reference absent**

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
| Historical refund safety | BLOCKED | A consistent pre-refund database backup completed. Focused linkage found zero media-linked `consume` rows at amount `-2`, so no valid `consumeTxId`/user reference exists for `refundPoints(..., 2, { refTxId })`. No refund was attempted. |

## Required next authority

An authorized operator must make the xAI credential available to the non-interactive production Compose process, then permit a fresh boolean-only verification. For the historical compensation, supply the exact task/consume reference or correct data source; do not use an unlinked credit or direct SQL update.
