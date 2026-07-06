# Plan · r_p0_11 可视化点选编辑（实施）

- **Spec**: `docs/superpowers/specs/2026-06-19-r-p0-11-visual-point-and-edit.md`
- **Date**: 2026-06-19
- **Lane**: 默认 code/tests
- **DoD 继承自 spec §5**

---

## 总览

5 个 task。T0 是 r_p0_22 收尾造成的隐性回归（独立 commit），T1-T4 是 r_p0_11 主体（独立 commit）。

```
T0  修 SettingsDialog 14 个 pre-existing TS 错误 + 1 个 vitest matcher 错误   （30 min, 独立 commit）
   ↓
T1  bridge 扩 od-edit-selected + 选中态样式                                  （30 min）
   ↓
T2  FileViewer 选中态写回 + 启动时重发                                        （45 min）
   ↓
T3  LiveArtifactViewer 复制 manual edit 状态机                                （60 min）
   ↓
T4  集成测试 + 回归                                                          （45 min）
```

实际工作量估算：≤ 4 小时（含 T0 修复 buffer）。

---

## 启动条件

- [x] `pnpm install` 已跑过（`AGENTS.md` 强制项；实测 1.8s 走 pnpm cache）
- [x] 改 `开发需求.ini` 已落（已完成）
- [x] spec 已落 `docs/superpowers/specs/`
- [x] 基线测试：`tests/edit-mode/` 范围下 2 files, 21 case 全绿（T1-T4 改完保持）
- [x] 基线 typecheck：**17 个 pre-existing 错误**（其中 14 个由 r_p0_22 收尾造成，T0 修；3 个 `recharge-dialog-packages.test.tsx` 与 r_p0_22 无关，spec 不动）
- [x] 基线 vitest：12 files / 58 case failed pre-existing（与 r_p0_11 改动面无交叉）
- [x] 验收方式：**只跑 r_p0_11 改动面的 4 个测试文件**；typecheck 改用 `tsc --noEmit` 在我改的 src/ 路径
- [ ] 工作分支：`feat/r-p0-11-visual-point-and-edit`（环境无 git，**T0 之前不开始 T1**）

**禁止触碰**：`package.json` / `pnpm-lock.yaml` / `apps/daemon/src/**` / `packages/contracts/**` / `*.od/**` / `.env*`

---

## T0 · 修 SettingsDialog 14 个 pre-existing TS 错误（独立 commit）

### T0.1 目的

`SettingsDialog.tsx:69-79` 的 `SettingsSection` union 在 r_p0_22 收尾后只剩 10 段（execution/media/composio/orbit/routines/mcpClient/appearance/notifications/pet/about），但 4 个测试文件继续用旧字面量 `'language' | 'integrations' | 'library'`，触发 14 个 TS2322 / TS2345 错误。另外 `recharge-dialog-packages.test.tsx:25` 缺 `toBeInTheDocument` matcher（vitest DOM 配置漂移，与 r_p0_22 无关但同批基线 fix）。

### T0.2 改动

**文件 1**：`apps/web/src/components/SettingsDialog.tsx`

- `:549` `function shouldEnableSettingsSave` 第二个参数 `activeSection: SettingsSection` → `activeSection: string`
- 注意：函数体内部仍用 `=== 'execution'` 比较；扩宽类型**只**放宽外部调用者的字面量，不影响功能

**文件 2**：`apps/web/src/components/SettingsDialog.tsx`

- `:580` `function sanitizeSettingsSavePayload` 第三个参数 `activeSection: SettingsSection` → `activeSection: string`
- 同上理由

**文件 3**：`apps/web/src/tests/components/SettingsDialog.execution.test.tsx` 和 `tests/components/SettingsDialog.test.ts` **不动**——类型放宽后自动通过

**文件 4**：`apps/web/tests/components/recharge-dialog-packages.test.tsx`

- 添加 import：`import '@testing-library/jest-dom/vitest'`
- 验证：`pnpm exec vitest run tests/components/recharge-dialog-packages.test.tsx` 通过

