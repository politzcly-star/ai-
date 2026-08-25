# Source Handoff 2026-08-25 Gate Report

Task ID: `SOURCE-HANDOFF-20260825`

Writer decision: **GO for source handoff; independent read-only verification remains required by the frozen Packet.**

## Authority and baseline

- Taolong source authority: `D:\taolong-ai-worktrees\ppt-clean-geometric`.
- Taolong frozen baseline: `feature/ppt-clean-geometric` at `0c9ad1a7435d14fda9bd4a804928b9edf2253479`, with 33 tracked Route B changes and two untracked Route B evidence files. The frozen handoff Packet was the only additional file.
- Jinsha source authority: `D:\jinsha\git-migration\20260818-dual-private-baseline\jinsha-token-source-r1`.
- Jinsha task base: latest `origin/main` at `5383d499544cf967adede16d3a94dbc7859aa984`.
- Legacy `D:\jinsha\jinshaxinxi` was read only and used only to understand the approved three-file behavior.
- `D:\ai淘龙`, production `/www`, running containers, releases, service configuration, databases, and runtime data were not used as development sources.

## Taolong integration handoff

Branch: `handoff/taolong-20260825`

Commits before this Gate Report:

- `7075a3c96333ded211eed2e7e5bfcbf42f00ffce` - Route B dual-model product and test changes, 33 files.
- `34f4f63c301e317e54ab8691ed2e02d23db7977f` - Route B Packet/Gate evidence and source-handoff Packet.

The pre-Gate source checkpoint was identical locally, remotely, and in the server workspace:

- Commit: `34f4f63c301e317e54ab8691ed2e02d23db7977f`
- Tree: `858db694f13b65b68c0cc1e655a346ea80f830ce`
- Tracked files: 2526
- Server workspace: `/srv/taolong/workspace`

The final handoff commit is the commit containing this report. Its exact SHA,
tree, and tracked-file count are verified after commit against local, remote,
and server branch refs and reported in the final delivery evidence. The SHA is
not embedded here because a commit cannot include its own cryptographic ID.

### Taolong checks

- Daemon focused Vitest: 4 files, 108 tests passed.
- Web focused Vitest: 7 files, 33 tests passed.
- `corepack pnpm --filter @taolong/web typecheck`: PASS.
- `corepack pnpm --filter @taolong/daemon typecheck`: PASS.
- `corepack pnpm typecheck`: PASS across the workspace.
- `corepack pnpm guard`: PASS.
- `node scripts/verify-media-models.mjs`: PASS.
- `git diff --check`: PASS after removal of inherited Markdown line-end spaces.
- A first package-script test invocation forwarded `--` to Vitest and expanded beyond the requested files; it was not used as focused evidence. The direct `pnpm exec vitest run` commands above were rerun and are the acceptance evidence.
- Existing daemon backup-scheduler cleanup warnings occurred after test databases closed; focused tests exited successfully and no repair was needed.

## Archived Taolong work

These branches were pushed only to prevent loss and were not merged into the integration handoff:

- `archive/handoff-owner-auth-20260825` at `8b5ac555242cffcf6ab22082181757877c806a97` - nine email-verification/auth files.
- `archive/handoff-dashboard-prototype-20260825` at `d126600945b68a69e75208666f75eeae520719bd` - eleven prototype source, test, document, script, fixture, and ignore files.
- `archive/handoff-document-prototype-20260825` at `2ea26c18270a83bb27e50cdf564481fa6f8d4ded` - three document prototype files.
- `feature/ai-refactor-phase0` at `55925afb174948229bceba5c9e202c88e3bbd393` - pre-existing committed branch pushed unchanged because no remote branch existed.

Archive branches preserve inherited work only. They were checked for prohibited file paths and common credential patterns. No archive validation suites were run because the Packet authorizes preservation, not integration or release readiness.

## Jinsha canonical migration

Branch: `codex/20260825-taolong-seedance-handoff`

- Commit: `cffd7b4bae23c040422e916c276321eeecb60172`
- Tree: `1dd7a5d6ba8d9fdfae1d97e6170b01b4c3f61876`
- Tracked files: 1397
- Local/remote/server refs: identical.
- Server workspace: `/srv/jinsha/workspace-20260825`.
- Existing `/srv/jinsha/workspace` was preserved because it existed and was not a Git worktree.

Only these files changed from canonical `origin/main`:

