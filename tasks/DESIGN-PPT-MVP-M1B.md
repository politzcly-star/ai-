# Task Packet: DESIGN-PPT-MVP-M1B

Task ID: `DESIGN-PPT-MVP-M1B`

Parent Contract: `DESIGN-PPT-MVP-P1-2026-07-10`; prerequisite `M1A` accepted at `85b6bcc`.

目标:

- 将旧 PPT endpoint 的实现抽至兼容 adapter，使 `server.ts` 只注册该 adapter。
- 让旧 `ppt-agent.ts` 成为基于已恢复纯 PPT 模块的兼容 facade。
- 将 text provider、artifact store 和 billing port 接入 adapter，严格保持既有认证、项目所有权、计费时机、失败清理、文件与响应语义。

风险等级: 中（公开 API、文件写入和计费行为保护）。

Allow Dirty Worktree: NO

允许修改:

- `apps/daemon/src/server.ts`
- `apps/daemon/src/ppt-agent.ts`
- `apps/daemon/src/ai/routes/ppt-agent-route.ts`
- `apps/daemon/src/ai/workflows/ppt-workflow.ts`
- `apps/daemon/src/ai/providers/text-provider.ts`
- `apps/daemon/src/ai/artifacts/ppt-artifact-store.ts`
- `apps/daemon/src/ai/billing/ppt-billing.ts`
- `apps/daemon/tests/ppt-agent-route.test.ts`
- `apps/daemon/tests/ppt-workflow.test.ts`
- `apps/daemon/tests/ppt-artifact-store.test.ts`
- `apps/daemon/tests/ppt-billing.test.ts`
- `apps/daemon/tests/text-provider.test.ts`
- `apps/daemon/tests/ppt-agent-extraction.test.ts`
- `apps/daemon/tests/points-media-billing.test.ts`
- `audits/DESIGN-PPT-MVP-M1B-gate-report.md`
- `docs/design-mvp-ppt-m1b-compatibility-notes.md`

禁止修改:

- `apps/daemon/src/auth*.ts`, `apps/daemon/src/db.ts`, `apps/daemon/src/projects.ts`, points/refund implementation, origin validation, package manifests/lockfile, contracts, deployment and production config.
- `.env`, secret/token/cookie/key, `.od/**`, `.tmp/**`, `.codex/**`, legacy checkpoint worktree, remote/production/database writes.

不可破坏契约:

- `POST /api/projects/:id/ppt-agent` path, request, response, status code and auth/ownership behavior.
- insufficient-points/no-config/generation-failure/post-write-consume-failure behavior.
- consume only after both artifacts persist; consume failure deletes both artifacts; generation failure writes no artifacts and consumes no points.
- existing project-file safety and artifact metadata behavior.

验收:

- existing PPT route tests prove the endpoint contract and billing/file cleanup parity.
- text provider tests retain base-URL safety behavior.
- artifact store tests retain partial-write cleanup and unique file names.
- billing tests retain preflight/consume semantics.
- `server.ts` no longer contains the PPT route body, only registers the adapter.
- `ppt-agent.ts` exports all existing compatibility symbols used by callers/tests while its delivery path uses recovered pure modules.
- no DB schema, auth, billing implementation, public contract, package or production change.

最小测试:

```powershell
corepack pnpm --filter @taolong/daemon exec vitest run -c vitest.config.ts tests/ppt-agent-route.test.ts tests/ppt-workflow.test.ts tests/ppt-artifact-store.test.ts tests/ppt-billing.test.ts tests/text-provider.test.ts tests/ppt-agent-extraction.test.ts tests/points-media-billing.test.ts tests/ppt-agent-blueprint-repair.test.ts tests/ppt-agent-model-output.test.ts tests/ppt-agent-quality.test.ts
```

额外检查:

```powershell
corepack pnpm --dir apps/daemon exec tsc -p tsconfig.json --noEmit --pretty false
git diff --check 85b6bcc...HEAD
git diff --name-only 85b6bcc...HEAD
```

Gate Report:

- Scope、CodeGraph/rg compensation、Local Gate、typecheck、Luna review and parent decision must be recorded.
- M1B may not start M2; stop after independent review.

回退:

- Revert commits after `85b6bcc` on `feature/design-mvp-ppt`; never alter `main` or checkpoint `55925af`.
