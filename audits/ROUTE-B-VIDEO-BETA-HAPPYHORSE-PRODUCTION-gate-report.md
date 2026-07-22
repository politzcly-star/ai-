# Route B Video Beta HappyHorse Production Gate Report

Task ID: `ROUTE-B-VIDEO-BETA-HAPPYHORSE-PRODUCTION`
Date: 2026-07-22
Candidate source: `1af5a157418fca6388104bddbe3f3fae9c514da3`
Decision: **PENDING / NO-GO — runtime GO, paid Video Beta acceptance P1**

## Executive result

The reviewed HappyHorse candidate is deployed and the Taolong production
application is healthy. Core routes, authentication boundary, Nginx precedence,
restart count, severe logs, and rollback readiness pass.

The one authorized paid 5-second request reached the Jinsha gateway but failed
at submit with HTTP 500 before an upstream task id or MP4 existed. Taolong
refunded the exact 51-point reservation once. Therefore the deployment itself
is operationally safe, but Video Beta cannot receive production PASS.

## Release evidence

- Immutable image tag:
  `vanjayak/taolong:happyhorse-1af5a15-20260722T151500Z`.
- Loaded image id:
  `sha256:7b82e8962e33ddf58236537ad563d5cf39b1b015a543f9096150376b6a613bb2`.
- Image is Linux/AMD64 and passed isolated health/home/protected-API smoke.
- Offline archive transfer completed with matching local/remote byte count and
  SHA-256 before remote load: remote archive
  `/tmp/taolong-happyhorse-1af5a15-20260722T151500Z.tar`, 466,652,672 bytes,
  SHA-256 `c17ea5cb5bf3e0b233e10a6f972fdbe060239c448126080d06a3eabbeaf969f6`.
- The observed pre-release image, an explicit rollback tag, and the original
  Compose material remain available. Only `taolong` was recreated; no stack-wide
  stop occurred.
- Pre-release image:
  `vanjayak/taolong:video-3276f78-20260721T143951Z` /
  `sha256:b1b8161f485ba31c87b5204c5f1466fe7349163dadd8048cfe254055682abc86`.
  Rollback tag `vanjayak/taolong:pre-happyhorse-1af5a15-20260722T151500Z`
  points to that same image. Compose backup:
  `/tmp/taolong-compose-pre-happyhorse-1af5a15-20260722T151500Z.yml`.
- Candidate runtime is running, healthy, restart count 0. Public evidence:
  `/api/health` 200; `/projects` 200 with no redirect; unauthenticated
  `/api/projects` 401; expected Nginx `/api/`, exact `/projects`, and
  `/projects/` rules retained; short severe-log count 0.

## Provider configuration evidence

The authorized credential was entered only through the authenticated Taolong
administrator media-provider UI. The page showed `已保存`; after a full reload,
the HappyHorse password control was empty and remained type `password`. This is
UI evidence that the saved configuration is not read back into that control; it
does not prove upstream availability or entitlement. No secret value is included
in source, Compose, shell commands, documentation, or this report.

## Paid acceptance evidence

- Account balance before request: 87 points.
- Project: `[验收] HappyHorse Video 5s 2026-07-22`.
- Project id: `7feb1c31-faa5-407f-aa4b-8eb877c6913e`.
- Frozen contract shown by the normal product UI: HappyHorse/Jinsha,
  `happyhorse-1.1-t2v`, 720P, 16:9, 5 seconds, USD 0.70, 51 points.
- Exactly one generation request was submitted.
- Terminal result: failed, safe code `jinsha_submit_http_500`; no provider task
  id, progress event, file, or video artifact was created.
- Billing: exactly one consume of 51 points and exactly one referenced refund
  of 51 points, without duplicates. Browser balance returned to 87.
- No retry was submitted and the failed project is retained as evidence.

## Root-cause boundary

Read-only inspection of the already-authorized Jinsha administration surface
showed no `/v1/videos` entry in usage, no configured channel in channel pricing,
and no configured channel monitor. The visible upstream account/usage inventory
is OpenAI-only. Combined with the Taolong task's submit-time HTTP 500 and absence
of a provider request id, the best-supported inference is that the blocker lies
in gateway HappyHorse/video routing, channel configuration, or provider account
provisioning. The precise provider-side cause is not proven. Taolong runtime,
request accounting, and Nginx remained healthy; MP4 persistence was not reached.

No response body, authorization header, cookie, session store, database secret,
or credential was read or recorded. The precise provider-side explanation for
the HTTP 500 remains **待上游确认**.

## Gate findings

- P0: 0.
- P1: 1 — Jinsha has no visible configured HappyHorse/video channel and returns
  HTTP 500 when creating the single authorized job.
- P2: 0 at this stage.

Operational rollback is not triggered: the candidate is healthy, core routes
and auth pass, no severe logs appeared, and billing/refund semantics are exact.
Keeping the candidate deployed preserves the new safe failure/refund behavior;
it is not a claim that Video Beta works in production.

## Required closure

The gateway operator must configure or enable a real HappyHorse 1.1 T2V channel
and confirm model entitlement/account funding, or explicitly confirm that the
submit-time 500 has been repaired. Only then may a separately authorized single
5-second retry be made. PASS additionally requires upstream task id, terminal
success, one 51-point charge without refund, a non-empty playable/downloadable
MP4, reload persistence, legacy regression, and a clean post-request log check.