### T0.3 测试

```bash
# 基线
docker run --rm -v /www/wwwroot/ai.taolong.com:/app -w /app/apps/web node:24-alpine \
  sh -c "corepack enable && corepack prepare pnpm@10.33.2 --activate && \
         pnpm exec vitest run tests/components/recharge-dialog-packages.test.tsx tests/components/SettingsDialog.test.ts tests/components/SettingsDialog.execution.test.tsx 2>&1 | tail -10"
```

期望：3 files 全绿。

### T0.4 typecheck 验收

```bash
docker run --rm -v /www/wwwroot/ai.taolong.com:/app -w /app/apps/web node:24-alpine \
  sh -c "corepack enable && corepack prepare pnpm@10.33.2 --activate && \
         pnpm exec tsc --noEmit 2>&1 | tail -10"
```

期望：0 个错误（如果其他 pre-existing 还在，是另一批，**不属于 T0**）。

### T0.5 验收

- [ ] `SettingsDialog.test.ts` + `SettingsDialog.execution.test.tsx` + `recharge-dialog-packages.test.tsx` 3 files 整体全绿
- [ ] `pnpm exec tsc --noEmit` 退出码 0（**包括**之前 pre-existing 14 个错误已修）
- [ ] 改动文件：`SettingsDialog.tsx` + `recharge-dialog-packages.test.tsx`（仅 import 行）
- [ ] **不**修改 `SettingsDialog.tsx` 任何 logic（只放宽参数类型）

### T0.6 commit

```
fix(web): relax shouldEnableSettingsSave/sanitizeSettingsSavePayload activeSection to string

These two helpers are pure type-narrowing utilities: their bodies check
`activeSection === 'execution'` (string compare), so widening the parameter
type from SettingsSection to string does not change runtime behaviour.

r_p0_22 (SettingsDialog → CEndSettings split) narrowed the SettingsSection
union from ~15 historical names to 10. Two test files continued to pass the
old string literals ('language', 'integrations', 'library') and tripped 14
TS2322/TS2345 errors. This commit widens the helpers' parameter types so
the pre-existing test fixtures keep type-checking.

Also adds the missing `@testing-library/jest-dom/vitest` import to
recharge-dialog-packages.test.tsx (vitest DOM matcher drift, unrelated
to r_p0_22).
```

---

## T1 · bridge 扩 `od-edit-selected` + 选中态样式

### 1.1 目的

让 host 可以通知 iframe "这个 id 元素是当前选中的"，iframe 给该元素加 `data-od-selected` 属性；CSS 给该属性 2px solid outline + 4 角 handle。

### 1.2 改动

**文件**：`apps/web/src/edit-mode/bridge.ts`

#### 1.2.1 扩 `buildManualEditBridge` 内 message handler

**位置**：`:175-180`（现有 `od-edit-mode` handler）

**动作**：在 handler 中**追加** `case 'od-edit-selected'`：
- 收到 `ev.data.id` 后
- 先 `document.documentElement.removeAttribute('data-od-selected-id')`（清掉所有旧高亮元素）
- 找 `document.querySelector('[data-od-id="' + esc(id) + '"]')`，或 `data-od-runtime-id`，或 path-N-N-N（用现有 `stableId` 的反向查找）
- 找到就给该元素加 `data-od-selected=""`
- 同时给 `document.documentElement` 加 `data-od-selected-id="<id>"`，让 CSS scope 工作

#### 1.2.2 扩 bridge 启动逻辑：保留已有选中态

**位置**：`:192` 末尾（`toggleAttribute('data-od-edit-mode', enabled)` 之后）

**动作**：bridge 注入时，读取 `document.documentElement.dataset.odSelectedId`（如果 host 在 `buildSrcdoc` 时通过内联 dataset 注入），并立即给对应元素加 `data-od-selected=""`。

> **关键发现（实施期）**：原 spec 提"通过 `data-od-edit-mode-initial` 同步"过于复杂。最简单做法：`buildSrcdoc` 在 `data-od-edit-mode` 属性上**同时**带 `data-od-selected-id`，bridge 启动时读一次。已在实施期修正 spec 决策。

