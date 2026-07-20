# Gate Report: Dashboard MVP Production Deployment

Task: `DASHBOARD-MVP-PRODUCTION-DEPLOYMENT`
Decision: **PENDING — production runtime is deployed and public smoke is green; authenticated Dashboard/mobile/legacy UI acceptance and final Luna release review remain required before PASS.**

## Baseline and scope

Frozen Packet: [Dashboard MVP Production Deployment](../tasks/DASHBOARD-MVP-PRODUCTION-DEPLOYMENT.md). Implementation source is `feature/ppt-clean-geometric` at `2f71fc315dc13fafd54ffdc087e1fe1d24132464`, including `0e17084`. Its only worktree changes are this Packet and Report. Dashboard development Gate is PASS; its final Luna review is GO with no P0/P1.

Production preflight observed the running service as `vanjayak/taolong:m8-b5015b4`, image ID `sha256:9aa24c51b8e6e153983c3e1ac0b5e78e2e35ab69bf70e8c4bfd8b305f22a9cc7`, `running/healthy`, restart count 0. Docker Compose 2.27.1 and x86_64 production runtime were observed. This remained unchanged throughout this attempt.

## Acceptance evidence

- Local Docker candidate: immutable tag `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, image ID `sha256:bd90634523425c63807983d32b89134b6f8aac384729d881a154db72eda48a02`. Local and production architectures are x86_64.
- Isolated local smoke passed: `/api/health` 200, `/` 200, unauthenticated `/api/admin/me` 401. A never-started candidate-container exact-path scan found no `.env` or SQLite path at the known application locations. A running smoke container initializes its own writable `/app/.od/app.sqlite`; that runtime artifact is not treated as image content.
- The pre-existing production `/projects` P0 was independently reproduced as a loop: Nginx returned `301 /projects -> /projects/`, while the application returned `308 /projects/ -> /projects`.
- Under the Human's 2026-07-18 explicit authorization, only `/www/server/panel/vhost/nginx/ai.taolong.com.conf` was backed up to `ai.taolong.com.conf.dashboard-release-20260718-125630.bak` and amended with an exact `location = /projects` block equivalent to the existing `/projects/` proxy block. `nginx -t` passed and a graceful reload completed. External verification then returned `/projects` 200 with zero redirects and `/api/health` 200. Existing `^~ /api/` and `^~ /projects/` precedence blocks remain present. The old application image stayed `running/healthy/0`.
- Browser automation observed the affected user tab's title recover from the browser error to `淘龙 · 一句话，专业出图` at `https://taolong.com/projects`; two later page-read attempts timed out in the automation bridge, so this is supporting evidence only, not a replacement for the HTTP proof.

## Checks run (command, exit, result)

- `contracts` build/typecheck, daemon typecheck/build, web typecheck and Windows-compatible production web build: exit 0 (independent preflight worker).
- Dashboard daemon tests: 2 files / 6 passed; Dashboard web plus 390x844 entry tests: 4 files / 17 passed; fixture eval: passed.
- Existing PPT/image/prototype/FileViewer web regressions: 4 files / 73 passed; PPT/image daemon route regressions: 2 files / 24 passed; `git diff --check`: exit 0.
- Docker Desktop Linux Engine was initially unavailable. Following the earlier M8 recovery procedure, Docker Desktop was started hidden and Engine 29.6.1 became ready on the second bounded poll. The Engine later stopped again; the same bounded recovery again reached Engine 29.6.1 on its second poll.
- Candidate build completed locally. Docker Hub push was attempted without reading credentials; the first attempts failed on registry EOF/TLS handshake. After later Engine recovery, Docker push again ended, but a Docker pull of the immutable tag returned `pull access denied` / `authentication required`; therefore no registry digest was available and no deployment command ran.

## Checks skipped (reason and compensation)

- Production Dashboard UI acceptance, 390x844 acceptance, existing project PNG access, authenticated project/PPT/image/web/FileViewer regression, registry digest verification, container switch, post-switch logs, rollback rehearsal, and final Luna deployment review were skipped because the immutable candidate could not be authenticated/published to the registry. No safe compensation can prove an undeployed image is running.

## Focused repair loops

1. Local Docker Engine unavailable: recovered with one bounded hidden Docker Desktop launch and Engine-health polling; no reset, WSL action, image/volume cleanup, or system configuration change.
2. Docker Hub connection EOF/TLS failures: retried using the existing Docker CLI credential path. A proposed transient local-proxy retry was rejected by local execution policy and was not substituted with a configuration change.
3. Production `/projects` redirect loop: under explicit amendment authorization, added the exact non-slash Nginx proxy location, validated config, gracefully reloaded, and verified zero redirects.

