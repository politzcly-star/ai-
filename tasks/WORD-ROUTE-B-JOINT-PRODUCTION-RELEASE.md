# Task Packet: Word + Route B Joint Production Release

Task ID: `WORD-ROUTE-B-JOINT-PRODUCTION-RELEASE`  
Status: **FROZEN — Human production authorization received 2026-07-21**

## Classification, baseline, and route

- S4 production milestone: frozen packet → preflight → immutable image build and controlled release → production acceptance → narrow in-scope repair or rollback → independent read-only Luna review → Gate Report.
- Source worktree/branch: `D:\taolong-ai-worktrees\ppt-clean-geometric`, `feature/ppt-clean-geometric`.
- Frozen source commit: `4252d18be553fe85f8120007eca3b1bce8313181`; it must retain `7fef8f6`, `c5d04ef`, `3503fd5`, `0050852`, and `cf0f7c0`.
- Dirty baseline is clean before this Packet. Unknown source changes discovered later stop release; no reset, stash, checkout, cleanup, or overwrite is allowed.

## Authorized production scope

1. Build a candidate image from exactly the frozen commit, tagged immutably with `4252d18` and a UTC timestamp. Record image identity, inspect metadata, archive SHA-256, and any available digest.
2. Transfer by existing authenticated registry or, if non-interactive registry authentication is unavailable, by `docker save` plus secure transfer, remote SHA-256 verification, `docker load`, and tag. Never expose or extract credentials.
3. Replace/recreate only the production `taolong` application service. Preserve its previous image/tag as rollback and do not stop or rebuild other services, alter Nginx, database/schema/data, provider configuration, credits/prices, firewall, DNS, or compose topology.
4. Production acceptance covers health/auth boundaries, exact Nginx routes, six governed public entries at desktop and 390×844, fresh-bundle evidence, PWA `/sw.js`/cache/API behavior, safe local-notification observation where pre-granted, two named Word projects at most, and existing Dashboard/PPT/image/media compatibility checks.
5. Create and permanently retain at most these two acceptance projects: `Word验收-商务简报-2026-07-21` and `Word验收-正式报告-2026-07-21`. Make at most one real text-provider generation call per project and never automatically retry a paid call.

## Acceptance and evidence

- Current production image/service state, health, restart count, auth endpoints, Nginx exact `/projects`, `^~ /projects/`, `^~ /api/` rules, serious-log baseline, and rollback command class are read-only recorded before and after release.
- Required targeted Word, entry-governance, PWA/notification tests and build/typecheck evidence are rerun or explicitly tied to this exact HEAD.
- Provider configuration is only checked for enabled/presence through a safe existing interface. Values are never read or reported; if that cannot be done safely, real Word generation is the validation.
- Both Word runs must produce successful HTML and DOCX artifacts. Verify non-empty files, filename/MIME/download behavior, content structure and the two visibly distinct styles. Record DOCX byte size/SHA-256 and open each only read-only in Microsoft Word when available.
- `/api/` must not be served from Service Worker cache; `taolong-v3` retirement and `taolong-v4` behavior must be evidenced. New registration must be `/sw.js` at root scope. A legacy-worker upgrade is attempted only in an isolated/safe browser context; an unavailable safe old registration is documented, not fabricated.
- No database migration is included.

## Explicit correction of notification terminology

This release verifies the existing local Service Worker completion notification (`registration.showNotification()`) only when the browser already grants permission. It does **not** claim or require PushSubscription, VAPID, backend remote push, or a delivered remote push. Historical reports remain unchanged.

## Frozen rollback conditions

Immediately restore the pre-release application image and verify health if any of: unhealthy service or persistent restart; health non-200; login, `/projects`, or API main-path failure; governed entries fail/fail to load fresh bundle or hidden entry becomes public; a Word run has systemic generation or dual-artifact failure; Dashboard/PPT/image/legacy compatibility regression; SW caches API or serves inconsistent bundle; or sustained candidate-related serious logs. Rollback changes only the application image/service and preserves database, Nginx, other containers, images, archives, and acceptance projects.

## Non-goals and boundaries

