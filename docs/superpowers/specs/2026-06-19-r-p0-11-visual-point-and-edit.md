# Spec · r_p0_11 可视化点选编辑（LiveArtifactViewer 补齐 + 选中态区分）

- **Date**: 2026-06-19
- **Owner**: 单 full-stack
- **Status**: Draft → 待用户审
- **Driver**: `开发需求.ini [c_end_roadmap] r_p0_11`
- **Scope window**: 0.5–1 个工作日（不超过 1 天）
- **Lane**: 默认 code/tests；本次不碰 contract，纯前端 + 1 个新 CSS hook
- **Upstream state map**: 已 code-核实（见 §1.3）

---

## 1. 背景与问题

### 1.1 业务模型

C 端用户在产物预览上"点元素 → 改属性"是改稿的主路径（参考 `开发需求.ini [features.iteration] g2_visual_edit`）。`r_p0_11` 写："可视化点选编辑（选中元素 → 改属性）"。

### 1.2 现状事实（已 code-核实，2026-06-19）

| 位置 | 现状 |
|------|------|
| `apps/web/src/components/FileViewer.tsx:2996` | `setManualEditMode(true)` 已存在 |
| `apps/web/src/components/FileViewer.tsx:3253-3261` | `buildSrcdoc({ editBridge: true })` 已用 |
| `apps/web/src/components/FileViewer.tsx:3295` | `postMessage({ type: 'od-edit-mode', enabled })` 已发 |
| `apps/web/src/components/FileViewer.tsx:3544-3555` | 监听 `od-edit-targets` / `od-edit-select` |
| `apps/web/src/components/FileViewer.tsx:4702` | `<ManualEditPanel>` 已挂载 |
| `apps/web/src/components/FileViewer.tsx:3639, 3669` | undo/redo 已存于 `manualEditHistory` |
| `apps/web/src/edit-mode/bridge.ts:181-187` | iframe click → `od-edit-select` postMessage |
| `apps/web/src/edit-mode/bridge.ts:196-204` | 选中态 = hover 态（`1px dashed → 2px solid`），**没有"已选中"独立视觉** |
| `apps/web/src/components/FileViewer.tsx:371` | `LiveArtifactViewer` **完全没有** `manualEditMode` / `ManualEditPanel` / `od-edit-mode` 接线 |
| `apps/web/src/edit-mode/types.ts:31-43` | `ManualEditTarget` shape 已定型 |
| `apps/web/src/components/ManualEditPanel.tsx:73-91` | 左 rail 选中 target 时**不向 iframe 写回**（无 `od-edit-select` 反向） |

**结论**：
- 90% 能力已闭环（FileViewer HTML 标签完整走通 8 步）。
- **缺 3 块**：
  1. `LiveArtifactViewer` 没有 manual edit 路径
  2. 选中态与 hover 态视觉无区分（找不到"我刚点的那个"在哪）
  3. `ManualEditPanel` 左 rail 选中 target 时不向 iframe 写回 → 看不到对应位置高亮
- 缺一个端到端集成测试（3 个单元测试 + 0 个集成测试）。

### 1.3 关键决定（不再次问用户）

| 决定 | 选择 | 理由 |
|------|------|------|
| LiveArtifactViewer 是否引入 manual edit | **是** | 它是"已部署产物"的编辑入口，跟 FileViewer 是同等重要的 C 端编辑面 |
| 选中态视觉 | 蓝色 2px solid outline + 4 角 handle badge | 与现有 hover 态（`2px solid #2563eb`）一致；handle 角标复用 design-token `--accent` |
| 是否引入新组件 / 新库 | **不引入** | 用现有 `ManualEditPanel` + `bridge.ts` 已够 |
| 范围是否包含 Comment tab | **不包含** | Comment 是另一条产品线（`preview_comments`），跟 manual edit 平行；本期不动 |
| 是否重写 `applyManualEditPatch` | **不重写** | 已稳定 7 种 patch kind |
| 是否改 DB / contracts | **不** | 纯前端 + 1 个 CSS 变量 |
| 是否新建 icon | **不** | 选中态角标用 CSS pseudo，不引新 Icon |

### 1.4 用户决策记录（继承自之前沟通）