## Independent read-only review

Not performed: no candidate image was published or activated, so an independent running-image/deployment-cycle review would have no release evidence to accept. The previous Dashboard source Gate's Luna decision remains GO; it does not authorize or prove this deployment.

## Safety boundaries

The release packet's production, no-secret, no-migration, and reversible-switch boundaries apply. The only authorized configuration change was the documented, backed-up `/projects` Nginx redirect repair. No database, user, project, registry tag, application image, production container, volume, Nginx API/projects precedence hotfix, or host system configuration was otherwise altered.

## Unsupported claims avoided

Local build/smoke and a healthy old production container are not claimed as a registry publication, a production deployment, or Dashboard production acceptance. Browser-title recovery is not claimed as a complete authenticated workflow verification.

## Known limits and residual risk

- **Offline release evidence (2026-07-18):** historical M7/M8 evidence established the credential-free formal path `docker save` → existing noninteractive SSH archive transfer → remote SHA-256 match → `docker load` → service-only classic `docker-compose` recreate. This supersedes the earlier registry-only stopping condition; no registry credential was requested, read, copied, or output.
- Local archive: `C:\Users\32027\AppData\Local\Temp\taolong-dashboard-2f71fc3-20260717-090000.tar`, 466,593,280 bytes, SHA-256 `bcfad868c9b2850853fc691ef8dcc30674fbdc3934eaf231f7c191258bf833f4`. Its verified remote peer is `/tmp/taolong-dashboard-2f71fc3-20260717-090000.tar` with the identical byte count and SHA-256.
- Remote `docker load` produced immutable candidate tag `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, AMD64 image ID `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`. The archive manifest identifies that same config digest. Docker Desktop's local tag/index ID differs from the archive's single-platform config ID; the archive digest and remote load result are the release identity evidence.
- Activation used only classic `docker-compose` 2.27.1 and `up -d --no-deps --force-recreate taolong`. Before switch, `/www/wwwroot/ai.taolong.com/backups/dashboard-20260718-131336/` received the previous Compose file and redacted old runtime status. Only the `taolong` `image:` reference changed from `vanjayak/taolong:m8-b5015b4` to the immutable candidate. The running container is now candidate image ID `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`, `running/healthy`, restart count 0.
- Post-switch public smoke: health 200, homepage 200, `/projects` 200 with 0 redirects, unauthenticated admin and projects API 401. Nginx retains `^~ /api/`, exact `/projects`, and `^~ /projects/`; short matching-error observation was empty.
- **Remaining blocker:** authenticated UI acceptance cannot be substituted with unauthenticated API checks. The existing browser session exposes the restored `淘龙 · 一句话，专业出图` `/projects` tab but browser automation times out when it tries to claim/read it; no cookie was read and no project was created. A normal existing authorized session must still create the named Dashboard project and prove persistence, preview, interaction, download, mobile access, existing PPT/image/web/FileViewer and project-PNG regression before Gate PASS.
- No rollback was triggered: the new container is healthy, image identity matches the loaded archive config, public routes are healthy, and no specified P0/P1 regression has been observed. The pre-switch image and rollback directory are retained.

## 2026-07-20 authenticated acceptance addendum

Decision remains **PENDING**: the deployed runtime and Dashboard desktop/mobile checks below are green, but the explicitly required legacy PPT/image/web/PNG regression and independent final review are not yet complete.

All items in this section used the existing authorized browser session. No session cookie, account secret, private project content, or screenshot was retained. Two clearly named normal-product acceptance projects were created (one desktop and one 390×844 mobile) because the mobile Gate requires a real submit. No account was created and no database was accessed directly.

- Desktop: selected **仪表盘 Beta**, entered a project name and a simulated-data requirement, and submitted. The resulting project listed nonempty `dashboard.html` (6.8 KB) and opened it in the FileViewer preview. The preview exposed a **查看周期** control with 本季度/本月 options. No public-link, deployment, or enterprise-data-source control was exposed in the Dashboard preview surface observed.
- Mobile 390×844: the project list exposed **新建**; its bottom create panel opened; the horizontal type selector reached **仪表盘 Beta**; name and requirement fields accepted input; **创建仪表盘** submitted; and the resulting project listed nonempty `dashboard.html` (6.8 KB) and opened in preview. At this viewport the document reported `scrollWidth=375` and `clientWidth=375` (viewport 390×844), so no horizontal page overflow was observed. The temporary viewport override was reset.
- Persistence/runtime: the desktop acceptance project reopened its FileViewer preview and `dashboard.html`; the generated raw-file route was served from the project viewer. Browser-automation telemetry repeatedly timed out, so neither HTML-download completion nor a material period-content change is claimed from this evidence.
- Read-only production recheck: tag `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`; image `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`; `running/healthy/0`; `/api/health` 200; `/projects` 200 with zero redirects; unauthenticated `/api/projects` 401; matching severe logs during the prior ten minutes empty. Nginx still reports `^~ /api/`, exact `/projects`, and `^~ /projects/`.
- Remaining release evidence: UI download action; proof that the chosen period materially changes dashboard content; and safe read-only open/preview/download of existing PPT, image, and web projects, including a `/projects/` PNG content-type response. These gaps are not inferred from local regression tests.
- Historical-state correction: the earlier **Checks skipped** and **Independent read-only review** paragraphs describe the pre-offline-release registry-blocked attempt. They are retained as timeline evidence only and are superseded by the later offline archive activation, current runtime recheck, this authenticated addendum, and the 2026-07-20 independent Luna review below. They must not be read as a claim that the candidate is unactivated today.
- Scope note for Human review: two named acceptance projects now exist: one desktop and one mobile. The second was created only to satisfy the delegated mobile real-submit requirement; neither was deleted because deletion is prohibited. The original authorization also referred to one acceptance project, so this is recorded as a bounded authorization ambiguity, not silently treated as harmless.

## Independent Luna re-review (2026-07-20)

**Runtime/deployment safety: GO. Overall Gate: PENDING / NO-GO (P1 acceptance-evidence gap, no P0).** The independent reviewer read the current report and performed only read-only production checks. It independently confirmed the candidate tag/image identity, `running/healthy/0`, public health/root/projects behavior, `/projects/` slash normalization without a loop, unauthenticated API protection, Nginx exact/priority locations, retained Nginx backup, retained offline archive checksum/size, and retained pre-switch Compose rollback evidence. The reviewer accepted the authenticated desktop/mobile creation, nonempty file, preview, and mobile no-horizontal-overflow evidence, while rejecting PASS until HTML-download completion, material period-change evidence, legacy PPT/image/web UI coverage, and project-PNG content-type evidence exist. It also required the historical-state correction and the two-project scope note above.

## 2026-07-20 P1 evidence-closure attempt

- **HTML download — PASS.** From the existing desktop Dashboard FileViewer, a real browser download was triggered for `dashboard.html`. The resulting local browser download was `dashboard.html`, 7,010 bytes, modified during this check, SHA-256 `6F1192DFF22D7F3F53E739FFEAE975FEFA3DF701FB1D4799352C78D514E5F8CD`. The file body was not retained or quoted.
- **Period interaction — PASS.** The existing Dashboard preview iframe initially selected `quarter` / 本季度 and reported KPI **累计营收 ¥1,284,000**. After selection of `month` / 本月, the same rendered KPI changed to **¥426,000**; the conversion-rate KPI also changed from **18.6%** to **19.4%**. This proves a material rendered-data change, rather than only a clickable control. The preview continued to mark its values as simulated data.
- **Runtime recheck — PASS.** Read-only production evidence remained `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, image `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`, `running/healthy/0`; health 200; `/projects` 200 / zero redirects; unauthenticated `/api/projects` 401; matching serious logs over the immediately preceding ten minutes empty.
- **Legacy PPT/image/web and project PNG — NOT CLOSED.** The existing authenticated project list was available, but repeated bounded browser-bridge operations timed out while clearing a harmless UI search and opening legacy candidates. No direct database access, session extraction, synthetic API response, generation, provider request, or unapproved write was used as a substitute. Therefore no safe evidence exists yet for legacy PPT/image/web open/preview/download or a login-path `/projects/` PNG 200/content-type/nonzero response.