No source feature work outside a P0/P1 narrowly necessary repair; no runtime hot edit; no secret/cookie/token/private-storage read or output; no push/PR; no deletion; no provider/billing/config mutation; no remote-push implementation; no production-report commit presented as deployed source. Packet/Gate documents may be committed locally only after evidence is complete.

## Stop conditions

Stop for contract-external authority, unsafe/destructive operation, missing safe production path, unknown dirty source state, or the same concrete blocker after three focused attempts. A trigger in the rollback list is not a stop: it requires immediate bounded rollback and evidence.

## Production execution evidence — 2026-07-21 (partial; no release performed)

- Local preflight: branch `feature/ppt-clean-geometric`, HEAD `4252d18be553fe85f8120007eca3b1bce8313181`; required commits `7fef8f6`, `c5d04ef`, `3503fd5`, `0050852`, and `cf0f7c0` are all ancestors. The only worktree delta was this authorized untracked Packet.
- DNS preflight: `ai.taolong.com` resolved to `103.120.89.2`. SSH host `jinsha-prod` was reachable by non-interactive SSH.
- Production read-only preflight: `taolong` was `running`, `healthy`, restart count `0`, started `2026-07-20T06:55:01.592129995Z`; runtime image/tag was `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, image ID `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`, created `2026-07-17T09:25:24.73498974Z`. Compose labels identified project `taolong`, service `taolong`, and working directory `/www/wwwroot/ai.taolong.com/deploy` with its two existing compose files; their contents were not read.
- Auth/routing boundary via public HTTPS without cookies: `/api/auth/session=401`, `/api/projects=401`, `/api/health=200`. Nginx reported `location ^~ /api/` and `location ^~ /projects/`; an additional exact `/projects` rule was not yet captured before the build blocker. Serious-log keyword counts for the preceding 30 minutes were zero for `fatal`, `panic`, `uncaught`, `segmentation fault`, and `out of memory`.
- Focused local verification completed with exit code 0: contracts, daemon, and web typechecks; Word renderer/report-plan/routes; Dashboard renderer/routes; PPT route/workflow/artifact-store; and web PWA cache, notifications, capability registry, NewProjectPanel, mobile entry, Word definition, Dashboard pane, and FileViewer tests. The PPT route suite emitted known post-test backup-scheduler closed-database stderr while still exiting 0; it is not used as production evidence.
- Build blocker: an immutable candidate tag was selected as `vanjayak/taolong:word-route-b-4252d18-20260721T015015Z`, but the local Docker client could not connect to `//./pipe/dockerDesktopLinuxEngine` because the Docker Desktop Linux engine was unavailable. No candidate image, archive, registry transfer, remote image load, compose action, service recreation, production project, provider call, or rollback action occurred. This is a missing safe build path; release stops here pending explicit restoration/authorization of a safe Docker build path.

## Production execution evidence — resumed after authorized Docker Desktop start

- Docker Desktop Linux engine was started locally and identified as Linux `29.6.1`. The selected immutable candidate is `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`; it passed a local Node runtime smoke (`v24.18.0`). Its archive SHA-256 is `6616d5c1a6b796b4b546016eb05948aaadd8833dd76775313a028112e0b971c0`, matched on the server before `docker load`.
- Only the production `taolong` Compose image line was backed up and changed; classic Compose recreated only `taolong`. The active candidate container is `running`, `healthy`, restart count `0`, with `/projects=200`, `/api/auth/session=401`, `/api/projects=401`, and `/api/health=200`. The prior image line remains available for service-only rollback.
- Candidate-window read-only Nginx evidence retains exact `location = /projects` and priority `^~ /projects/`, `^~ /api/`. A full 20-minute serious-log keyword scan (`fatal`, `panic`, `uncaught`, `segmentation fault`, `out of memory`) found 0 matches.
- Browser automation repeatedly timed out while reloading/inspecting the already-logged-in production session. No acceptance project, provider call, download, notification permission change, or browser-state extraction was performed. Therefore the required browser/PWA/Word/legacy acceptance remains open and this Packet cannot support PASS.

## Production execution continuation — 2026-07-21 (rolled back; candidate not activated)

