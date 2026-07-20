# Gate Report: Word MVP Production Deployment

Task: `WORD-MVP-PRODUCTION-DEPLOYMENT`
Decision: **NO-GO — rolled back.** P1 core-route regression was observed after the Word image switch. No Word production acceptance project was created.

## Baseline and scope

- Source identity: `feature/ppt-clean-geometric` at `2397f425072c4c375c4e25ea69733dde9f364b80`; Word functional commit `2ac1ea19529a7f704ae0d12394e459d57c97433b` is an ancestor. The Word development Gate is PASS.
- Before switch, the live application was `vanjayak/taolong:dashboard-2f71fc3-20260717-090000`, image `sha256:db5bdd76385a92f77adcef874e4126ee606bb8f3026a716604297dbe6c9c6e37`, `running/healthy/0`.
- Only the existing `taolong` service image was changed and then restored. No Nginx, schema, SQL, provider, billing, account, project, deletion, push, or source-function edit occurred. The only local deltas are this Packet and this report.

## Acceptance evidence

- Locked pnpm 10.33.2 Word checks passed: daemon 2 files/5 tests; web 4 files/19 tests; contracts build, daemon/web typecheck, daemon build, and Windows-compatible web build all passed. DOCX validation returned `ok` for the development evidence file.
- Focused Dashboard, FileViewer, media-image, and PPT route regression checks passed. An additional legacy `projects-routes.test.ts` group returned 401 where its old harness expected authenticated statuses; it was not changed or used as a green signal.
- The normal worktree context contained 227,810,308 bytes under `.tmp`; a Git-archive staging context from exact HEAD was used instead. It excluded untracked runtime/evidence data. No secret-like tracked filename was found. Docker packaging initially revealed missing generated workspace outputs; generated outputs were built only in that isolated context with the locked dependency graph.
- Final candidate: `vanjayak/taolong:word-2397f42-20260720-145100`; local image index `sha256:05b6a1fd9e12d7b0e276837c01680c10fca2fc0eda75f7fc471f1c8fa767d0e4`; loaded AMD64 image config ID `sha256:ddffcc7bd8b608f5fec712801f9d521a13d0d040cb3d5105bcbce5ea38eb7ee9`; 442,104,832-byte archive SHA-256 `9ed04fadad2b955ae02bf6122543ceaa54c61be84fd508e2215bdb0dd76c3228` matched locally and remotely.
- Candidate isolated smoke: `running/0`, `/api/health` 200, unauthenticated `/api/projects` 401. Direct application `/projects` canonicalized with 301; production Nginx had previously made the public route zero-redirect.
- Remote `docker load` and service-only classic Compose recreate completed. The actual candidate container proved `running`, image `sha256:ddff…7ee9`, restart count 0, and `/api/health` 200. But public `/projects` returned 301 to `/projects/`, a new P1 regression against the required 200/zero-redirect behavior.
- Immediate authorized rollback restored the exact preflight Dashboard tag/image. Final runtime is `running/healthy/0`; public `/api/health` 200, `/projects` 200 with no redirect, unauthenticated `/api/projects` 401. Nginx still contains `^~ /api/`, exact `/projects`, and `^~ /projects/`.

## Checks run

| Check | Exit/result |
| --- | --- |
| Exact branch/HEAD/Word Gate preflight | PASS |
| Word daemon 5 and web 19 tests | PASS |
| contracts/daemon/web typecheck; daemon/web build; DOCX validator; diff check | PASS |
| Docker Desktop bounded start | PASS (Engine 29.6.1) |
| Candidate build and isolated health/auth smoke | PASS after isolated packaging-output repair |
| Offline transfer, remote SHA-256/size, image load/ID | PASS |
| Candidate production core routes | **FAIL: `/projects` 301** |
| Service-only rollback and post-rollback core routes | PASS |

## Checks skipped and compensation

- Authenticated desktop/mobile Word creation, HTML preview, DOCX download/native Word read, refresh, and read-only legacy UI acceptance were skipped: they require the target runtime to remain active, and proceeding after the P1 would violate the rollback condition and risk creating the single permitted acceptance project.
- Registry push was skipped: the established credential-free archive path succeeded, with remote checksum and load identity evidence.
- No production failure-path injection, provider call, charge, or price configuration was attempted. Word remains deterministic/local/zero-cost; future price is a product configuration decision outside this release.

## Focused repair and rollback

1. A pure Git archive initially lacked generated contracts output required by the existing Docker packaging flow. In the isolated build context only, locked dependencies generated the workspace dist outputs; the candidate then built and smoked successfully.
2. The first service recreate attempt did not recreate a container because a BOM-corrupted stdin shell command reported no service. The live old container remained unchanged. A direct, verified existing-compose command recreated only `taolong`.
3. Public `/projects` regressed to 301 on the candidate. This is a stated rollback condition, not an eligible in-place repair. The service was immediately recreated using the recorded old Dashboard tag.

## Safety boundaries and residual risk

- No credentials, `.env`, cookies, tokens, headers, passwords, private keys, or response bodies were read or recorded. No Nginx content was modified.
- Candidate image/archive and temporary diagnostic containers are retained; no images, containers, volumes, projects, or archives were deleted.
- Root cause of the candidate `/projects` redirect is not diagnosed or repaired. A future release needs a scoped, separately authorized fix and fresh S4 validation. The production Word feature is **not deployed**.

## Independent read-only review

Luna independently concluded **NO-GO**. It confirmed the branch/HEAD and that `2ac1ea1` is an ancestor; the only local deltas are this Packet and report. Its public read-only recheck found the rollback state healthy: `/api/health` 200 JSON, `/projects` 200 with no `Location`, and unauthenticated `/api/projects` 401. It found no P0/P1 evidence contradiction, secret exposure, or unsupported acceptance claim. The candidate's `/projects` 301 remains the P1 release blocker; this Gate cannot be raised to CONDITIONAL GO or GO without a separately scoped repair and new validation.