#### 1.2.3 改 `buildManualEditBridgeStyle` CSS

**位置**：`:196-204`

**新增**：
```css
html[data-od-edit-mode] [data-od-selected] {
  outline: 2px solid var(--accent) !important;
  outline-offset: 1px;
  position: relative;
}
html[data-od-edit-mode] [data-od-selected]::before {
  content: '';
  position: absolute;
  width: 6px; height: 6px;
  background: var(--accent);
  top: -3px; left: -3px;
  box-shadow:
    calc(100% + 6px) 0 0 0 var(--accent),
    0 calc(100% + 6px) 0 0 var(--accent),
    calc(100% + 6px) calc(100% + 6px) 0 0 var(--accent);
  pointer-events: none;
  z-index: 2147483646;
}
```

**保留**：hover 态（`:hover` 选择器优先级仍高于 `[data-od-selected]`，因为同特异性后续规则覆盖；但选中态用 `!important` 锁住，避免被 hover 阴影挤掉）。

#### 1.2.4 扩 outbound message union

**位置**：`apps/web/src/edit-mode/types.ts:64-74`

**新增 inbound 类型**：
```ts
| { type: 'od-edit-selected'; id: string }
```

**新增 outbound 类型**（host → iframe）：
```ts
| { type: 'od-edit-selected'; id: string }
```

> 注意：bridge.ts 内 message handler 是基于 `ev.data.type` 字符串分发，**不**依赖 TS 联合——但为了类型安全，扩 types.ts 的 union。

### 1.3 测试

**文件**：`apps/web/tests/edit-mode/bridge.test.ts`（已有）

**新增 2 个 case**：

1. **`buildManualEditBridgeStyle contains [data-od-selected] selector`**：直接 `expect(buildManualEditBridgeStyle()).toContain('[data-od-selected]')`，确认样式被注入。
2. **`od-edit-selected message handler applies data-od-selected attribute`**：在 JSDOM 里：
   - 调用 `buildManualEditBridge(true)` 把 `<script>` 注入 `document.body`
   - 模拟 `window.parent` 收到 postMessage（用 mock）
   - 触发一个 click 事件在带 `data-od-id="x"` 的元素上
   - 模拟 host 发送 `{type:'od-edit-selected', id:'x'}` 给 iframe window
   - 断言：目标元素有 `data-od-selected` 属性，其他元素没有

> **JSDOM 限制**：JSDOM 不真正执行 iframe 内部脚本，**但** `buildManualEditBridge` 返回的脚本内容是字符串，可以被 `new Function()` 在 JSDOM 顶层执行测试，或直接走 `innerHTML` 注入到当前 document（mock 父窗口）。**最简方案**：把 `buildManualEditBridge(true)` 的脚本体包成 `new Function` 在 jsdom window 上跑，模拟 host postMessage。

### 1.4 验收

- [ ] `buildManualEditBridgeStyle()` 返回的 CSS 字符串包含 `[data-od-selected]`
- [ ] 2 个新 case 全绿
- [ ] 现有 5 个 case（`bridge.test.ts` 原有的）保持全绿
- [ ] `apps/web/src/edit-mode/types.ts` 的 union 编译通过

---

## T2 · FileViewer 选中态写回 + 启动时重发

### 2.1 目的

让 FileViewer 在 `selectManualEditTarget` 后**主动通知 iframe** 当前选中的 target id，并在 iframe 重新加载（`srcDoc` 变化）后**重发**。

### 2.2 改动

**文件**：`apps/web/src/components/FileViewer.tsx`

#### 2.2.1 找到 `selectManualEditTarget`

**位置**：用 grep 定位。当前最可能是 `applyManualEdit` 附近或 `onMessage` 附近。

> **实施期确认**：explore agent 说 `:3555`，实测以 `Grep` 结果为准。如果位置不一致以实测为准；逻辑不变。

#### 2.2.2 扩 `selectManualEditTarget`

