# Project Profile

## Identity

- Project name: `taolong`
- Project path: `D:\taolong-ai-src`
- Workflow harness: latest autonomous Goal Harness; Terra Medium root, Terra High worker, and Luna Medium verifier.
- Human loop: state the requirement, approve one frozen route/acceptance/authorization contract with `GO`, then review final evidence.
- Goal mode: routine implementation, tests, focused repairs, and required Luna review continue without phase-by-phase model switching.
- Profile created for local Codex work; keep secrets, raw production logs, credentials, and private data out of this file.

## Runtime And Package Manager

- Runtime target: Node `~24`
- Package manager: `pnpm@10.33.2`
- Workspace packages: `apps/*`, `packages/*`, `tools/*`, `e2e`
- Language/framework baseline: TypeScript-first monorepo; Next.js 16 App Router + React 18 in `apps/web`; local daemon in `apps/daemon`; Electron desktop in `apps/desktop`

## Main Commands

- Install/update workspace links when package manifests, workspace layout, command entrypoints, bin/link content, or workspace packages change: `pnpm install`
- Local lifecycle entrypoint: `pnpm tools-dev`
- Run web locally through tools-dev: `pnpm tools-dev run web --daemon-port <port> --web-port <port>`
- Local status: `pnpm tools-dev status --json`
- Guard check: `pnpm guard`
- Typecheck: `pnpm typecheck`
- Package-scoped examples:
  - `pnpm --filter @taolong/web typecheck`
  - `pnpm --filter @taolong/web test`
  - `pnpm --filter @taolong/web build`
  - `pnpm --filter @taolong/daemon test`
  - `pnpm --filter @taolong/daemon build`
  - `pnpm --filter @taolong/desktop build`
  - `pnpm --filter @taolong/tools-dev build`
  - `pnpm --filter @taolong/tools-pack build`

## Ports And Lifecycle

- Local lifecycle owner: `tools-dev`
- Default project facts for this workflow update: daemon `7456`, web `3000`
- `tools-dev` exports `OD_PORT` for the web proxy target and `OD_WEB_PORT` for the web listener.
- Do not use or add root lifecycle aliases such as `pnpm dev`, `pnpm dev:all`, `pnpm daemon`, `pnpm preview`, or `pnpm start`.
- Do not add root aggregate `pnpm build` or `pnpm test` aliases.

## Main Directories

- `apps/web`: Next.js web runtime
- `apps/daemon`: local privileged daemon and `od` bin
- `apps/desktop`: Electron shell
- `apps/packaged`: packaged Electron runtime entry
- `packages/contracts`: pure TypeScript web/daemon contract layer
- `packages/sidecar-proto`, `packages/sidecar`, `packages/platform`: sidecar protocol/runtime/platform primitives
- `tools/dev`: local development lifecycle control plane
- `tools/pack`: packaged build/start/stop/logs control plane
- `e2e`: user-level end-to-end smoke tests and Playwright UI automation
- `skills`, `design-systems`, `craft`: project content and artifact-shape assets

## Forbidden Or Sensitive Areas

- Do not read, print, store, or commit `.env*`, private keys, tokens, cookies, database connection strings, raw production logs, or secret manager values.
- Runtime/scratch data should stay out of git: `.od/`, `.tmp/`, Playwright reports, agent scratch directories, and local runtime artifacts.
- Local-only Taolong runtime data for this workspace is ignored under `.local-data/`; do not copy it to production or commit it.
- Do not modify `D:\Agent 效率测试平台项目` or `D:\个人工作流-v2测试` from this project workflow.
- Do not restore or reference removed inactive directories: `apps/nextjs`, `packages/shared`.
- Do not import app-private `src/` or `tests/` across app boundaries; promote shared logic to packages.

## Database Boundary

- Default packaged daemon data is under `.od/`, including SQLite at `.od/app.sqlite`.
- This local-development workspace uses `D:\taolong-ai-src\.local-data\app.sqlite` through `local-dev-env.local.ps1`. It may contain local test users, local AI config, and generated local project artifacts only.
- Database work uses `database_route` and is blocked by default for writes, migrations, imports, exports, backups, restores, destructive SQL, or production data actions.
- Acceptable default work is documentation, planning, schema review, or redacted/operator-provided evidence. Do not inspect connection strings or raw private data.

