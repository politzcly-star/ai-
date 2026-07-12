# M4 本地客户演示脚本

本脚本只用于本地、脱敏项目的演示。不得粘贴真实客户材料、凭据或生产 URL；本地 deterministic fixture 不会调用 provider。

## 1. 从主题到可下载 PPTX

1. 进入一个 deck 项目，确认可见 **PPT Studio / 审阅台**。
2. 输入一段可公开的简报，例如“为新产品发布准备 8 页中文路演稿，强调市场机会和落地路径”，点击“开始设计”。
3. 展示进度从“已创建”到“解析简报、规划大纲、编排页面、渲染演示、质量检查、保存文件、已完成”。
4. 完成后展示左侧缩略页、右侧预览和下载 PPTX 链接；下载仅是本地验收文件，不宣称已在 PowerPoint/WPS 打开。

预期：界面只显示 workflow 进度，不显示 prompt、审计事件或 token 成本。

## 2. 取消与失败恢复

1. 开始一份本地演示简报，在状态为“进行中”时点击“取消本次运行”。
2. 展示最终状态“已取消”及“重试”按钮，确认没有把取消显示为已完成。
3. 如要展示失败，使用受控测试环境的失败 fixture（禁止真实 provider），展示“未完成”和重试入口。
4. 断开 SSE 或刷新页面后，先等待 Studio 重读服务器 run 状态；不可口述为成功或伪造完成文件。

预期：取消、失败、流失连接均不产生虚构的已完成结果。

## 3. 预览与单页修订

1. 对已完成的本地 deck，点击一张非封面缩略页。
2. 在“页级修订”输入“把本页改为三栏对比，并压缩正文”，点击“应用到当前页”。
3. 展示当前页预览更新、版本记录新增，且其他缩略页仍在。
4. 说明一次页级修订按既有整套 PPT 计费规则处理；演示环境不展示真实计费或账户余额。

预期：只选择的页被修订，版本记录可定位当前版本。

## 4. 历史版本回滚

1. 在“版本记录”选择早期版本，点击“回滚到此版”。
2. 展示产生新的当前版本，而非覆盖或删除历史版本。
3. 确认回滚不触发新的生成或额外扣费。

预期：版本历史保留，当前版本指向回滚后的快照。

## 5. 本地验收工件说明

运行 `corepack pnpm exec tsx evals/ppt-agent/run-m4-local-acceptance.ts` 后，工件位于 `evals/ppt-agent/.artifacts/m4-local-acceptance/<timestamp>/`。每个 fixture 有 `.pptx` 和 `-preview.html`：它们证明本地结构和预览非空，不替代人工 PowerPoint/WPS 打开验收。

## 6. 浏览器截图 smoke 的环境边界

本机可找到 Microsoft Edge 可执行文件：`C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe`。这只证明浏览器二进制存在，**不**构成已完成的浏览器自动化或截图验收。

M4 的 `run-preview-screenshot-smoke.mjs` 只接受 Playwright/Chromium；在本 worktree 根目录中无法解析 `playwright` 或 `playwright-chromium`，因此该截图 smoke 在本次本地验收中明确跳过。不得为此安装新依赖、下载浏览器二进制，或把 Edge 手工打开当作自动化截图证据。

daemon 的既有 `puppeteer` 依赖属于 PDF 导出实现，M4 没有获准把它改作 Edge 自动化 runner，也没有运行其浏览器启动路径；它不能替代本次缺失的 Playwright 截图证据。补偿证据为 `run-m4-local-acceptance.ts` 写出的每个 `-preview.html`、PPTX ZIP/XML 结构检查，以及已有 Web/daemon 定向测试。若以后提供已配置的 CI/browser-test runner，可在不改依赖清单的前提下重跑截图脚本并单独记录结果。