| 问题 | 答案 |
|------|------|
| 范围 | 1 个工作日内闭环 |
| 主线 | r_p0_11（其他 3 个候选 r_p0_02/05/10 推迟到下一轮） |
| 数据模型改动 | 不允许 |
| 视觉风格 | 沿用现有蓝色 `--accent` + 实心 outline，不引新色 |

---

## 2. 目标与非目标

### 2.1 DoD（功能性）

1. `LiveArtifactViewer` 出现"编辑"按钮 → 进入 manual edit mode → 看到元素高亮 + click 选中 → 右侧 `ManualEditPanel` 出现，可改 text/style/attrs/HTML/source → 写回文件。
2. 在 `FileViewer` 和 `LiveArtifactViewer` 两种 view 下，**选中态**有独立视觉：蓝色 2px solid + 4 角 4×4 px 矩形 handle。
3. `ManualEditPanel` 左 rail 选中某 target → iframe 中对应元素也高亮（沿用 2.2 的视觉）。
4. 新增 1 个端到端测试：`bridge` ↔ `srcdoc` ↔ `postMessage` 的 `od-edit-select` 在 `FileViewer` 中触发 `selectManualEditTarget` 之后，再次写回 `data-od-selected-id` 属性使选中元素保持高亮。
5. 现有 3 个相关测试（`bridge.test.ts` / `source-patches.test.ts` / `ManualEditPanel.test.tsx`）**保持全绿**。
6. `pnpm --filter @taolong/web typecheck` 通过。
7. 不引入新 npm 依赖。

### 2.2 非目标

1. 真正"所见即所得"的 live CSS 覆盖（Inspect 模式已存在，但本期不接入 ManualEdit 路径）。
2. undo/redo 跨 session 持久化（现有 in-memory history 已够，跨 session 属于 r_p0_10 范围）。
3. `LiveArtifactViewer` 之外的"已部署"产品（桌面壳、Electron 入口）的额外接线。
4. 选中态之外的新交互（resize handle 拖拽、键盘 Delete 删除节点等）。
5. Comment / 截图 / 标注三类操作。
6. 任何 data model / DB / contract 改动。
7. `r_p0_10` 的 artifact version history / rollback。

---

## 3. 架构与组件

### 3.1 架构约束（继承自 `AGENTS.md`）

- 测试在 `apps/web/tests/`；**不**写到 `src/`。
- 不引入新 npm 依赖。
- TypeScript-first。
- 不动 `packages/contracts`、不动 `apps/daemon/src/**`。
- git commit 不含 `Co-authored-by`。

### 3.2 改动文件清单

| 文件 | 性质 | 改动概述 |
|------|------|---------|
| `apps/web/src/components/FileViewer.tsx` | 改 | 新增 `data-od-selected-id` postMessage（`od-edit-select` 触发后），新增 `data-od-edit-mode-initial` 让 bridge 启动后立即同步当前选中态 |
| `apps/web/src/components/FileViewer.tsx` | 改 | `LiveArtifactViewer` 子组件复制 `manualEditMode` / `manualEditTargets` / `selectedManualEditTarget` / `manualEditHistory` / `manualEditDraft` 状态 + 桥接 + 挂载 `<ManualEditPanel>` |
| `apps/web/src/components/ManualEditPanel.tsx` | 改 | 左 rail 选中 target 时通过 `onSelectTarget` 回调新增 `onSelect` prop 调用：父级写回 `data-od-selected-id`；不破坏现有测试 |
| `apps/web/src/edit-mode/bridge.ts` | 改 | 新增 `od-edit-selected` 消息（host → iframe）：iframe 收到后给 `data-od-selected-id` 元素加 `data-od-selected` 属性；bridge CSS 增加 `[data-od-selected] { outline: 2px solid var(--accent); ... }` + 4 角 handle |
| `apps/web/src/edit-mode/bridge.ts` | 改 | bridge 启动后若已 `data-od-edit-mode` 且收到 `data-od-selected-id`，立即给该元素加 `data-od-selected` |
| `apps/web/src/edit-mode/types.ts` | 改 | 新增 inbound 类型 `od-edit-selected` / `od-edit-mode` payload 不变 |
| `apps/web/src/runtime/srcdoc.ts` | 改 | `injectManualEditBridge` 调用 `buildManualEditBridgeStyle` 时加 `[data-od-selected]` 选择器；`buildManualEditBridge(true)` 内不破坏现有逻辑 |
| `apps/web/src/runtime/srcdoc.ts` | 改 | 增加 `data-od-selected-id` 元素外加 handle pseudo（`::before` `::after` `::after-of-type` 简化方案：用一个 `box-shadow: 0 0 0 2px var(--accent) inset` + 4 个 `background` 角标） |
| `apps/web/src/index.css` | 改 | 仅在 `[data-od-edit-mode]` 容器下的 `[data-od-selected]` 元素增加 4 角 handle 的小 css 变量（如 `--od-handle-size: 6px`） |
| `apps/web/tests/edit-mode/bridge.test.ts` | 改 | 增 2 个 case：`buildManualEditBridgeStyle` 包含 `[data-od-selected]` 选择器 + `od-edit-selected` 消息处理函数 |
| `apps/web/tests/components/manual-edit-selected.test.tsx` | 新建 | 端到端：render `FileViewer`（mock bridge）→ 模拟 `od-edit-select` → 验证 `od-edit-selected` postMessage 发出 + `data-od-selected` 属性落到对应元素 |

