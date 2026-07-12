# PPT MVP Staging Readiness

Release branch: `origin/release/design-mvp-ppt`

## Local evidence

- Contracts build: pass.
- Daemon production build: pass.
- Web production build: pass when `NEXT_DISABLE_TURBOPACK=1` is set in PowerShell before invoking Next. The package script uses POSIX inline environment syntax and therefore does not run directly from Windows `cmd`; the Docker/Linux build is unaffected.
- Docker image build: pass. `taolong-ppt:release-acbf530` built successfully on 2026-07-12 after excluding nested workspace `node_modules` from the build context. Image digest: `sha256:17180caad13ac5eec692d8a7924ebc984f09fe01dba5fee40b1eb0a482ac1c49`; revision label: `acbf5309c46aebc5ce608a87b675ab66ae98bc90`; image user: `taolong`.
- Runtime-image smoke: pass. `docker run --rm --entrypoint node taolong-ppt:release-acbf530 --version` returned `v24.18.0`; it did not start the application, write SQLite data, or contact a server.

## Required staging inputs

Before an operator deploys, record the staging hostname, SSH/console ownership, target directory, release image/tag or commit, service manager, public origin, reverse proxy, persistent data directory, and backup location. Do not place credentials in this document.

## Database boundary

Daemon startup executes additive SQLite initialization, including the new `agent_runs`, `agent_run_events`, and `user_pet_preferences` records. Before first staging start:

1. Stop the staging service through its approved manager.
2. Take and verify a filesystem-consistent copy of the entire persistent data directory, including SQLite database, WAL, SHM, artifacts, and media configuration.
3. Record the pre-release commit and database file checksum outside Git.
4. Start the release once, inspect migration/startup logs without exposing secrets, and run owner-scoped Design Run, revision, cancellation, and user-pet smoke paths.
5. If migration or smoke fails, restore the approved data backup and previous release; do not delete tables/data manually.

## Docker / reverse proxy

The image expects Node 24 Alpine, daemon port `7456`, standalone web on `3000`, persistent `/app/.od`, and `OD_BIND_HOST=0.0.0.0`. For nginx, `/api/` must set `proxy_buffering off`, `gzip off`, and long `proxy_read_timeout` / `proxy_send_timeout`; SSE must not be cached or transformed.

## Docker build-context protection

The Dockerfile installs Linux dependencies before it copies application source. The Windows worktree can contain nested `apps/**/node_modules` junctions; copying them after installation can overwrite the container dependency links. `.dockerignore` therefore excludes both root `node_modules` and `**/node_modules`. Keep this protection when changing Docker build inputs.

## Human decisions before staging GO

- Confirm 90-day agent run/event and 30-day structured-log retention.
- Keep Langfuse disabled unless separately approved.
- Confirm the backup/restore owner and maximum downtime.
- Confirm PowerPoint/WPS human acceptance owner and CI/browser screenshot runner.