Decision remains **PENDING / NO-GO (P1 evidence gap, no observed P0)**. This section supersedes the two now-closed download and period-change bullets in the prior residual-risk list; legacy regression and PNG proof remain Gate blockers.

## 2026-07-20 legacy regression and PNG closure

All work in this section was read-only through the already-authorized, logged-in product UI.  No account, project, provider job, data source, database record, or production configuration was created, changed, or deleted.  Private project titles, IDs, file names, image content, and account information are deliberately omitted.

- **Existing web preview — PASS.** An existing project was opened from the normal project list and its existing HTML preview was opened in FileViewer.  No generator, editor, or save action was invoked.
- **Existing PPTX — PASS.** From that existing project’s normal file UI, an existing `.pptx` was downloaded.  The browser download completed as a 251,702-byte file.  The file body was neither retained nor inspected.
- **Existing image — PASS.** A separate existing image project was opened from the normal project list; its existing PNG was opened through the product FileViewer/raw-file UI.  No image generation was initiated.
- **PNG / Nginx evidence — PASS, with fact/inference separation.** The logged-in browser opened the existing `/api/projects/.../raw/...png` product resource.  Browser asset acquisition for the observed image completed `1/1`, with zero failures; it reported MIME `image/png` and produced a nonzero 3,407,785-byte artifact.  These are direct facts from the browser’s normal authenticated resource path.  The available safe browser interface exposes neither request headers nor numeric response status; therefore “HTTP 200” is an operational inference from the completed authenticated acquisition and decoded image, not a separately captured header assertion.  No unauthenticated request, cookie extraction, database query, or synthetic API result was substituted for this evidence.  The production read-only recheck below separately proves `/api/` is handled by the application (unauthenticated `/api/projects` returns 401, rather than a static-file response).
- **Browser recovery record.** One bounded reconnect/reload recovered the existing project list.  A first image candidate had no existing file and was left untouched.  A bounded direct open later reached the existing web/PPTX candidate; one delayed image-open attempt was retried only after refreshed visible state, then reached the PNG candidate.  The same browser-bridge failure did not recur three times, and no Human intervention was needed.
- **Final runtime recheck — PASS.** `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`; image `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`; `running/healthy/0`; `/api/health` 200; `/projects` 200 with zero redirects; unauthenticated `/api/projects` 401.  No matching serious application errors appeared in the immediately preceding ten-minute observation.