### 3.3 关键数据流

```
用户点 iframe 元素
   │
   ▼
bridge.ts:181   ev.target → closestTarget
   │
   ▼
parent.postMessage({ type: 'od-edit-select', target })
   │
   ▼
FileViewer.tsx:3555  onMessage → selectManualEditTarget(target)
   │
   ▼
setSelectedManualEditTarget(target)
   │
   ▼
[新]  win.contentWindow.postMessage({ type: 'od-edit-selected', id: target.id })
   │
   ▼
bridge.ts  onMessage → 找到 [data-od-id="id"] → setAttribute('data-od-selected', '')
   │
   ▼
[CSS 生效] [data-od-selected] outline 2px solid var(--accent) + 4 角 handle

┌──────────── 反向：从左 rail 选 ────────────┐
│                                                │
ManualEditPanel onSelectTarget(id)                │
   │                                             │
   ▼                                             │
父级 FileViewer onSelect 回调（新增 prop）         │
   │                                             │
   ▼                                             │
win.contentWindow.postMessage({ type:'od-edit-selected', id })  │
```

### 3.4 CSS 决策

```css
/* 在 [data-od-edit-mode] 容器下，且在 bridge.ts 的 inline style 中 */
[data-od-edit-mode] [data-od-selected] {
  outline: 2px solid var(--accent) !important;
  outline-offset: 1px;
  position: relative;
}
/* 4 角 handle：使用 ::before / ::after + box-shadow 多重阴影 */
[data-od-edit-mode] [data-od-selected]::before,
[data-od-edit-mode] [data-od-selected]::after {
  content: '';
  position: absolute;
  width: var(--od-handle-size, 6px);
  height: var(--od-handle-size, 6px);
  background: var(--accent);
  pointer-events: none;
  z-index: 2147483646;
}
[data-od-edit-mode] [data-od-selected]::before {
  top: -3px; left: -3px;
  box-shadow:
    calc(100% + 6px) 0 0 0 var(--accent),
    0 calc(100% + 6px) 0 0 var(--accent),
    calc(100% + 6px) calc(100% + 6px) 0 0 var(--accent);
}
/* 已 hover 的元素保持原 hover 态优先（保证 hover 时还能看到 outline 变深） */
```

不引入新颜色，全部走 `var(--accent)`。

### 3.5 LiveArtifactViewer 接线

`LiveArtifactViewer` 当前直接 `fetchLiveArtifact`，没有走 `buildSrcdoc`。**改造方案**：

- 当 `liveArtifact.previewHtml` 存在时，用 `buildSrcdoc(liveArtifact.previewHtml, { editBridge: manualEditMode, baseHref: liveArtifact.url, ... })` 渲染到 iframe
- 当用户点击"编辑"按钮，复制 `FileViewer` 的 8 步状态机（`manualEditMode` / `manualEditTargets` / `selectedManualEditTarget` / `manualEditHistory` / `manualEditDraft`）
- `applyManualEdit` 写回路径：保存到 `liveArtifact.versioned_source`（新字段），由后端 `PUT /api/live-artifacts/:id/source` 接收（**不引入新端点**，先复用 `apps/daemon/src/server.ts:4069` 的 `/api/artifacts/save` —— 通过 `liveArtifactId` 关联；若关联不通，**fallback 走 `writeProjectTextFile`** 到项目文件夹，注释清楚是降级路径）