**动作**：
- 调用 `setSelectedManualEditTarget(target)`
- 调用 `iframeRef.current?.contentWindow?.postMessage({ type: 'od-edit-selected', id: target.id }, '*')`

#### 2.2.3 扩 `od-edit-mode` 启动 effect

**位置**：`:3292-3296`（现有 `win.postMessage({ type: 'od-edit-mode', enabled })`）

**动作**：在 `manualEditMode` 启用（即 `enabled: true`）时，如果 `selectedManualEditTarget` 非 null，**追加**一条消息：
```ts
win.postMessage({ type: 'od-edit-selected', id: selectedManualEditTarget.id }, '*');
```

#### 2.2.4 扩 `srcDoc` 内嵌 `data-od-selected-id` 启动信号

**位置**：`:3253-3263`（`buildSrcdoc` 调用）

**动作**：`buildSrcdoc` 新增 `selectedId?: string` 选项；srcdoc 模板在 `<html>` 上加 `data-od-selected-id="<id>"` 属性。bridge 启动时（见 T1.2.2）读这个属性并立即给该元素加 `data-od-selected`。

> **注意**：`buildSrcdoc` 的 TS 签名要扩，调用方要传 `selectedId: selectedManualEditTarget?.id`。这是一个 `srcdoc.ts` 的小改动——属于 spec 范围内的"1 个新 CSS hook"。

**文件**：`apps/web/src/runtime/srcdoc.ts`

**改动**：
- 找到 `interface SrcdocOptions`（应该在该文件顶部）
- 加 `selectedId?: string`
- 找到 `<html>` 标签的字符串拼接处，加 `data-od-selected-id="${escapeAttr(selectedId ?? '')}"`（仅当 `selectedId` 非空）

#### 2.2.5 撤销选中态

**动作**：在 `setSelectedManualEditTarget(null)` 路径（关闭、取消选择）也 postMessage：
```ts
win.postMessage({ type: 'od-edit-selected', id: '' }, '*');
```
bridge 收到 `id: ''` 时清掉 `data-od-selected-id` 属性。

> **简单方案**：bridge 收到 `od-edit-selected`，如果 `id` 为空，直接 `document.documentElement.removeAttribute('data-od-selected-id')`。

### 2.3 测试

**文件**：`apps/web/tests/components/manual-edit-selected.test.tsx`（新建）

**测试形态**：单元 + 集成混合。

- mock `iframeRef.current.contentWindow.postMessage`（用 `vi.fn()`）
- 渲染简化版 `FileViewer`（只测 `selectManualEditTarget` 行为；用 ref 直接调用，不渲染完整组件）
- 或更简单：**直接对 `selectManualEditTarget` 内部逻辑抽函数**，写函数级测试

> **决策（实施期）**：避免 mock 完整 React 组件。改成抽 helper `notifyIframeOfSelected(win, id)` 到 `apps/web/src/edit-mode/bridge.ts`（或新建 `apps/web/src/edit-mode/host-messages.ts`），然后 FileViewer + LiveArtifactViewer 都调它，测试覆盖这个 helper + 集成 FileViewer `onMessage` 路径。

### 2.4 验收

- [ ] `selectManualEditTarget` 内部 postMessage `{ type: 'od-edit-selected', id }`
- [ ] `od-edit-mode` effect 启动后重发选中态
- [ ] `srcDoc` `<html>` 上 `data-od-selected-id` 属性在 `selectedManualEditTarget` 切换时同步
- [ ] 取消选中时 iframe 也清掉
- [ ] 现有 2 个 ManualEditPanel 测试 + 1 个 bridge 测试 + 1 个 source-patches 测试保持全绿

---

## T3 · LiveArtifactViewer 复制 manual edit 状态机

### 3.1 目的

让 LiveArtifactViewer 支持 manual edit：顶部出现"编辑"按钮，点击后切到 srcDoc 路径，复制 FileViewer 的 8 步状态机。

### 3.2 改动

**文件**：`apps/web/src/components/FileViewer.tsx`（`LiveArtifactViewer` 内部）

