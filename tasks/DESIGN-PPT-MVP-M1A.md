# Task Packet: DESIGN-PPT-MVP-M1A

Task ID: `DESIGN-PPT-MVP-M1A`

Parent Contract: `D:\ai淘龙\docs\design-mvp-ppt-plan.md` (`DESIGN-PPT-MVP-P1-2026-07-10`)

Prerequisite: `DESIGN-PPT-MVP-M0` is GO. Legacy checkpoint: `55925afb174948229bceba5c9e202c88e3bbd393`.

目标:

- 选择性回收已分类为 `reuse` 的 PPT 纯模块及其聚焦测试。
- 建立纯 TypeScript 的 MVP workflow/event 契约和 `PptGenerateWorkflow`，使用 fake ports 证明 generate、failure、cancel 和事件序列行为。
- 为后续 M1B 的 legacy route/provider/artifact/billing adapter 留出明确 port，但不实现这些 adapter。

风险等级: 中

依赖任务:

- `DESIGN-PPT-MVP-M0`: GO（Luna delta review passed）。

Allow Dirty Worktree: NO

允许读取:

- `D:\ai淘龙\AGENTS.md`
- `D:\ai淘龙\docs\project-profile.md`
- `D:\ai淘龙\docs\design-mvp-ppt-plan.md`
- `docs/design-mvp-ppt-reuse-register.md`
- `audits/DESIGN-PPT-MVP-M0-gate-report.md`
- `tasks/DESIGN-PPT-MVP-M1A.md`
- checkpoint `55925afb174948229bceba5c9e202c88e3bbd393` 中的 `apps/daemon/src/ai/ppt/**`、相应测试和 workflow-runner 证据。
- `apps/daemon/src/**` 与 `apps/daemon/tests/**` 中直接依赖的非敏感源码/测试。

允许修改:

- `apps/daemon/src/ai/ppt/**`
- `apps/daemon/src/ai/shared/runtime/**`
- `apps/daemon/src/ai/shared/events/**`
- `apps/daemon/src/ai/agents/ppt/domain/**`
- `apps/daemon/src/ai/agents/ppt/application/**`
- `apps/daemon/tests/ppt-agent-*.test.ts`
- `apps/daemon/tests/workflow-runner.test.ts`
- `apps/daemon/tests/ppt-mvp-workflow.test.ts`
- `audits/DESIGN-PPT-MVP-M1A-gate-report.md`
- `docs/design-mvp-ppt-m1a-recovery-notes.md`

禁止修改:

- `apps/daemon/src/server.ts`, `apps/daemon/src/ppt-agent.ts`, `apps/daemon/src/ai-text.ts`, `apps/daemon/src/db.ts`.
- 所有现有或新增 HTTP route、Express middleware、auth/origin/ownership 逻辑。
- 所有 billing/refund、points、project-file、artifact writer/store、media/provider config 实现。
- `packages/contracts/**`、package manifests、lockfile、依赖、deployment、production config。
- `.env`, credentials, private keys, tokens, cookies, database/runtime data, `.od/**`, `.tmp/**`, `.codex/**`.
- `D:\taolong-ai-worktrees\ai-refactor` 的任何工作区文件、分支或 checkpoint。

CodeGraph Precheck:

- Run CodeGraph only when the CLI is installed and the source index is usable. Otherwise record `SKIPPED` and use `rg` import/caller/test scans as manual compensation.

CodeGraph Impact Symbols:

- `apps/daemon/src/ai/ppt/**`
- `PptGenerateWorkflow`
- `WorkflowEvent`
- `WorkflowRunner`

输入/输出契约:

- 输入: PPT brief/domain input and injected fake planner, renderer, artifact sink, event sink and cancellation signal.
- 输出: typed workflow result containing deck/artifact references or typed failure/cancel result; monotonic structured workflow events.
- 副作用: M1A production code must have none. The workflow accepts ports but may not access HTTP, database, filesystem, billing, auth or real provider/network implementations.

验收标准:

- Given a valid fake planner/renderer/artifact sink, When `PptGenerateWorkflow` runs, Then it reaches completed with strictly monotonic event sequence and no infrastructure import.
- Given a planner or renderer failure, When the workflow runs, Then it emits one terminal failed event and exposes no partial persisted artifact in the result.
- Given cancellation before a subsequent step, When the workflow runs, Then it emits one terminal cancelled event and does not invoke later ports.
- Given a recovered PPT pure module, When its matching focused test runs, Then behavior is covered without importing the old `ppt-agent.ts` facade, `server.ts`, `db.ts`, billing, auth or project-file code.
- Given M1A completes, When `git diff 0d07c2b...HEAD --name-only` is inspected, Then every new source/test/doc path is inside this Task Packet's allowlist.
- Given the old PPT route has not been adapted, When M1A completes, Then no claim is made that user-facing generation or legacy API compatibility is complete.

最小测试:

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-blueprint-repair.test.ts tests/ppt-agent-catalog.test.ts tests/ppt-agent-content-library.test.ts tests/ppt-agent-content-strategy.test.ts tests/ppt-agent-intent.test.ts tests/ppt-agent-model-output.test.ts tests/ppt-agent-normalize.test.ts tests/ppt-agent-preview.test.ts tests/ppt-agent-quality.test.ts tests/ppt-agent-schema.test.ts tests/ppt-agent-slide-theme.test.ts tests/ppt-agent-text-utils.test.ts tests/ppt-agent-theme-title.test.ts tests/ppt-agent-visual-system.test.ts tests/workflow-runner.test.ts tests/ppt-mvp-workflow.test.ts
```

Additional required checks:

```powershell
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 0d07c2b...HEAD
git diff --name-only 0d07c2b...HEAD
```

Gate Report 要求:

- Report Path: `audits/DESIGN-PPT-MVP-M1A-gate-report.md`
- Scope Gate must record both `main...HEAD` and `0d07c2b...HEAD` path evidence.
- CodeGraph Gate must record usable/skipped status and manual caller/callee/test compensation when skipped.
- Local Gate must record the minimum test command, exit code and focused result.
- Typecheck must be recorded separately.
- Review Gate must record a Luna read-only conclusion before the parent may start M1B.

Claude Review 输入:

- Current Task Packet
- M1A Gate Report
- M1A recovery notes
- `git diff 0d07c2b...HEAD`
- Relevant M0 register and contracts

回退方式:

- M1A remains in the independent `feature/design-mvp-ppt` branch. Revert only commits after `0d07c2b`; do not modify `main` or the legacy checkpoint branch.
