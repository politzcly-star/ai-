# Gate Report: Route B Video Beta 生产部署重试与真实验收

**Task:** `ROUTE-B-VIDEO-BETA-PRODUCTION-RETRY`
**Classification:** S4 controlled production release
**Decision:** **NO-GO / ROLLED BACK**
**Executed:** 2026-07-21 UTC

## Baseline and scope

- Frozen source: `D:\taolong-ai-worktrees\ppt-clean-geometric`, branch
  `feature/ppt-clean-geometric`, HEAD
  `4ebf35da50a317d2f6c037eeddc3d85240e2e2ec` (`4ebf35d`).  It contains
  Video MVP `585d98f`, short public-entry naming `31e4b33`, the production
  blocker repair `fc6ccb8`, and docs-only audit corrections `f6b2568` and
  `4ebf35d`.
- The Packet was created from a clean worktree; after it was added, the only
  inherited/expected dirty item was that untracked Packet.  No source,
  Dockerfile, Provider configuration, points configuration, Nginx, database,
  schema, or user data changed in this retry.
- The earlier production report at `b2f3b83` remains a historical preflight
  **NO-GO** with zero production writes.  This report does not rewrite that
  conclusion.

## Preflight and candidate evidence

| Check | Exit/result |
| --- | --- |
| Branch/HEAD/known-dirty verification; `git diff --check` | passed |
| Corepack pnpm | `10.33.2` |
| Daemon Video/recovery/refund/dedup focused suite | 88 passed |
| Web entry/video focused suite | 22 passed during execution |
| Sidecar contract focused suite | 12 passed |
| Sidecar, daemon, and web typechecks; daemon and web production builds | passed |
| Migration/schema inspection | no release migration or schema requirement found |

The candidate was built from the frozen source as
`vanjayak/taolong:video-4ebf35d-20260721T070336Z`.

- Local image/config ID: `sha256:c214d20019d50ec6f2c3383aa6af0b488f554cc358d7a6c4ed534692f38f8f2f`.
- Local image size: `466,592,867` bytes.
- The registry push failed non-interactively; no credential was requested or
  extracted.  The authorized fallback (`docker save` → SHA-256 → transfer →
  remote checksum → load/tag) succeeded.
- Archive size was `466,622,976` bytes and SHA-256 was
  `6c508d3b982375e2f3535066e1399443662aab25e57cb31c07624df70bc1824a` on
  both ends.  The remote loaded config ID was
  `sha256:8e6d323c072bfa913363604e086213f2e989b1a1fda0bc6a3aac9d32579e697f`.

## Controlled release, freeze trigger, and rollback

Only the production compose `taolong` image line was backed up to a
UTC-named remote `/tmp` file and replaced; only `taolong` was recreated.
No full-stack shutdown or other-container action occurred.

The candidate first reached `running`/`healthy` with restart count `0`;
health was 200, logged-in projects was 200, unauthenticated projects API was
401, and no serious candidate log was observed.  Nginx priority rules for
`^~ /api/`, exact `= /projects`, and `^~ /projects/` remained present.

Before any video submission, a fresh served bundle exposed forbidden Video
Beta options: **image-to-video + built-in audio** and the additional **4:3**
and **3:4** ratios.  This violates the frozen text-only, no-audio contract and
the allowed `1:1`/`16:9`/`9:16` set.  It is a Packet rollback condition, so
the release was immediately stopped.

The exact previous compose image line was restored and only `taolong` was
recreated.  The restored runtime is
`vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`, image
`sha256:f2309bfceeb866ac7650855d46287e92072e6c97b64c9e04556b9b927f5a34d2`,
with `running`/`healthy`, restart count `0`, health/projects/unauth results
200/200/401, no serious logs, and the Nginx rules above still present.

## Real-call and regression disposition

The freeze occurred before creation/submission.  Counts for this retry are:

| Item | Count |
| --- | ---: |
| Release-created Video Beta projects | 0 |
| Video tasks | 0 |
| Provider request IDs / real calls | 0 / 0 |
| Provider spend | $0.00 |
| Points charges or refunds | 0 / 0 |
| MP4 artifacts | 0 |

Consequently no mobile/legacy browser regression or real 5-second MP4
acceptance was performed: the Packet requires rollback, not a paid retry,
after this UI-contract failure.  The prior accepted web/PPT/PNG/Dashboard/Word
evidence is unchanged but does not compensate for the Video Beta violation.

## Independent read-only review

Luna independently confirmed branch `feature/ppt-clean-geometric`, HEAD
`4ebf35d`, clean diff-check, and the known untracked Packet before this Gate
Report.  It also independently found that the source directly causes the
observed violation: `NewProjectPanel` uses the complete `MEDIA_ASPECTS` set,
whose definition includes `1:1`, `16:9`, `9:16`, `4:3`, and `3:4`; the
`grok-imagine-video` hint advertises image-to-video and built-in audio.  This
conflicts with both the frozen Packet and Route B maturity document.

Luna reran read-only focused evidence: web registry/NewProjectPanel/mobile
20/20 and daemon media-task/deploy 76/76.  Those results do not validate the
remote image, archive transfer, running container, browser capture, or zero
production-object counts; those are recorded as execution evidence above.
The existing web tests assert model identity/metadata but neither render and
assert the Video Beta forbidden controls nor constrain its aspect list or
capability hint; this is why green focused tests did not catch the product
contract gap.
Luna verdict: **NO-GO / ROLLED BACK**, observed P0=0 and P1=1 (the served UI
contract failure).  It also identified the initially missing retry Gate
Report as an auditability P1; this report closes that documentation gap but
does not repair the product P1.

## Safety boundaries and residual risk

- No secret, `.env`, token, cookie, password, or private key was read,
  output, copied, or committed.  No database/Nginx/Provider/price mutation,
  push, PR, deletion, or second paid attempt occurred.
- The one-call authorization remains unused; a new S4 Packet/preflight is
  required after an authorized source/UI repair.  It must not reuse this
  candidate or infer a passing real-provider result.
- Root cause is a source/UI contract gap that passed the existing focused
  checks.  Future work must constrain the Video Beta controls and add a
  production-relevant regression for text-only/no-audio and exactly the three
  allowed ratios, then repeat the entire release sequence.

## Follow-up link (source repair only)

The historical **NO-GO / rolled-back** decision above is unchanged. The
authorized local source/test remediation is tracked by
[ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md](../tasks/ROUTE-B-VIDEO-BETA-UI-CONTRACT-CLOSURE.md).
Its separate Gate Report is the only place that may record the subsequent
local verification outcome; this link does not imply a new deployment, real
provider call, spend, or production PASS.