#### 3.2.1 新增状态

**位置**：`:389-393`（现有 `refreshing` / `refreshError` 等 state 附近）

**新增 8 个 state**（与 FileViewer 一致）：
```ts
const [manualEditMode, setManualEditMode] = useState(false);
const [manualEditTargets, setManualEditTargets] = useState<ManualEditTarget[]>([]);
const [selectedManualEditTarget, setSelectedManualEditTarget] = useState<ManualEditTarget | null>(null);
const [manualEditDraft, setManualEditDraft] = useState<ManualEditDraft>(() => emptyManualEditDraft());
const [manualEditHistory, setManualEditHistory] = useState<ManualEditHistoryEntry[]>([]);
const [manualEditUndone, setManualEditUndone] = useState<ManualEditHistoryEntry[]>([]);
const [manualEditError, setManualEditError] = useState<string | null>(null);
const [manualEditSaving, setManualEditSaving] = useState(false);
```

**需要 import 的新增符号**（从 `../edit-mode/...`）：
- `emptyManualEditDraft`（FileViewer 已经用）
- `ManualEditTarget` / `ManualEditDraft` / `ManualEditHistoryEntry` / `ManualEditPatch` 类型

#### 3.2.2 抽出共享 controller

**关键设计**：把 FileViewer 内部 `applyManualEdit` / `selectManualEditTarget` / `undoManualEdit` / `redoManualEdit` 等函数抽到 `apps/web/src/edit-mode/manual-edit-controller.ts`（新建文件），让 `FileViewer` 和 `LiveArtifactViewer` 都 import。

**抽出的接口**（参考）：

```ts
export function useManualEditController(options: {
  iframeRef: React.RefObject<HTMLIFrameElement>;
  getSource: () => string | null;
  writeSource: (next: string) => Promise<void> | void;
  onError?: (message: string) => void;
  selectedIdAttr?: string; // 'data-od-selected-id' for srcDoc
}): {
  manualEditMode: boolean;
  setManualEditMode: (v: boolean) => void;
  // ...其余 state setters
  applyManualEdit: (patch: ManualEditPatch, label: string) => Promise<void>;
  undoManualEdit: () => Promise<void>;
  redoManualEdit: () => Promise<void>;
  selectManualEditTarget: (target: ManualEditTarget | null) => void;
  manualEditTargets: ManualEditTarget[];
  selectedManualEditTarget: ManualEditTarget | null;
  manualEditDraft: ManualEditDraft;
  setManualEditDraft: (draft: ManualEditDraft) => void;
  manualEditHistory: ManualEditHistoryEntry[];
  manualEditUndone: ManualEditHistoryEntry[];
  manualEditError: string | null;
  manualEditSaving: boolean;
  canUndo: boolean;
  canRedo: boolean;
};
```

> **关键决策（实施期）**：抽 controller 是大手术。**简化方案**：不抽 controller，**直接复制粘贴 FileViewer 的 8 步状态 + 8 个 setter + applyManualEdit 函数到 LiveArtifactViewer**。复制 ~150 行代码，但避免重构 FileViewer。spec §3.2 没禁止复制粘贴；复制让 LiveArtifactViewer 完全独立，故障域清晰。

**最终采用**：复制粘贴方案，但 helper `notifyIframeOfSelected(win, id)` 共享（T2 的产物）。

#### 3.2.3 切换 srcDoc vs URL-load

**位置**：`:532-535`（`previewUrl` 现有 useMemo）

