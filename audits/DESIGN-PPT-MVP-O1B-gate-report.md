# Gate Report: DESIGN-PPT-MVP-O1B

Task: `DESIGN-PPT-MVP-O1B`  
Branch: `feature/design-mvp-ppt`  
O1-A baseline: `8301e0f`  
Task Packet: `309cdb3`  
Implementation: `1134c84`  
Boundary repair: `f8188c6`

## Parent decision — GO for O1-B

O1-B 的生产保护与统一审计适配已通过本地门禁和 Luna 独立只读复核。未执行生产数据库迁移、数据删除、部署、重启、外部遥测或任何 secrets 读取。

## Harness adoption — PASS

项目先按 HARNESS-56 能力层完成接入。迁移脚本先 Dry Run 后按最小范围 Apply；保留项目 profile、现有 config/hooks 与项目事实，未修改用户级 `config.toml`。实际内容变更仅为管理目录的 `templates/context-capsule.md` 更新，并记录在 `D:\ai淘龙\docs\harness-capability-layer-adoption.md`。

接入后检查：capability-layer self-test `101/101`、harness self-test、health check `-Strict` 均通过；第二次迁移 Dry Run 显示全部 current。

## Scope Gate — PASS

变更限制在 Task Packet 允许的 daemon audit/store/route/service、聚焦测试、说明文档与本报告。未修改旧兼容 API、认证、积分规则、artifact version、`admin_audit_log`、`usage_logs`、前端、packages、部署或 secrets 路径。

O1-B 提供：

- SQLite `agent_runs` / append-only `agent_run_events` 的增量兼容字段与索引；
- `ticketId` 幂等、`traceId` 传播、run/event 持久化与 daemon 重启 reconciliation；
- 单用户一个活动 PPT run、同项目一个写入 run；
- prompt、附件和 1–40 页边界；
- lifecycle、boundary、sop、tool_permission、model_call、artifact、billing taxonomy；
- Token、估算成本、模型、耗时和脱敏 metadata；不持久化原始 prompt；
- 30 天结构化日志合同和默认关闭、无网络外发的 Langfuse adapter seam；
- 90 天 terminal-only retention helper，但不在 daemon 注册或运行路径自动执行。

## Local Gate — PASS

以下聚焦命令通过：

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/agent-audit.test.ts tests/design-run-protection.test.ts tests/design-run-persistence.test.ts tests/design-run-route.test.ts tests/ppt-agent-route.test.ts tests/ppt-agent-revision.test.ts tests/ppt-revision-store.test.ts tests/ppt-billing.test.ts tests/ppt-workflow.test.ts
```

结果：9 个测试文件、53 项测试通过。输出包含既有测试环境在数据库关闭后的 backup scheduler 消息，但进程 exit 0，断言全部通过。

```powershell
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check
```

两项均通过。

`corepack pnpm guard` 已运行，布局检查通过，但因基线已有 11 个 residual JavaScript 文件而 exit 1；O1-B 未新增 JavaScript 文件，也未越界处理该历史债务。

## CodeGraph Gate — SKIPPED with manual compensation

当前没有可用的 CodeGraph executable/index。人工追踪了 `server -> design-run route -> store/service -> audit port/db`，并检查 SSE 只消费 workflow sequence、非法输入拒绝、并发锁、artifact/billing 清理和旧 API 隔离。

## Review and repair

首次 Luna 复核为 NO-GO，发现两项 P1：路由注册自动调用 retention 删除；非法输入在创建 audit run 前直接返回 400。`f8188c6` 完成窄修复：

- 移除所有运行时自动 retention 调用，保留需另行授权触发的 helper；
- owner 验证后的非法输入创建 terminal failed/input-rejection run，记录 `boundary.input.rejected`，只含稳定 reason code 与字符/字节数；
- 不触发 provider、artifact、revision 或 billing；
- 相同 ticket 的非法重试复用 run/trace，且只在首次创建时写拒绝事件。

最终 Luna 复核：**GO**，未发现新增 P0/P1；独立复跑 3 个文件、18 项测试通过，未修改 worktree。

## Migration and operational boundary

本次只提交增量、幂等的本地 schema 初始化代码与测试，没有对真实数据库执行迁移。正式启用前仍需 Human 单独确认：数据库 migration/rollback 窗口、90 天 run/event retention 的实际调度与删除权限、30 天日志轮转，以及是否启用外部 Langfuse；默认均不自动删除、不外发。

## Residual risk

- 尚无独立测试直接覆盖“同 ticket 非法请求重复两次只保留一个 rejection event”，当前由实现静态复核保证。
- span 标识已安全生成，但 parent/child span 层级仍弱。
- 首次非法后再以同 ticket 提交合法请求，会继续绑定原终态拒绝 run；这是保守的 ticket 幂等语义，后续应补 API 合同测试明确。
- SQLite 与进程内执行仍是单 daemon 方案，不提供跨实例锁、队列或分布式 reconciliation。

## Rollback point

代码回滚点为 O1-A baseline `8301e0f`。在任何真实 migration 之前可整体回退 O1-B 三个提交；若未来已执行真实数据库增量迁移，必须使用单独批准的 migration rollback/forward-fix 流程，不得通过本报告授权直接删表或删数据。
