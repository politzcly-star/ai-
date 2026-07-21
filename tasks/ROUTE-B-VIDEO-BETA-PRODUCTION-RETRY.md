# Route B Video Beta 生产部署重试与真实验收 Task Packet

Task ID: `ROUTE-B-VIDEO-BETA-PRODUCTION-RETRY`
Status: **FROZEN — Human GO received 2026-07-21**
Goal: 从已修复并冻结的源码完成一次受控 `taolong`-only 生产发布，并以恰好一次 5 秒真实 xAI 视频生成完成可审计验收；若任一冻结条件触发，精确回滚到发布前镜像行。
S-level and route: **S4**；预检与候选构建 → `taolong` 单容器发布 → 运行态/入口验收 → 一次真实 Provider 调用 → 独立 Luna 只读复审 → Gate Report。
Acceptance: 候选镜像 tag 含 `video-4ebf35d` 与 UTC 时间；仅替换生产 compose 的 `taolong` image 行并仅重建 `taolong`；候选运行 healthy/restart=0、health 200、projects 200、未认证 projects API 401、Nginx 优先级不变、served bundle 正确且无持续严重日志；桌面与 390×844 均符合七入口公开顺序及隐藏项；Video Beta 仅 `xAI/grok-imagine-video` 文生 720p、5/10/15 秒、USD $0.35/$0.70/$1.05 且积分另行说明；唯一永久保留的 `[验收] Video Beta 5s <UTC>` 项目完成 queued→running→succeeded，恰好一个任务和 Provider request_id、一笔积分扣费，得到可内播/下载的非零 `video/mp4` MP4。
Non-goals: 多 Provider/模型、图生视频、首尾帧、音频、编辑、延长、模板、公开链接；Nginx、数据库内容/schema、Provider 配置/密钥、积分价格、其他容器的修改；push、PR、删除任意项目/镜像/归档/备份/worktree/用户数据。
Compatibility: 网页仍映射 prototype，图片仍映射 `gpt-image-2`，不新建这两类项目；既有网页/PPT/PNG/Dashboard/Word/projects/FileViewer/认证媒体行为保持；历史首发 NO-GO `b2f3b83` 永远保留其原结论。
Authorization boundary: 允许候选构建、传输/加载、只编辑 compose 的 `taolong` image 行、只重建 `taolong`、已有已登录专用浏览器的正常操作、恰好一次最多 $0.35 的真实 5 秒 xAI 调用、docs-only 本地提交。若 registry 非交互认证失败，只允许 docker save + SHA-256 + SCP/SFTP + 远端校验 + docker load/tag 的后备路径。
Assumptions: 发布前运行镜像、健康状态与上次记录相同，但每项必须重新只读核验；持久化 request_id 可安全轮询但重启在途任务仅失败/退款一次、不得重发 Provider；全局 pnpm 11 与仓库 Corepack pnpm 10 不等价时，以 Corepack pnpm 10 为准。
Dirty baseline: `D:\taolong-ai-worktrees\ppt-clean-geometric`，`feature/ppt-clean-geometric`，HEAD `4ebf35da50a317d2f6c037eeddc3d85240e2e2ec`，Packet 创建前 `git status --short` 为空；仅本 Packet 和最终 Gate Report 是预期 docs delta。
Exact allowed reads/changes: 读取任务列举的 Packet/Gate、Route B maturity、Word/Dashboard/PWA Gate、部署 compose/Dockerfile 和历史发布/回滚证据；运行相关 tests/typecheck/build/diff-check；以安全元数据核验生产运行态；新增本 Packet、Gate Report 和必要的仅文档更新；只按授权进行发布、回滚或唯一真实验收。
Forbidden actions: 读取、输出、复制或提交 secrets、`.env`、token、cookie、密码、私钥；未知 dirty 的 overwrite/stash/reset/checkout/cleanup；第二次 Provider 调用或自动付费重试；全栈 down；任何未授权远程写入。
Native verification: 视频恢复/退款/去重、deploy fixture、sidecar 契约、Web/Daemon TypeScript、build、视频/入口/旧模块聚焦测试、`git diff --check`；生产健康/路由/日志/镜像和浏览器桌面+390×844 证据；一次真实 MP4 与积分/去重证据。
Independent review requirement: 发布及验收后由独立 `luna_verifier` 只读复审源码身份、候选/运行镜像、恢复退款、入口、唯一真实调用、MP4、计费、旧模块、运行态和回滚边界；P0/P1=0 才可 PASS。
Stop conditions: 候选服务不 healthy、restart 持续大于 0、health/登录/projects/主 API 不可用、served bundle 或七入口/PWA/映射错误、重复项目/任务/request/扣费或退款、无真实可播放下载 MP4/伪成功/系统性 Provider 失败、旧模块关键回归、持续严重日志；触发即精确恢复发布前 image 行并仅重建 `taolong`。外部安全观测无法闭合而候选无故障时为 PENDING。
Gate Report path: `audits/ROUTE-B-VIDEO-BETA-PRODUCTION-RETRY-gate-report.md`