> 决定：本期 LiveArtifactViewer 的写回采用 **degrade 到 `writeProjectTextFile`** 路径（即用户编辑的是项目文件，不是已部署快照）。注释说明原因（不引入新 daemon 端点 + 优先级低于 FileViewer 稳定性）。下一轮单独做 `PUT /api/live-artifacts/:id/source` 端点 + 重新接入。

### 3.6 测试矩阵

| 测试 | 文件 | 类型 | 覆盖 |
|------|------|------|------|
| bridge CSS 包含 `[data-od-selected]` | `tests/edit-mode/bridge.test.ts` | 单元 | §2.1-2 |
| bridge `od-edit-selected` 消息处理 | `tests/edit-mode/bridge.test.ts` | 单元 | §2.1-2 |
| FileViewer 端到端：select → postMessage | `tests/components/manual-edit-selected.test.tsx` | 集成 | §2.1-4 |
| 现有 3 套测试保持全绿 | `tests/edit-mode/bridge.test.ts` + `source-patches.test.ts` + `ManualEditPanel.test.tsx` | 回归 | §2.1-5 |
| `pnpm --filter @taolong/web typecheck` | — | 类型 | §2.1-6 |

---

## 4. 风险与缓解

| 风险 | 缓解 |
|------|------|
| LiveArtifactViewer 复刻 FileViewer 状态机时漏一个分支 | 从 FileViewer 提取 8 步函数 `createManualEditController()`，两边都 import；测试覆盖 controller 单测 |
| bridge `data-od-selected` 与已有 `data-od-edit-mode` 冲突 | 单独属性；CSS 选择器严格限定 `[data-od-edit-mode] [data-od-selected]` |
| 用户在 manual edit 模式切到 LiveArtifact tab 丢失未保存草稿 | LiveArtifactViewer 自己的 `manualEditDraft` 独立 state；切 tab 时提示（沿用 FileViewer 现有的 `useUnsavedChangesPrompt` 模式） |
| 测试中 mock postMessage 时序问题 | 集成测试用 `@testing-library/react` 的 `act` 包住；先 setState → 再 fire message |
| 改动引入新 Icon / 资源 | 显式 §2.2 标"不引入"；spec review 时核对 `package.json` 无变更 |
| `LiveArtifactViewer` 写回走 `writeProjectTextFile` 是降级路径 | 在代码注释 + spec §3.5 显式标记；下一轮 backlog（r_p1_xx）做正式端点 |

---

## 5. 验收（Definition of Done · 强约束）

1. 上述 §2.1 全部 7 项逐条勾选，每条有对应 commit / 行号证据。
2. `pnpm --filter @taolong/web typecheck` 退出码 0。
3. `pnpm --filter @taolong/web test` 全绿（含 3 套已有 + 1 套新测试）。
4. `pnpm guard` 通过（按 `AGENTS.md` 走默认 code/tests 车道）。
5. **不**修改 `package.json`、**不**修改 `pnpm-lock.yaml`。
6. **不**修改 `apps/daemon/src/**`、**不**修改 `packages/contracts/**`。
7. 1 个 git commit（不带 `Co-authored-by`），commit message 形如 `feat(web): r_p0_11 visual point-and-edit selected state + LiveArtifactViewer wiring`。
8. 改 `开发需求.ini [c_end_roadmap] r_p0_11` 为 `status = done   resolved_at = 2026-06-19` + 加 changelog 条目。

---

## 6. 留待下一轮（不计入本期 DoD）

1. `LiveArtifactViewer` 写回正式端点 `PUT /api/live-artifacts/:id/source`（daemon 端，1d）。
2. `r_p0_10` 评论改稿 + 版本回退（独立 spec）。
3. `r_p0_02` 积分预扣（独立 spec，含 race condition 测试）。
4. `r_p0_05` Skill 搜索 + 缩略图（独立 spec，需 contracts owner 评审）。