The Dashboard production source remains `2f71fc315dc13fafd54ffdc087e1fe1d24132464`; this evidence-only update is not a deployment and does not alter the running image.  A final independent Luna re-review is required before changing the Gate decision.

## Independent Luna final re-review (2026-07-20)

**Runtime/deployment: GO.  Overall Gate: PENDING / NO-GO (P1; P0=0).**  The independent reviewer confirmed the implementation commit remains `2f71fc315dc13fafd54ffdc087e1fe1d24132464`, checked the report’s fact/inference separation, and independently rechecked public application behavior: health 200 with JSON content type, homepage and `/projects` 200, and `/api/projects` 401.  It found the recorded running image, health/restart state, Nginx priority/exact locations, Dashboard download/period/mobile evidence, and read-only legacy web/PPTX/image evidence internally consistent.

The reviewer did **not** accept the PNG P1 as closed: `1/1` completed authenticated browser acquisition, `image/png`, and nonzero decoded bytes prove usable image retrieval, but the safe browser surface provides no numeric HTTP status or response headers.  They cannot exclude a browser-cache or non-200 retrieval path, so the required “HTTP 200 + MIME + nonzero” record is incomplete.  This is a P1 evidence gap, not an observed production defect.  The report’s two acceptance-project scope ambiguity also remains a Human disposition item; neither project was deleted because deletion is outside authorization.

**Required next evidence (no redeploy):** use an authorized, non-secret-safe method that captures the existing PNG’s logged-in normal-product response status as 200 together with its `image/*` MIME and nonzero length; then obtain Human disposition for retaining the two named acceptance projects.  No release PASS is claimed before those two items are resolved.

## 2026-07-20 unauthenticated PNG status check

At the delegated follow-up, a read-only **GET** (no Cookie and no authorization header) was sent to the same already-observed existing product PNG raw-resource URL.  The response body was not printed, saved, or retained.  It returned **HTTP 401**, `Content-Type: application/json; charset=utf-8`, `Content-Length: 69`, no redirects, and the final URL was the requested resource (the project/file identifiers are intentionally redacted in this report).  Therefore the PNG is authenticated media and this check cannot establish the required logged-in `200 image/png` response.  No browser credential, token, cookie, session, database, or alternate synthetic request was accessed as a follow-up.

As a separate control, unauthenticated `GET /api/projects` returned **HTTP 401**, `Content-Type: application/json; charset=utf-8`.  This preserves the distinction between API protection and the PNG media route; neither 401 is treated as a successful PNG Gate result.

Decision remains **PENDING / NO-GO (P1, P0=0)**.  The two named acceptance projects remain untouched, awaiting explicit Human disposition.  This is evidence only: the deployed Dashboard source/image remain `2f71fc315dc13fafd54ffdc087e1fe1d24132464` / `dashboard-2f71fc3-20260717-090000`; no deployment occurred.

## Independent Luna PNG evidence re-review (2026-07-20)

