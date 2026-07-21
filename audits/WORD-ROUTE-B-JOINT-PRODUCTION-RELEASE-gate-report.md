# Gate Report: Word + Route B Joint Production Release

Task: `WORD-ROUTE-B-JOINT-PRODUCTION-RELEASE`  
Decision: **PASS** — superseded acceptance evidence: `WORD-ROUTE-B-JOINT-PRODUCTION-ACCEPTANCE-CLOSURE-gate-report.md`.

## Scope and immutable identity

- Frozen production source: `4252d18be553fe85f8120007eca3b1bce8313181` on `feature/ppt-clean-geometric`; required ancestors `7fef8f6`, `c5d04ef`, `3503fd5`, `0050852`, and `cf0f7c0` were verified.
- Candidate and active production image: `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`.
- Active runtime image ID: `sha256:f2309bfceeb866ac7650855d46287e92072e6c97b64c9e04556b9b927f5a34d2`.
- Offline archive SHA-256: `6616d5c1a6b796b4b546016eb05948aaadd8833dd76775313a028112e0b971c0`; server-side verification matched before `docker load`.
- No source feature commit was made or deployed after `4252d18`. This Packet/Report are local documentation only and are not a deployed-source claim.

## Release execution evidence

- Initial read-only preflight found `vanjayak/taolong:dashboard-2f71fc3-20260717-090000` running and healthy with restart count 0. Public no-cookie checks were `/api/health` 200, `/api/auth/session` 401, `/api/projects` 401, and `/projects` 200.
- Focused Word, Route B, PWA/notification, Dashboard/PPT/FileViewer tests and contracts/daemon/web typechecks passed at the frozen commit. The candidate built successfully, passed a Node runtime smoke (`v24.18.0`), and was transferred by archive with matching SHA-256.
- Only the `taolong` image line in the production compose was changed. The service was recreated with classic Compose service-only semantics; no stack-wide down, database action, Nginx edit, provider/configuration edit, or other service rebuild occurred.
- First environment-variable image override did not take effect; it left the old image active. It was immediately restored/recreated with the old image and remained healthy. A later anchored image-line update activated the candidate. This was not candidate traffic or a functional regression.
- Candidate post-release state: `running`, `healthy`, restart count `0`; `/projects` 200, `/api/auth/session` 401, `/api/projects` 401, `/api/health` 200; candidate-window `fatal`/`panic`/`uncaught` counts were zero.
- A later candidate-window read-only Nginx recapture confirmed `location ^~ /api/`, exact `location = /projects`, and `location ^~ /projects/`; the full five-keyword serious-log scan (`fatal`, `panic`, `uncaught`, `segmentation fault`, `out of memory`) returned 0.
- The old image line is retained in a protected remote backup and provides a service-only rollback path. No rollback condition has been evidenced after candidate activation.

## Acceptance status

| Area | Result | Evidence / qualifier |
| --- | --- | --- |
| Service rollout, health, auth boundary, logs | PASS | Active candidate and post-release checks above. |
| Build, source identity, archive transfer | PASS | Exact source, smoke and archive SHA-256 evidence. |
| Six public entries, desktop and 390×844, fresh bundle proof | **PENDING P1** | Production browser automation timed out before a usable DOM/screenshot assertion. |
| PWA `/sw.js`, cache retirement, API cache bypass, legacy upgrade | **PENDING P1** | No safe browser-service-worker observation completed. |
| Local completion notification | NOT RUN / non-blocking environment item | Permission was not altered; this release does not claim remote push/VAPID/PushSubscription. |
| Two real Word projects and two single provider calls | **PENDING P1** | No project was created and no paid provider call was made, avoiding unsupported retries. |
| HTML/DOCX artifact, download/MIME, Word read-only visual QA | **PENDING P1** | Depends on the unperformed Word acceptance projects. |
| Dashboard/PPT/image/web/media legacy regression | **PENDING P1** | Logged-in browser regression evidence was not completed. |
| Exact post-candidate Nginx-rule recapture and serious logs | PASS | All three required location forms remain present; full serious-keyword scan is 0. |

## Independent Luna review

Luna performed a read-only review of the Packet and runtime evidence. It found no evidence requiring a rollback and confirmed the candidate/service identity, health, auth boundary, archive chain, and single-service deployment boundary. It classified the absent browser/PWA/Word/Office/legacy acceptance as **P1 release-gate incompleteness**, with P2 traceability follow-up. The later Nginx/log read-only recapture closes its routing/log-evidence observation. It requires completion of the concrete browser acceptance checks before PASS.

## Gate and next safe action

**PENDING, not PASS.** The candidate remains running because no frozen rollback trigger has been observed; however it cannot receive operational GO until the P1 browser-based acceptance is completed or a proven production failure triggers the service-only rollback. A later continuation must use a functioning already-authorized browser session, create at most the two frozen Word projects, make at most one real provider call per project, and record fresh-bundle/PWA/legacy evidence without modifying production configuration.

## Residual risk

The deployed service has only runtime/smoke proof. User-visible entry ordering, SW migration/cache safety, paid Word production behavior, DOCX rendering in Word, and existing-project compatibility remain unverified. The Packet and this Report are currently local documentation artifacts; no push or PR occurred.
