# Route B Video Beta production acceptance — 8aec237 Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-8AEC237`  
Status: **BLOCKED/PENDING at M3–M5 — healthy candidate deployed; no paid request**  
Classification / route: **S4** — controlled single-service production release and bounded real-provider acceptance.

## Frozen contract

- Sole source worktree: `D:\taolong-ai-worktrees\ppt-clean-geometric`.
- Frozen source: `8aec237f26a6a5155858bb0cb561bc043b384ef6`; the functional source was clean for the executed pre-gates. After this documentation was created, the worktree contains only this Task Packet and its paired Gate Report as untracked docs.
- This supersedes the historical `5d6d5c9` FINAL packet only as the current attempt's baseline. Historical reports remain historical evidence.
- Authorized scope: build one immutable candidate from this commit; use the established credential-free archive transfer path; retain a protected pre-release image-line rollback point; change only the `taolong` image reference; recreate only `taolong`; then perform zero-cost production gates and at most one capped real Video Beta provider request.

## Safety boundaries

- No secrets, environment files, cookies, passwords, tokens, private keys, database contents/schema, Nginx configuration, provider configuration, pricing, other services, source behavior, push, PR, deletion, cleanup, or registry push are authorized.
- Evidence may contain only safe identity/status/checksum/count metadata.
- Roll back immediately on health, routing, UI-contract, malformed-input, duplicate-charge/task, artifact, or legacy-gate regression by using the retained rollback bundle and recreating only `taolong`.

## Milestone results

| Milestone | Result | Evidence |
| --- | --- | --- |
| M1 prerequisite — frozen-source/local gates and rollback readiness | PASS | Required Video/refund/recovery ancestry was present; migration inspection found no candidate-introduced migration requirement. Focused daemon suite: 22/22; focused web suite: 6/6; daemon and web typechecks passed; PowerShell-equivalent production web build passed (18 pages, 2 exports). Public health returned HTTP 200; the existing `taolong` service was running/healthy with restart count 0; a protected image-line-only rollback backup and executable rollback script were syntax/permission checked. The package's POSIX inline-environment build wrapper was not used on Windows. |
| M1 — candidate build and offline verification | PASS | The three initially stalled same-tag Docker clients eventually produced the sole intended image asynchronously: local Desktop identity `sha256:34cd7e44d443…`, Linux/amd64, 466,602,217 bytes. Its offline archive was 466,631,168 bytes with SHA-256 `f5f0c490…e801`; its archive config identity `sha256:1121eb7b555…5cf0` matched the remote loaded image. Isolated smoke passed API health 200, SSR home 200, unauthenticated admin 401, restart count 0; a second smoke with production-equivalent 384MiB/pids limits also passed without OOM. |
| M2 — publication | PASS | The matching archive was transferred and hash-verified before remote load. A first candidate activation was automatically rolled back when a malformed health-guard shell expression could not evaluate readiness; the old service recovered to healthy/public 200. The guard was corrected without source/config changes, then the same candidate was activated by changing only the `taolong` image reference and recreating only `taolong`. It reached `running/healthy`, restart count 0; public `/`, `/showcase`, `/projects`, and `/api/health` each returned 200. `/projects/` returns its canonical 308 redirect to `/projects`. |
| M3 — zero-cost production UI/HTTP acceptance | PENDING | HTTP portions passed, including public health and unauthenticated protected-route 401 boundaries. Three non-mutating browser recovery attempts could not yield usable production UI state: two page-state retrieval timeouts/reset after navigation and one debugger-attachment failure. No existing production tab/session was available to claim; private browser storage, cookies, and credentials were not inspected. The compact 390×844 UI, login UI, entry order/mapping, and Video allowlist are therefore not production-verified. |
| M4 — capped paid provider E2E | NOT ENTERED | M3 UI/login is pending. Provider requests: 0. Acceptance projects: 0. Tasks: 0. Charges/refunds: 0. MP4 artifacts: 0. |
| M5 — compatibility and safety acceptance | PARTIAL / PENDING | Candidate remains running/healthy/restarts 0. Public health returned 200; unauthenticated admin and projects routes returned 401; the last-100-line serious-keyword count was 0. Authenticated legacy Web/FileViewer, PPTX/PNG MIME/nonzero, Dashboard, Word HTML/DOCX, project/auth media, and real artifact checks remain pending because no usable authenticated browser session exists and M4 was not entered. |

## Stop condition and next authority

The original M1 client-stall observation was superseded when the same BuildKit build completed asynchronously and passed offline verification. The remaining blocker is the three-attempt production-browser/session failure, which prevents the required UI/login proof and any paid M4 action. Keep the current healthy candidate running; do not issue a provider request until an authorized operator supplies a usable logged-in production browser session. The protected rollback point remains retained and was successfully exercised during the first guarded activation.

## Documentation scope

This Task Packet and its paired Gate Report are the only intended repository changes for this attempt. They are not part of a candidate image and must remain docs-only.