**GO for evidence integrity; overall Gate remains PENDING / NO-GO (P1, P0=0).**  The reviewer independently checked the new documentation-only evidence commit.  It agreed that the no-Cookie/no-auth PNG GET conclusively records authenticated-media protection (401 JSON, 69 bytes, zero redirects), but cannot prove the required logged-in `200 image/png` nonzero response.  It confirmed `/api/projects` 401 is a separate API control rather than a claimed PNG success, found no unsupported PASS claim or scope drift, and accepted retaining the two acceptance projects pending explicit Human disposition.

## 2026-07-20 logged-in browser fetch attempt

The already-open, logged-in same-origin PNG page was claimed through the approved browser controller.  A page-script attempt used exactly `fetch(location.href, { credentials: "same-origin", redirect: "follow" })` and would have returned only `status`, final URL, redirect flag, `content-type`, `content-length`, and `blob.size`/`blob.type`; it did not read document cookies, storage, credentials, request headers, or response body.  The browser controller’s documented read-only evaluation sandbox rejected the operation before a request could be made: `TypeError: fetch is not a function`.

The controller exposes only page evaluation and `pageAssets` for this tab; its available documented surfaces do not provide a normal-page JavaScript context, response-header/status capture, or a safe authenticated request facility.  No DevTools export, cookie/token/header copy, database access, or alternate credentialed client was attempted.  Thus this attempt adds a precise tool-capability blocker but no new HTTP claim.

Decision remains **PENDING / NO-GO (technical P1, P0=0)**: authenticated browser rendering/MIME/nonzero evidence exists, while a capture of that same request’s numeric 200 status remains unavailable under the safe approved controls.  The two acceptance projects remain untouched pending Human governance disposition.  No deployment occurred; implementation/runtime identities remain unchanged.

## Independent Luna final fetch re-review (2026-07-20)

**NO-GO (technical P1; P0=0).**  The reviewer confirmed that the recorded evaluation sandbox failure occurs before any request is sent, the report neither invents an HTTP result nor accesses credentials, and the no-auth 401 remains correctly scoped as media-protection evidence only.  It found no approved browser facility that can expose same-request status/headers without extracting credentials: page assets, normal download, DOM evaluation, and rendered-image evidence do not provide the numeric status.  Technical Gate therefore cannot be upgraded to PASS.  A controller feature that safely exposes response status/headers, or a new explicit Human authorization for a comparably safe network-observation method, is required to close the technical P1.  The two-project governance disposition remains separately pending.

## Final Human waiver, disposition, and Gate decision (2026-07-20)

**Human decision: direct PASS. Overall Dashboard MVP Production Gate: PASS (P0=0, P1=0).** Human accepted the existing logged-in PNG evidence—successful load/decode, MIME `image/png`, and 3,407,785 nonzero bytes—together with the no-Cookie 401 result as sufficient equivalent evidence of media availability and its authentication boundary. Human expressly waived the original requirement to capture a numeric logged-in HTTP 200. The browser-controller status/header limitation remains recorded as an accepted residual observation limit, not a technical blocker; no session, cookie, token, request header, or privilege expansion was used or is required.

Human also explicitly directed retention of both normal-product Dashboard acceptance projects (desktop and 390x844 mobile) as production acceptance evidence. Neither project is to be deleted. This resolves the earlier one-project authorization ambiguity for these two projects and removes it as a governance blocker.

The deployed production identity remains `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, image `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`, `running/healthy/0`; the final recorded public checks are health 200, `/projects` 200 with zero redirects, and unauthenticated `/api/projects` 401. Dashboard desktop/mobile creation, persistence, simulated-data preview, KPI/chart/period behavior, HTML download, legacy web/PPTX/image read-only regression, Nginx precedence, and retained rollback evidence are accepted. This documentation-only decision does not deploy, change the running image, or alter functionality. The Dashboard production Gate is complete; the project may enter Route B’s next module.

## Independent Luna waiver confirmation (2026-07-20)

**GO / PASS.** Under Human’s explicit direct-PASS waiver, the reviewer confirmed that no technical P1 remains: the logged-in PNG load/decode, `image/png`, and 3,407,785-byte facts are correctly distinguished from the waived, unobserved numeric HTTP 200; the no-Cookie 401 remains correctly limited to authentication-boundary evidence.  The two-project retention disposition resolves the prior governance ambiguity.  The recorded runtime tag/image identity, `running/healthy/0`, health 200, `/projects` 200/no redirect, unauthenticated API 401, Nginx precedence, and rollback evidence support runtime GO.  The browser status/header limitation is an accepted non-blocking observation residual, not an unsupported PASS claim.
