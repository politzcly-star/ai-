# Gate Report: Route B Video Beta production acceptance — 8aec237

Task: `ROUTE-B-VIDEO-BETA-PRODUCTION-8AEC237`  
Classification: S4 controlled production milestone  
Decision: **BLOCKED/PENDING — healthy candidate deployed; M3 UI/login and M4 paid E2E incomplete**

## Baseline and boundaries

- Frozen source: `8aec237f26a6a5155858bb0cb561bc043b384ef6` in the designated worktree; the functional source was clean for the executed pre-gates. Immediately before the docs-only evidence commit, the worktree contained only this Gate Report and its paired Task Packet as documentation changes.
- The historical `5d6d5c9` FINAL packet and its NO-GO are historical only, not this attempt's release baseline.
- No secret, environment file, credential, cookie, password, private key, database data/schema, Nginx configuration, provider configuration, pricing, other container, remote configuration, source behavior, push, or registry operation was changed.
- A deployment Compose file was found to contain plaintext SMTP credentials. No value or identifying fragment was recorded, copied, or further inspected; an authorized owner should rotate them separately.

## M1 prerequisite evidence

| Gate | Result |
| --- | --- |
| Public production health | HTTP 200. |
| Existing service baseline | `taolong` was running and healthy with restart count 0; no service action was taken. |
| Rollback readiness | Protected image-line-only rollback backup and executable restore command were created; backup permission, script permission, and script syntax were verified. The rollback point remains retained and unused. |
| Frozen-source identity | HEAD exactly `8aec237f26a6a5155858bb0cb561bc043b384ef6`; required Video/refund/recovery ancestry checks passed. |
| Migration inspection | No candidate-introduced release migration/schema requirement found. |
| Daemon focused tests | `vitest` Video/media/recovery/refund files: 4 files, 22 tests passed. |
| Web focused tests | Capability/media files: 2 files, 6 tests passed. |
| Typechecks | Daemon and web typechecks passed. |
| Web production build | Windows PowerShell-equivalent `next build` passed: 18 pages and 2 exports. The package wrapper was skipped because its POSIX inline-env syntax is not executable by Windows. |

## M1 candidate evidence

Docker Desktop's Linux/amd64 engine remained responsive while three same-tag build clients were stopped after bounded no-progress observations in the Dockerfile `pnpm install` layer. BuildKit subsequently completed that same sole candidate asynchronously rather than producing a second tag.

- Candidate local Desktop identity: `sha256:34cd7e44d443519e0421fea7a288ca42d4a935c8baa8ab8dfe68d70d2beadf3d`, Linux/amd64, 466,602,217 bytes, created `2026-07-21T12:29:53Z`.
- Offline archive: 466,631,168 bytes; SHA-256 `f5f0c4907916bc852d367307033c45e9e5341d820130d45fe98da90eb168e801`.
- The archive config identity `sha256:1121eb7b55571cf592352971f653a337be7499286f06ec2e666f4757cd905cf0` is the remote loaded image identity. The differing local Desktop index identity is not an archive mismatch.
- Two isolated candidate smokes passed: default constraints and production-equivalent 384MiB/pids limits. Each observed API health 200, SSR home 200, no restart, no OOM, and unauthenticated admin 401.

## M2 publication evidence

- Secure transfer completed; remote archive byte count and SHA-256 exactly matched the local archive before `docker load`.
- The first service-only candidate activation was automatically rolled back by the retained rollback command because its health-guard shell expression was malformed by nested quoting. The former image recovered to running/healthy/restarts 0 with local and public health 200. This did not demonstrate a candidate health failure.
- The guard was revalidated with a quote-safe readiness expression. The second service-only activation changed only `taolong`'s image reference and recreated only `taolong`; it reached `running/healthy`, restart count 0, using remote identity `sha256:1121…5cf0`.
- Public HTTP after activation: `/` 200 (31,941 bytes), `/showcase` 200 (19,387 bytes), `/projects` 200, `/api/health` 200 (29 bytes). `/projects/` correctly canonicalizes with 308 to `/projects`. The last-100-line serious-keyword count was 0; no raw logs were recorded.

## M3–M5 current state

- M3 UI/login: **PENDING**. Three no-side-effect Chrome recovery attempts failed to yield usable page state: two page-state retrieval timeouts/reset after navigation and one debugger-attachment failure. No existing production browser tab/session was available to claim. Cookies, local storage, credentials, and private browser state were not read.
- M4 provider E2E: **NOT ENTERED**. Provider requests, acceptance projects, tasks, charge/refund events, and MP4 artifacts are all zero.
- M5 safety/compatibility: **PARTIAL**. Candidate runtime remains running/healthy/restarts 0. Public unauthenticated checks: health 200, admin 401, projects 401. Authenticated compatibility/artifact validation remains pending; no account was fabricated and no database was inspected.

## Skipped checks and residual risk

Skipped checks are the authenticated portions of M3 and M5 plus all M4 work: compact 390×844 visual contract, login UI, public entry order/mappings, Video allowlist/malformed-input production proof, real provider E2E, billing/ledger behavior, downloadable MP4, and authenticated legacy artifact compatibility. They require a usable authorized production browser session and must not be simulated or bypassed.

Residual risk remains material: M3's visual/login contract and all paid/provider/artifact/ledger behavior are unproven. The deployment Compose plaintext-SMTP-credential finding is also a separate security risk that requires authorized credential rotation; no credential material is present in this report.

## Required next action

Provide an authorized usable logged-in production browser session, then complete M3 UI/login proof before the single capped M4 Provider request. Keep the healthy candidate deployed unless a new observed regression requires the retained service-only rollback. Do not issue a provider request from the current blocked/pending state.
