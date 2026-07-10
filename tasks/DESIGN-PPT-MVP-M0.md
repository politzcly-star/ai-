# Task Packet: DESIGN-PPT-MVP-M0

Task ID: `DESIGN-PPT-MVP-M0`

Parent Contract: `D:\ai淘龙\docs\design-mvp-ppt-plan.md` (`DESIGN-PPT-MVP-P1-2026-07-10`)

目标:

- 对 `D:\taolong-ai-worktrees\ai-refactor` 的预存变更做只读分类，保存可追溯 checkpoint，绝不重置、回退、修改或丢弃既有源文件。
- 在当前干净 MVP worktree 中建立回收清单、Gate Report 和有界 Goal 状态，供后续 M1 选择性回收。
- 确认当前 `design-mvp-ppt` worktree 的基线、分支和干净状态。

风险等级: 中

依赖任务:

- 无。Human 已冻结 `DESIGN-PPT-MVP-P1-2026-07-10` 并授权 Goal 执行。

Allow Dirty Worktree: YES

Dirty-worktree scope:

- `D:\taolong-ai-worktrees\ai-refactor` 已有约 110 项预存变更。仅允许将其按原样保存为 checkpoint commit；禁止编辑、格式化、重置、checkout、restore、clean、rebase 或丢弃任何其中已有改动。
- `D:\taolong-ai-worktrees\design-mvp-ppt` 必须在写入本 Task Packet 控制提交后保持干净；后续 M0 实施不得在该 worktree 写入源代码。

允许读取:

- `D:\ai淘龙\AGENTS.md`
- `D:\ai淘龙\docs\project-profile.md`
- `D:\ai淘龙\docs\design-mvp-ppt-plan.md`
- `D:\ai淘龙\docs\ai-module-map.md`
- `D:\ai淘龙\docs\ai-test-strategy.md`
- `D:\taolong-ai-worktrees\ai-refactor` 中非敏感的 Git metadata、源码路径、测试路径和 diff 文件名/统计信息。
- 当前 worktree 的 Git metadata、Task Packet 和已有文档。

允许修改:

- `D:\taolong-ai-worktrees\design-mvp-ppt\audits\DESIGN-PPT-MVP-M0-gate-report.md`
- `D:\taolong-ai-worktrees\design-mvp-ppt\docs\design-mvp-ppt-reuse-register.md`
- `D:\taolong-ai-worktrees\design-mvp-ppt\.codex\harness-state\DESIGN-PPT-MVP-P1-2026-07-10.md`
- Git history only: create one checkpoint commit on `feature/ai-refactor-phase0` containing its already-existing changes, and commit the M0 report/control files on `feature/design-mvp-ppt`.

禁止修改:

- `apps/**`, `packages/**`, `deploy/**`, `design-systems/**`, `skills/**`, `e2e/**` source, tests, manifests, configurations or runtime data.
- `.env`, credentials, private keys, tokens, cookies, database volumes/dumps, `.od/**`, `.tmp/**` or any secret/sensitive data.
- Production server, deployment, restart, database write, remote push or merge.
- Existing `D:\taolong-ai-worktrees\ai-refactor` file contents.

CodeGraph Precheck:

- M0 is source inventory only. Run CodeGraph only if the CLI is installed and the source index is usable; otherwise record `SKIPPED` with `rg`-based dependency/path inventory as manual compensation.

CodeGraph Impact Symbols:

- `apps/daemon/src/ppt-agent.ts`
- `apps/daemon/src/ai/**`
- `apps/daemon/src/server.ts`
- `apps/daemon/tests/ppt-*.test.ts`

输入/输出契约:

- 输入: 旧 AI refactor worktree 的既有未提交变更与当前 clean MVP worktree。
- 输出: 一个可追溯的旧分支 checkpoint；`reuse`/`repair`/`defer`/`discard` 分类；M1 候选文件及对应测试；M0 Gate Report。
- 副作用: 两个本地 Git commit；不产生任何生产、数据库、远端或用户数据副作用。

验收标准:

- Given `ai-refactor` 处于预存 dirty 状态，When M0 完成，Then 其源文件内容只被纳入 checkpoint commit，未被 M0 修改或丢弃。
- Given 当前 MVP 分支从 `main@47705e9` 创建，When M0 完成，Then Gate Report 记录 base commit、checkpoint commit、分支和 worktree 状态。
- Given 后续 M1 需要 PPT/shared 资产，When M0 完成，Then reuse register 能将候选文件、职责、依赖、已有测试和分类关联起来。
- Given 禁止读取 secrets，When M0 完成，Then 产物不包含 secrets、`.env` 内容、token、cookie、私钥、用户数据库数据或原始运行数据。
- Given M0 仅处理检查点和文档，When M0 完成，Then 不触及应用源代码、DB schema、认证、计费、API contract 或生产环境。

最小测试:

```powershell
git -C D:\taolong-ai-worktrees\ai-refactor diff --check
git -C D:\taolong-ai-worktrees\ai-refactor status --short
git -C D:\taolong-ai-worktrees\design-mvp-ppt status --short
```

Gate Report 要求:

- Report Path: `audits/DESIGN-PPT-MVP-M0-gate-report.md`
- Scope Gate 必须记录两个 worktree 的 branch/base/status、M0 允许路径和 `git diff --check`。
- CodeGraph Gate 必须记录 usable/skipped 及 `rg` 手工补偿。
- Local Gate 必须记录上述最小命令的退出码和结果。
- Review Gate 必须记录 Luna 只读验收结论。

Claude Review 输入:

- 当前 Task Packet
- M0 Gate Report
- M0 reuse register
- 当前 worktree 与 checkpoint 的 Git metadata/diff summary
- 相关控制文档

回退方式:

- `feature/design-mvp-ppt` 尚未合并，可删除该独立 worktree/branch；M0 后续文件均在该分支。
- 不得删除 `feature/ai-refactor-phase0` checkpoint。若未来决定不回收，只将其保留为只读证据分支。
