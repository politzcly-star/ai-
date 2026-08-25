# Source Handoff 2026-08-25

Task ID: `SOURCE-HANDOFF-20260825`

Status: FROZEN

## Goal

Preserve all approved Taolong source changes that currently exist only in local
worktrees, reconcile the Taolong-required Seedance adapter into the canonical
Jinsha repository, push traceable branches, and create clean server-side source
workspaces for a successor developer using Cursor SSH.

## Source authority

- Taolong integration source:
  `D:\taolong-ai-worktrees\ppt-clean-geometric`
- Jinsha canonical source:
  `D:\jinsha\git-migration\20260818-dual-private-baseline\jinsha-token-source-r1`
- `D:\ai淘龙` is evidence/management storage, not a source repository.
- `D:\jinsha\jinshaxinxi` is legacy evidence only and must not become source
  authority.
- Production `/www` directories and running containers/releases are deployment
  targets, not development workspaces.

## Authorized changes

1. Create and push a Taolong handoff branch that includes the current Route B
   dual-video-model implementation, tests, Task Packet, and Gate evidence.
2. Preserve inherited owner-auth and early Dashboard/Document prototype changes
   on clearly named archive branches without merging them into the integration
   handoff branch.
3. Push any already-committed local Taolong branch needed to prevent loss, while
   avoiding duplicate or destructive history rewriting.
4. From latest Jinsha `origin/main`, create a dedicated task branch and port only
   the approved Seedance public alias, validation, safe response, usage, and test
   behavior from the legacy three-file adapter change.
5. Push all handoff/archive branches without force.
6. Create clean non-production server workspaces under `/srv/taolong/workspace`
   and `/srv/jinsha/workspace` (or timestamped equivalents when an existing path
   must be preserved), with exact commits recorded.
7. Add a non-secret handoff manifest and Gate Report recording branches, commits,
   checks, server paths, exclusions, and rollback/removal instructions.

## Acceptance

- Local, remote, and server workspace commit SHAs match for each handoff branch.
- Server handoff worktrees are clean and contain the tracked file count and tree
  hash recorded by the local repository.
- Taolong focused Route B tests, web/daemon typechecks, guard, media-model
  verification, and `git diff --check` pass.
- Jinsha focused Doubao task tests and `git diff --check` pass from the canonical
  repository.
- No secret-bearing, runtime, database, cache, browser-profile, generated build,
  package archive, or user-data file is included.
- Production image/release, Nginx, services, database, and runtime files remain
  unchanged.
- An independent read-only verifier checks local, remote, and server evidence
  after upload and returns GO or actionable findings.

## Explicit exclusions

- No deployment, image/release switch, restart, reload, migration, paid request,
  database write, production cleanup, or direct development in `/www`.
- Do not upload `D:\ai淘龙` wholesale.
- Do not commit the legacy Jinsha dirty worktree wholesale.
- Do not merge archive branches into the Taolong integration branch.
- Do not print, read, copy, or commit credentials, `.env` files, cookies, private
  keys, browser profiles, local account files, or runtime configuration.

## Rollback

- Remote rollback: delete only newly created handoff/archive branch refs after
  verifying their exact names and SHAs; never rewrite shared history.
- Server rollback: remove only the newly created clean source workspace after
  verifying its absolute path; production paths remain untouched.
- Local rollback: preserve existing worktrees and commits; do not clean or reset
  inherited state.

## Stop conditions

- A target path overlaps production runtime or `/www`.
- A push requires force or remote history rewrite.
- A file set contains secrets, runtime/user data, or unexplained generated files.
- The Seedance port requires unrelated Jinsha legacy changes.
- The same focused validation blocker repeats after three narrow repairs.
