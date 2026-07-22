# Route B Video Beta HappyHorse provider Gate Report

Task ID: `ROUTE-B-VIDEO-BETA-HAPPYHORSE-PROVIDER`
Date: 2026-07-22
Baseline: `a55924f fix(web): restore light default and localize video`
Branch: `feature/ppt-clean-geometric`
Gate: **GO**
Findings: **P0=0, P1=0, P2=0**

## Decision

The local implementation gate passes. New Video Beta projects are routed to a
separate Jinsha provider using model `happyhorse-1.1-t2v`; the former xAI/Grok
video route is no longer used for new public Video Beta generation. Existing
contract-v1 Grok video projects remain readable and downloadable but cannot
silently submit a paid request to the new provider.

This gate authorizes the code as a deployment candidate only. It does not
record a production deployment, a production configuration change, or a real
provider request.

## Accepted behavior

- Provider contract uses multipart create, asynchronous status polling, and
  MP4 retrieval through either a returned direct URL or the provider-owned
  `/videos/{id}/content` endpoint.
- Authorization is sent only to provider-owned requests. A returned direct/CDN
  URL does not inherit the bearer credential.
- Provider failures do not read or persist response bodies. Output must be a
  non-empty `video/mp4` with an MP4 `ftyp` signature; stubs and HTML/JSON error
  bodies are rejected.
- Upstream request id is retained as non-secret structured task/file metadata.
- Public MVP is restricted to 720P, `16:9`/`9:16`/`1:1`, and 5/10/15 seconds.
- Frozen charging is 51/101/152 points for 5/10/15 seconds. Reservation,
  success, provider failure, cancellation, invalid artifact, and persistence
  failure paths preserve the existing referenced-transaction and idempotent
  refund semantics.
- Forged model, duration, aspect, resolution, contract fields, and legacy-v1
  generation requests fail before provider invocation or points mutation.
- Public UI, project metadata, cost display, and zh-CN copy identify
  HappyHorse/Jinsha instead of xAI/Grok.
- Deployment composition contains only a blank `OD_JINSHA_API_KEY`
  pass-through; no credential value is committed.

## Verification evidence

Independent read-only Luna review returned **GO**, with P0=0, P1=0, P2=0.
Its focused verification passed 14 provider tests and 19 route/billing tests
(33 total), daemon typecheck, and diff checks.

Root final verification completed with exit code 0 for:

- full daemon test suite;
- full web test suite;
- daemon and web typechecks;
- daemon production build;
- media model registry verification;
- repository guard checks;
- `git diff --check`.

A web production build also passed during the implementation/repair cycle.
The last repair affected daemon code only; the final full web tests and web
typecheck subsequently passed.

All provider behavior was exercised with deterministic fake fetch responses.
No authenticated upstream request or paid generation was made.

## Repair history

The first review identified boundary gaps around non-2xx response handling,
authorization on direct versus provider-owned URLs, structured upstream request
metadata, legacy-v1 routing, and terminal persistence/refund behavior. Focused
repairs and regression tests closed each item. The final independent review
found no remaining P0, P1, or P2 issue.

## Security and release boundary

The credential supplied in conversation was treated as exposed. It was not
used, read back, written to source, tests, configuration, logs, or this report.
It must be revoked and replaced before production configuration.

Production release remains a separate milestone requiring a fresh credential
entered through an approved secret channel, an explicit deployment action, and
a bounded paid acceptance test. At the frozen list price, the smallest 5-second
acceptance request is estimated at USD 0.70 and charges 51 platform points.

## Residual risks

- The upstream gateway has not yet been exercised end to end with a fresh
  credential, so response-shape or gateway-specific compatibility remains a
  deployment-time risk despite protocol fixture coverage.
- Provider availability, latency, rate limits, and actual billing can only be
  confirmed with a bounded real request.
- Production configuration, deployment, health checks, rollback evidence, and
  authenticated browser acceptance are not part of this local implementation
  gate and remain pending.

## Next authorized milestone

After credential rotation, run a separate production deployment and acceptance
task: configure `OD_JINSHA_API_KEY` without exposing it, deploy the reviewed
commit, verify health and legacy project regression, submit one 5-second 720P
text-to-video request, verify 51-point accounting and a playable downloadable
MP4, then retain the previous image tag as the rollback point.