- Docker Desktop Linux engine was subsequently available as Docker `29.6.1`. The frozen HEAD and allowed-only Packet status were rechecked; production was still healthy on the recorded pre-release image. Nginx location directives were read without configuration values and confirmed `location = /projects`, `location ^~ /projects/`, and `location ^~ /api/`.
- Docker 29 rejected the first `git archive | docker build -f deploy/Dockerfile -` invocation as an ambiguous Dockerfile source, before an image was created. The final build therefore used the rechecked frozen worktree. Its Dockerfile copies the unchanged tracked package/app/runtime inputs and does not copy this Packet or `.tmp` evidence into the runtime image.
- Final immutable candidate: `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`; local BuildKit image ID `sha256:b080d68cfdcfb9f3b60f63ebb7acdafbe10d5ad89abd09d6f83d2d4c6ea665c0`, created `2026-07-21T01:59:29.243863412Z`. `docker run --rm --entrypoint node <candidate> --version` returned `v24.18.0`.
- Offline transfer evidence: local archive `.tmp/word-mvp-b-evidence/vanjayak_taolong_word-route-b-4252d18-20260721T015710Z.tar`, size `466617856` bytes, SHA-256 `6616d5c1a6b796b4b546016eb05948aaadd8833dd76775313a028112e0b971c0`; `scp` to the host, remote `sha256sum` identical, then `docker load` completed. Loaded image config ID was `sha256:f2309bfceeb866ac7650855d46287e92072e6c97b64c9e04556b9b927f5a34d2` with the final candidate tag.
- Controlled compose attempt: only `taolong` was recreated with classic `docker-compose up -d --no-deps --force-recreate taolong` and `OPEN_DESIGN_IMAGE` set to the candidate. Post-recreate identity remained the pre-release tag `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, so the candidate was not activated. This triggered the frozen identity failure condition; no further candidate acceptance was attempted.
- Immediate bounded rollback: only `taolong` was recreated again with the recorded pre-release image. Final state: image `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, `running`, `healthy`, restart `0`; `/projects=200`, `/api/auth/session=401`, `/api/projects=401`, `/api/health=200`; serious-log counts for `fatal`, `panic`, and `uncaught` over the post-action ten-minute window were all `0`. `/login` returned `404`, but that path was not established as a pre-release baseline and the original image had already been restored.
- Release remains blocked: the existing compose configuration did not consume the attempted documented image override. It was not read because its environment may be secret-bearing, and no alternate variable or config mutation was guessed. No browser/Word acceptance, provider call, database change, Nginx change, registry write, or non-`taolong` service action occurred.

## Authorized narrow compose image correction — 2026-07-21 (candidate active)

- Under the subsequent narrow authorization, only the `taolong` service block's `image:` line was read from each existing compose file; no `environment` or `.env` content was read or output. The base compose line was the original pre-release image and the override had no `image:` line.
- The original line was preserved in remote mode-600 backup `/tmp/taolong-image-line-backup-20260721T015710Z.txt`. Only the anchored base-compose `taolong` `image:` value was replaced with `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`; the displayed post-edit line confirmed that exact value. Rollback class: restore the backed-up original image line, then run `cd /www/wwwroot/ai.taolong.com/deploy && docker-compose up -d --no-deps --force-recreate taolong` and repeat health checks.
- Classic service-only release then completed: `docker-compose up -d --no-deps --force-recreate taolong`. Runtime identity is candidate tag `vanjayak/taolong:word-route-b-4252d18-20260721T015710Z`, image ID `sha256:f2309bfceeb866ac7650855d46287e92072e6c97b64c9e04556b9b927f5a34d2`, container ID `32b91c29563ecfbf54a43f20b18c285934dad8e7bfca51d93d334863283f69fd`, started `2026-07-21T02:07:51.957339071Z`, `running`, `healthy`, restart `0`.
- Post-release anonymous boundary checks: `/projects=200`, `/api/auth/session=401`, `/api/projects=401`, `/api/health=200`. Candidate-window serious-log keyword counts for `fatal`, `panic`, and `uncaught` were all `0`. No rollback condition was observed in this service-level evidence.
- Browser/PWA/notification and authenticated Word/Office/legacy acceptance remain intentionally unperformed here and belong to the root acceptance owner. No source code, database, provider/billing configuration, Nginx, registry, or non-`taolong` service was modified.