## Deployment Boundary

- Deployment/config work uses `deployment_route`.
- Do not deploy, reload, restart, mutate production files, or perform remote writes by default.
- Prefer checklist, dry-run/config-test, rollback plan, smoke plan, and redacted operator evidence.
- Packaging/build commands under `tools-pack` are local artifact operations only when explicitly requested and verified.

## Server Alias

- Production canonical server alias: `jinsha-prod`
- Allowed use: read-only `server_inspection` through preconfigured no-secret access only.
- Current check: `ssh -G jinsha-prod` resolved locally on this machine during profile creation.
- Do not use raw passwords, screenshots, `sshpass`, private keys, `.env` values, cookies, or database URLs. Do not run remote writes, restarts, deploys, package installs, file edits, or destructive commands.

## CodeGraph Status

- Available: yes, initialized locally under `D:\taolong-ai-src\.codegraph`.
- Checked by: `C:\Users\32027\AppData\Roaming\npm\codegraph.cmd init -i D:\taolong-ai-src`, `codegraph status`, and `mcp__codegraph.codegraph_status`.
- Current index result on 2026-07-05: `1,105` indexed files, `15,741` nodes, `41,461` edges.
- Note: `codegraph` is available by full path on this machine but may not be on every shell `PATH`.
- Quirk: after adding workflow Markdown/profile/gitignore files, repeated `codegraph sync` still reported `Added: 21 files` pending while adding `0` nodes; symbol index counts stayed stable. Treat CodeGraph as usable for code symbols and fall back to `rg` for new non-code workflow files.
- Fallback if CodeGraph is unavailable in a future shell: use `rg`, `rg --files`, workspace/package manifests, directory `AGENTS.md` files, test entry points, and manual callers/callees notes.

## Hooks Status

- Latest repo-local model, agent, and Hook files are installed under `.codex`.
- Hooks cover `SessionStart`, `PreToolUse`, `PreCompact`, and `PostCompact`; they are guardrails and bounded context recovery, not a complete sandbox.
- Goal state uses a hashed frozen contract and bounded Context Capsule under locally ignored `.codex/harness-state/`; transcripts are not durable state.
- Project-scoped configuration must be reviewed/trusted by the Human in Codex before relying on it. Global Codex configuration remains unchanged.

## Common Verification

- Docs/workflow-only changes: inspect changed files, run `git diff --check` if this is a git worktree, and run a cheap health/readability check where available.
- Regular code changes: at least `pnpm guard` and `pnpm typecheck`, plus package-scoped tests/builds matching changed files.
- Web UI changes: targeted typecheck/build and browser/screenshot verification when visual acceptance matters.
- PPT Agent local gates:
  - `corepack pnpm --filter @taolong/daemon build`
  - `corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent.test.ts`
  - `node evals/ppt-agent/run-preview-visual-smoke.mjs`
  - `node evals/ppt-agent/run-template-diversity-smoke.mjs`
  - `node evals/ppt-agent/run-template-visual-richness-smoke.mjs`
  - `node evals/ppt-agent/run-content-strategy-smoke.mjs`
  - PowerShell screenshot gate when Playwright is present only in pnpm store: `$env:NODE_PATH='D:\taolong-ai-src\node_modules\.pnpm\playwright@1.59.1\node_modules'; node evals/ppt-agent/run-preview-screenshot-smoke.mjs`
  - Phase 4 visual usability is covered by the preview visual, template visual richness, and screenshot gates; expected marker/score: `data-visual-usability="phase4"` and `visualUsabilityScore >= 84`.
- Desktop/runtime namespace or stamp changes: validate concurrent namespaces and desktop inspect commands per root `AGENTS.md`.

## Risk Boundaries

- Apply S0-S4 and route selection before editing.
- Root direct execution: S0/S1 and clear S2 work with obvious verification.
- Bounded S2 delegation: use `terra_worker` only when it has a concrete context, focus, or throughput benefit.
- S3/S4: root automatically delegates implementation to `terra_worker`, then read-only acceptance to `luna_verifier`; the Human does not switch models between phases.
- A Luna NO-GO returns only the findings for focused repair and affected-check re-verification within the frozen authorization boundary.
- Verify before completion or record a narrow not-verified reason.