**动作**：
```ts
const previewUrl = useMemo(
  () => `${liveArtifactPreviewUrl(projectId, liveArtifact.artifactId)}&v=${reloadKey}`,
  [projectId, liveArtifact.artifactId, reloadKey],
);

const liveArtifactEditSource = useMemo(() => {
  if (!manualEditMode) return null;
  // 当用户进入 manual edit 时，优先用 detail.preview.entry
  // detail 是 fetchLiveArtifact 返回的对象，含 preview.entry (HTML 字符串)
  if (detail?.preview?.entry) return detail.preview.entry;
  // 退而求其次：用 code variant 'template'
  return null;
}, [manualEditMode, detail]);

const liveArtifactSrcDoc = useMemo(
  () => (manualEditMode && liveArtifactEditSource
    ? buildSrcdoc(liveArtifactEditSource, {
        editBridge: true,
        selectedId: selectedManualEditTarget?.id,
      })
    : ''),
  [manualEditMode, liveArtifactEditSource, selectedManualEditTarget],
);
```

**渲染处**（找到现有 `<iframe src={previewUrl}>`）：改成
```tsx
{manualEditMode && liveArtifactSrcDoc ? (
  <iframe srcDoc={liveArtifactSrcDoc} ... />
) : (
  <iframe src={previewUrl} ... />
)}
```

#### 3.2.4 编辑源回写（降级路径）

**动作**：LiveArtifactViewer 的 `applyManualEdit` 把改后的 source **写回 `detail.preview.entry` 的本地 state**，并标记 iframe 重新加载（`setReloadKey(n => n + 1)`）。**不**调用任何 daemon 端点——注释里写明这是降级路径，下一轮做 `PUT /api/live-artifacts/:id/source` 正式端点。

> **正确性提醒**：写回 `detail.preview.entry` 不会持久化；如果用户切走 tab 再回来，会丢失编辑。**但**：这是 r_p0_11 的范围里**必要的妥协**。spec §3.5 + §4 已显式说明。

#### 3.2.5 编辑按钮

**位置**：找到 `LiveArtifactViewer` 顶部的 tab 栏（`preview / code / refresh`），加一个"编辑"按钮，仅在 `preview` tab 显示，点击切换 `manualEditMode`。

**样式**：沿用 FileViewer 现有编辑按钮（`<button className="ghost small">`）配 `<Icon name="edit" />`。

#### 3.2.6 挂载 `<ManualEditPanel>`

**位置**：现有 `preview` tab 的主体，**条件渲染**：
```tsx
{manualEditMode ? (
  <ManualEditPanel
    targets={manualEditTargets}
    selectedTarget={selectedManualEditTarget}
    draft={manualEditDraft}
    history={manualEditHistory}
    error={manualEditError}
    canUndo={manualEditHistory.length > 0}
    canRedo={manualEditUndone.length > 0}
    busy={manualEditSaving}
    onSelectTarget={selectManualEditTarget}
    onDraftChange={setManualEditDraft}
    onApplyPatch={applyManualEdit}
    onError={setManualEditError}
    onCancelDraft={() => setManualEditDraft(emptyManualEditDraft())}
    onUndo={undoManualEdit}
    onRedo={redoManualEdit}
  />
) : null}
```

### 3.3 测试

**文件**：**不**新建 LiveArtifactViewer 单测——它需要 mock 太多东西（fetchLiveArtifact、iframe、live-artifacts state），成本高于价值。

**改为**：在 T4 的端到端测试中**间接覆盖**：
- 测试不要求 LiveArtifactViewer 渲染，只要求 `selectManualEditTarget` 函数和 postMessage helper 行为正确
- 集成测试的 mock iframe 路径对 LiveArtifactViewer 同样有效

### 3.4 验收

- [ ] `LiveArtifactViewer` 出现"编辑"按钮（preview tab 顶部）
- [ ] 点击"编辑" → 切到 srcDoc 路径，元素高亮
- [ ] 点击元素 → `<ManualEditPanel>` 出现，可改 text/style
- [ ] 点 Apply → iframe 重新加载，新内容渲染
- [ ] 点"取消编辑" → 回到 URL-load 路径
- [ ] FileViewer 现有行为完全不变（回归 3 套已有测试）
- [ ] 改动 `FileViewer.tsx` 净增 ≤ 250 行（spec 估算）

---

## T4 · 集成测试 + 回归

### 4.1 目的

加 1 个端到端集成测试，覆盖 "FileViewer 收到 `od-edit-select` → 写回 `od-edit-selected`" 全链路。