- `relay/channel/task/doubao/constants.go`
- `relay/channel/task/doubao/adaptor.go`
- `relay/channel/task/doubao/adaptor_test.go`

Implemented behavior:

- Public alias `doubao-seedance-2.0` maps to the private upstream model identifier.
- Requests are frozen to text-only, 720P, 15 seconds; unsupported inputs and raw upstream model requests fail closed.
- Completed Seedance jobs require positive authoritative provider usage.
- Settlement uses authoritative `total_tokens` within the existing task billing hook.
- Public results use the authenticated gateway proxy URL and stable safe errors without exposing signed provider URLs or raw upstream responses.
- Legacy known Doubao model completion behavior remains accepted.
- Protected new-api and QuantumNous metadata was not modified.

### Jinsha checks

- `go test -count=1 ./relay/channel/task/doubao ./relay/common ./common ./setting/ratio_setting`: PASS.
- `go test -count=1 ./relay/channel/task/...`: PASS.
- `git diff --check`: PASS.
- Three-file scope check: PASS.
- Common credential-pattern scan of the three changed files: no findings.
- No merge or promotion to `main` was performed.

## Transfer and server workspaces

Private-remote authentication was not required on the server. Branches were transferred as Git bundles rather than raw directories:

- Taolong initial bundle SHA256: `df694438c784f752d0baa11f50535b16848d024817a881863b4348b692b5e331`.
- Jinsha bundle SHA256: `c16d83040e5355038fbe5baf2f7bd131d365d757450f7a397f0b861d6d9a6ea0`.
- Server SHA256 values matched the local values before import.
- Bundle heads matched the intended branches before clone.
- Server Git `origin` URLs were reset to the corresponding private repositories after import.
- Both server workspaces were clean after checkout.

The Taolong bundle is regenerated and re-imported once after this Gate Report is
committed so the final local, remote, and server branch refs converge.

## Exclusions

The following were deliberately not committed or uploaded:

- Secrets, `.env` files, credentials, private keys, cookies, browser profiles, local account files, and runtime configuration.
- Databases, dumps, caches, logs, backups, user data, `node_modules`, package archives, and generated build output.
- Dashboard `.artifacts` screenshots and generated static smoke output.
- The dirty legacy Jinsha worktree outside the approved three-file behavior.
- The management/evidence directory `D:\ai淘龙` as source.
- Production source directories, runtime containers, Nginx, systemd, releases, and database state.

## Production non-change evidence

Before and after creation of the non-production workspaces:

- Taolong remained on `vanjayak/taolong:template-media-0696044-20260722T121901Z`, image ID `sha256:cfeba56b4c5e934171101210b57e28066244a1d1c4f7953229fb8372c685eb6d`, running, healthy, restart count 0.
- `jinshaxinxi-newapi.service` remained active/running with the same process start time and `/www/wwwroot/jinshaxinxi/new-api-bin --port 3888 --log-dir /www/wwwlogs/go` execution path.
- Jinsha Nginx static root remained
  `/srv/jinsha/releases/20260824-jinsha-production-regression-followup-40c9cd7/dist`.
  The vhost configuration mtime was `2026-08-24 17:00:28 +0800`, before the
  handoff workspaces were created on `2026-08-25 15:30 +0800`. The backend
  systemd execution path remains under `/www`; it is not the Nginx static root.
- No deployment, image/release switch, restart, reload, migration, paid request, or database write was performed.

## Rollback

- Remote: delete only the newly created handoff/archive branch refs after verifying their exact names and SHAs; never rewrite shared history.
- Server: remove only `/srv/taolong/workspace` and `/srv/jinsha/workspace-20260825` after verifying their absolute paths and confirming they remain non-production source workspaces.
- Local: preserve all worktrees and commits; do not reset or clean inherited state.

## Residual risk

- Route B code and Jinsha adapter changes are source handoff candidates, not production-deployed or paid-provider acceptance evidence.
- Archive branches have not been reconciled with the integration branch and may conflict or duplicate newer implementations.
- A successor developer needs private-repository authentication before the server workspaces can fetch or push directly from Cursor SSH.
- The independent verifier must still compare final local, remote, and server refs after this report commit.

## Root evidence correction

The first independent read-only review returned GO but repeated the incorrect
`/www/.../web/dist` static-root value from this report. Root acceptance queried
the active vhost directly, corrected the value above, and required a fresh
independent three-way verification against the superseding documentation
commit. No product source, production configuration, release, or runtime state
was changed by this correction.
