# Route B Video Beta HappyHorse Production Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-HAPPYHORSE-PRODUCTION`
Status: **PENDING / NO-GO — candidate deployed; upstream paid acceptance failed 2026-07-22**
Risk/route: **S4 production milestone: preflight → immutable image → reversible service-only release → one bounded paid acceptance → independent review → Gate Report**

## Goal

Deploy reviewed source commit `1af5a157418fca6388104bddbe3f3fae9c514da3`
to the existing Taolong production application and prove that the public Video
Beta route can create one real 5-second 720P `happyhorse-1.1-t2v` video through
the configured Jinsha gateway, persist a playable/downloadable MP4, and charge
exactly 51 platform points.

## Authorization

Human explicitly authorizes:

1. use of the credential supplied in this conversation for this provider;
2. secure production configuration of `OD_JINSHA_API_KEY` without printing or
   committing its value;
3. local immutable Docker image build and credential-free archive transfer;
4. remote image load and replacement/recreation of only the `taolong` service;
5. one normal authenticated 5-second paid Video Beta generation request;
6. creation and retention of one clearly named production acceptance project;
7. immediate service-only rollback to the observed pre-release image if a
   rollback trigger occurs.

The credential value must never appear in source, tests, documentation, command
output, logs, screenshots, or the Gate Report.

## Frozen release and acceptance

- Candidate source is exactly `1af5a15`; documentation-only evidence commits
  created after deployment are not part of the runtime source identity.
- Reconfirm the active production image, image ID, service health/restart count,
  Compose location, Nginx `/api/` and `/projects` precedence, public health and
  unauthenticated auth boundary before mutation. That observed image is the
  rollback target.
- Build a unique immutable AMD64-compatible image. Prefer the established
  `docker save` → secure transfer → remote SHA-256 verification → `docker load`
  flow. Never overwrite an existing tag.
- Back up only the exact Compose/config material that must change. Change only
  the `taolong` image reference and the minimal provider secret injection needed
  by this release. Recreate only `taolong`; do not use stack-wide `down`.
- Post-switch runtime must be `running`, healthy, restart count 0, with public
  `/api/health` 200, `/projects` 200 without a redirect loop, unauthenticated
  protected APIs 401, retained Nginx precedence, and no new severe logs.
- In an existing authorized login session, verify the Chinese Video Beta entry
  and model/cost/points display. Create one named acceptance project, submit one
  5-second 720P text-to-video request, and verify: request accepted; 51 points
  reserved/charged exactly once; terminal success; non-empty playable MP4;
  preview/download/reload work; metadata identifies HappyHorse/Jinsha and keeps
  an upstream request id without exposing credentials.
- Read-only regression: an existing v1 Grok video project remains readable and
  does not offer silent paid regeneration; existing Word, Dashboard, PPT,
  image, and webpage project access is not broken.

## Rollback triggers

Immediately restore the observed pre-release image/config and recreate only
`taolong` if the candidate identity is wrong, the service is unhealthy or
restarting, core routes/auth regress, Nginx routing is displaced, severe logs
appear, billing is not exactly 51 points once, the provider request produces an
invalid/non-MP4 artifact, or an in-scope P0/P1 cannot be repaired safely within
three focused attempts.

After rollback, repeat health, route, auth, restart-count, and severe-log checks.
Do not delete the acceptance project or provider job.

## Non-goals

No unrelated source repair, database/schema/manual SQL change, Nginx edit,
other-service restart, DNS/firewall change, registry credential access, Git
push/PR, cleanup/deletion, additional paid request, other duration/resolution,
image-to-video, or secret inspection/output. Do not alter Word, Dashboard, PPT,
image, webpage, authentication, points packages, or other provider behavior.

## Evidence and final gate

Record local source/build identity, archive checksum, remote loaded image ID,
pre/post runtime and route evidence, rollback material, redacted provider
configuration presence, one paid request lifecycle, exact points delta, MP4
MIME/size/playback/download, legacy regressions, and short severe-log watch.
An independent Luna read-only reviewer must return P0=0/P1=0 before final PASS.

## Stop conditions

Stop only for a material contract/authority change, absence of a safe secret
injection path, inability to identify or restore the rollback target, unsafe
production state, or the same blocker after three focused repair attempts.

## Execution evidence — 2026-07-22

- Candidate source `1af5a15` was built as a unique Linux/AMD64 image, passed
  isolated health/home/auth smoke, transferred as an offline archive, and
  matched by size and SHA-256 before remote `docker load`.
- The actual pre-release image and Compose material were retained as rollback
  evidence. Only the `taolong` image reference changed; classic Compose
  recreated only `taolong`. No Nginx, database, schema, DNS, firewall, or other
  service was changed.
- Production candidate is `vanjayak/taolong:happyhorse-1af5a15-20260722T151500Z`.
  It is running, healthy, restart count 0. Public `/api/health` is 200,
  `/projects` is 200 without redirect, unauthenticated `/api/projects` is 401,
  required Nginx route precedence remains present, and the short severe-log
  observation is empty.
- Jinsha configuration was saved through the authenticated administrator media
  configuration UI. The UI reported `已保存`; after reload the password field
  was empty/masked. No credential was committed or placed in shell/SSH output.
- Test account balance was 87 points. One project was created:
  `[验收] HappyHorse Video 5s 2026-07-22`, id
  `7feb1c31-faa5-407f-aa4b-8eb877c6913e`. Its frozen settings were
  `happyhorse-1.1-t2v`, 720P, 16:9, 5 seconds, USD 0.70 estimate, 51 points.
- Exactly one paid generation was submitted. It failed before an upstream task
  id or artifact existed with safe classification `jinsha_submit_http_500`.
  The application did not read or retain the upstream response body.
- Billing is correct and closed: exactly one `-51` consume and one referenced
  `+51` refund; no duplicate transaction. Browser balance returned to 87.
- Read-only inspection of the authorized Jinsha administration surface found
  no recorded `/v1/videos` usage, no configured channel in channel pricing,
  and no channel monitor. Existing account/usage records are OpenAI-only. This
  proves only that the gateway currently exposes no visible HappyHorse/video
  upstream channel configuration; it does not by itself prove credential or
  provider entitlement validity.
- No second paid request was made. The candidate remains deployed because the
  service, routes, authentication, logs, and refund semantics are healthy; the
  release is not claimed as Video Beta PASS.

Current Gate: runtime deployment **GO**; Video Beta production acceptance
**PENDING / NO-GO (P1 upstream channel/configuration blocker, P0=0)**. A new
paid attempt is prohibited until an actual HappyHorse upstream channel/account
is configured or the gateway operator confirms the 500 has been repaired.