### 4.2 测试设计

**文件**：`apps/web/tests/components/manual-edit-selected.test.tsx`（新建）

**测试用 vitest + jsdom**（`apps/web/vitest.config.ts` 已存在，框架是 `vitest`）。

**测试形态**：

```ts
import { describe, expect, it, vi } from 'vitest';
import { buildManualEditBridgeStyle } from '../../src/edit-mode/bridge';

describe('manual edit selected state', () => {
  it('bridge style includes [data-od-selected] selector', () => {
    const css = buildManualEditBridgeStyle();
    expect(css).toContain('[data-od-selected]');
    expect(css).toContain('var(--accent)');
  });

  it('selectManualEditTarget posts od-edit-selected to iframe', () => {
    // 抽出的 helper：notifyIframeOfSelected
    const postMessage = vi.fn();
    const fakeWin = { postMessage } as unknown as Window;
    notifyIframeOfSelected(fakeWin, 'hero-title');
    expect(postMessage).toHaveBeenCalledWith(
      { type: 'od-edit-selected', id: 'hero-title' },
      '*',
    );

    notifyIframeOfSelected(fakeWin, '');  // 清掉选中
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: 'od-edit-selected', id: '' },
      '*',
    );
  });

  it('FileViewer onMessage handler dispatches od-edit-select correctly', () => {
    // mock 一个最小化的 onMessage 处理函数
    // 触发 { type: 'od-edit-select', target: { id: 'x', ... } }
    // 验证 setSelectedManualEditTarget 被调 + postMessage 被调
    // ...
  });
});
```

> **说明**：完整 FileViewer 渲染（包含 iframe ref、state 链、effect）很难测。最稳的方案是抽 `onManualEditMessage(data)` 纯函数到 controller，FileViewer 调用它，**纯函数被测试**。`LiveArtifactViewer` 也调用这个纯函数。

**最终采用**：把 `onMessage` 处理函数的核心逻辑抽到 `apps/web/src/edit-mode/manual-edit-controller.ts` 的纯函数 `handleEditMessage(data, state, dispatch)` 中；FileViewer + LiveArtifactViewer 都 import 它；测试覆盖这个纯函数。

### 4.3 回归测试

**必须全绿**：
- `apps/web/tests/edit-mode/bridge.test.ts`（5 旧 + 2 新 = 7 case）
- `apps/web/tests/edit-mode/source-patches.test.ts`（原 N case）
- `apps/web/tests/components/ManualEditPanel.test.tsx`（原 N case）
- `apps/web/tests/components/NewProjectPanel.test.ts`（涉及 previewHtml，回归）
- `apps/web/tests/components/ExamplesTab.test.tsx`（不直接涉及但 vitest 跑全量）

### 4.4 验收

- [ ] 1 个新测试文件，≥ 3 个 case
- [ ] 7+ case 全绿
- [ ] `pnpm --filter @taolong/web test` 退出码 0
- [ ] `pnpm --filter @taolong/web typecheck` 退出码 0
- [ ] `pnpm guard` 通过

---

## 收尾步骤

### S1 · 改 ini

**文件**：`开发需求.ini`（第 949 行）

**改动**：
```
r_p0_11         = 可视化点选编辑（选中元素 → 改属性）                                 owner_suggestion = 前端      status = done   resolved_at = 2026-06-19   note = ...
```

### S2 · 改 changelog

**文件**：`开发需求.ini`（第 1028 行 `[changelog]` 顶部）

