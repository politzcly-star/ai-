# PPT MVP Staging Readiness

Release branch: `origin/release/design-mvp-ppt`

## Local evidence

- Contracts build: pass.
- Daemon production build: pass.
- Web production build: pass when `NEXT_DISABLE_TURBOPACK=1` is set in PowerShell before invoking Next. The package script uses POSIX inline environment syntax and therefore does not run directly from Windows `cmd`; the Docker/Linux build is unaffected.
- Docker image build: not run locally because Docker CLI/Desktop and WSL2 are unavailable on this Windows host.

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

## Docker Desktop prerequisite on this workstation

Windows needs elevated enablement of WSL and VirtualMachinePlatform, followed by a reboot if requested. Then install Docker Desktop with WSL2 backend and verify `docker version` before attempting the local image build. This remains a local toolchain task; it does not authorize a server deployment.

## Human decisions before staging GO

- Confirm 90-day agent run/event and 30-day structured-log retention.
- Keep Langfuse disabled unless separately approved.
- Confirm the backup/restore owner and maximum downtime.
- Confirm PowerPoint/WPS human acceptance owner and CI/browser screenshot runner.