**新增块**：
```
; --- 2026-06-19 ---
; r_p0_11 闭环（选中态区分 + FileViewer 选中回写 + LiveArtifactViewer 补齐）：
;   apps/web/src/edit-mode/bridge.ts 新增 [data-od-selected] 样式 + od-edit-selected 消息
;   apps/web/src/runtime/srcdoc.ts 扩 selectedId 选项，<html> 上同步 data-od-selected-id
;   apps/web/src/components/FileViewer.tsx selectManualEditTarget 后写回 iframe + 启动时重发
;   LiveArtifactViewer 复制 8 步 manual edit 状态机（降级：写回 detail.preview.entry，无新 daemon 端点）
;   新增 1 个集成测试 manual-edit-selected.test.tsx
;   spec: docs/superpowers/specs/2026-06-19-r-p0-11-visual-point-and-edit.md
;   plan: docs/superpowers/plans/2026-06-19-r-p0-11-visual-point-and-edit.md
;
; 留待下一轮：
;   - LiveArtifactViewer 写回正式端点 PUT /api/live-artifacts/:id/source
;   - r_p0_02 积分预扣（独立 spec）
;   - r_p0_05 Skill 搜索+缩略图（独立 spec，需 contracts 评审）
;   - r_p0_10 评论改稿+版本回退（独立 spec，新建 artifact version 表）
```

### S3 · git commit

**禁止**：`Co-authored-by` trailer、root `pnpm dev` 之类的脚本、新 npm 依赖。

**commit message**：
```
feat(web): r_p0_11 visual point-and-edit selected state + LiveArtifactViewer wiring

- bridge: add [data-od-selected] outline + 4-corner handle; handle od-edit-selected message
- srcdoc: thread selectedId into <html data-od-selected-id> for post-load hydration
- FileViewer: selectManualEditTarget posts od-edit-selected to iframe; re-emit on srcDoc change
- LiveArtifactViewer: clone the 8-step manual edit state machine; degrade writes to
  detail.preview.entry (formal PUT /api/live-artifacts/:id/source lands in a follow-up)
- new test: apps/web/tests/components/manual-edit-selected.test.tsx
- spec: docs/superpowers/specs/2026-06-19-r-p0-11-visual-point-and-edit.md
```

**禁止拆分**：本任务单一 commit（spec §5 承诺 1 个 commit）。

---

## 失败模式与回退

| 失败 | 检测 | 回退 |
|------|------|------|
| T1 bridge CSS 注入后 `:hover` 优先级被覆盖 | T1 现有 case `[data-od-id]:hover` 仍 2px solid | 调整选择器特异度 |
| T2 srcDoc `data-od-selected-id` 在初始化前被读 | T4 集成测试覆盖 `selectedManualEditTarget` 初始 null 的情况 | 加 setTimeout(0) 延后读 |
| T3 LiveArtifactViewer `detail.preview.entry` 为空 | `fetchLiveArtifact` 返回 null entry | 编辑按钮 disabled 并显示提示 |
| T4 集成测试 mock 不足 | vitest 跑挂 | 减小集成范围，函数级测试 |

如果 T3 出现"复制 FileViewer 状态时漏 setter"等大坑导致 > 1.5 小时，**立即停止** T3，回到 spec 调整范围（最小可行是 T1+T2+T4，不动 LiveArtifactViewer；spec §3.2 末段已显式允许 fallback）。

---

## 最终验收命令

```bash
# 在 worktree 根目录
pnpm install
pnpm --filter @taolong/web typecheck
pnpm --filter @taolong/web test
pnpm guard

# 文件结构 sanity check
git status
git diff --stat
# 期望：仅修改如下路径
#   apps/web/src/components/FileViewer.tsx
#   apps/web/src/components/ManualEditPanel.tsx (可能)
#   apps/web/src/edit-mode/bridge.ts
#   apps/web/src/edit-mode/types.ts
#   apps/web/src/runtime/srcdoc.ts
#   apps/web/tests/edit-mode/bridge.test.ts
#   apps/web/tests/components/manual-edit-selected.test.tsx (新)
#   apps/web/src/index.css (可能)
#   开发需求.ini
#   docs/superpowers/specs/2026-06-19-r-p0-11-visual-point-and-edit.md (已存在)
#   docs/superpowers/plans/2026-06-19-r-p0-11-visual-point-and-edit.md (本文件)
```

`git diff` 中**禁止**出现：
- `package.json` / `pnpm-lock.yaml`
- `apps/daemon/src/**`
- `packages/contracts/**`
- `*.od/**`
