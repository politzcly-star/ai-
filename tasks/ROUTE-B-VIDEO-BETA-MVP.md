# Route B — 单 Provider 视频 Beta MVP Task Packet

Task ID: ROUTE-B-VIDEO-BETA-MVP
Status: FROZEN — Human GO received 2026-07-21
Goal: 在模块化单体内交付并本地验收一个诚实的单 Provider、单真实模型视频 Beta 最小闭环。
S-level and route: S4；正式 Task Packet → scoped implementation → project-native checks → independent read-only review → Gate Report。
Acceptance: 注册表公开顺序为网页/应用原型、PPT、从模板创建、GPT Image 2 图片、仪表盘 Beta、Word 文档、视频 Beta；仅展示经官方一手文档和源码共同证实的单 Provider/模型及其必要参数、预计成本依据；独立项目/任务、可恢复 queued/running/succeeded/failed 状态机、有界轮询与超时；仅真实非零视频产物可预览下载；失败无伪产物；保留旧视频项目兼容；扣费/退款幂等且刷新/轮询不重复操作；聚焦回归不破坏 Dashboard、Word、PPT、图片、网页。
Non-goals: 多 Provider/模型、图生视频、参考图/首尾帧、音频、编辑/延长、模板、高级参数、质量优化、公开链接、TTS、意图路由、微服务/队列/Redis/PostgreSQL、无关重构。
Compatibility: 现存 video 项目继续可读；现存 PPT、image、web、Dashboard、Word 路径保持行为兼容。
Authorization boundary: 允许本 worktree 内任务范围源代码、测试、文档及本地提交；只可 fake/mock/fixture 验证；禁止读取/输出/提交 secrets，禁止真实 Provider 调用、付费生成、部署、生产/数据库变更、push/PR、删除历史数据或 worktree。
Assumptions: Provider/模型、参数、计价、异步协议必须以现有真正源码接通链路和 Provider 官方一手文档交叉证明；xAI official sources are https://docs.x.ai/developers/model-capabilities/video/generation, https://docs.x.ai/developers/models/grok-imagine-video, and https://docs.x.ai/developers/rest-api-reference/inference/videos; 若无法证明，Gate NO-GO。
Dirty baseline: 2026-07-21，`feature/ppt-clean-geometric`，HEAD `e1b49d9423de395707b91442895c1b8826f6a338`，`git status --short --branch` 仅输出分支名（clean）。
Exact allowed reads/changes: 读取本仓库控制文件、现有 media/project/task/file/billing/refund 源码与测试及官方 Provider 文档；新增或修改 video 模块、共享必要合同/挂载、相关测试、`docs/INDEX.md`、`docs/route-b-capability-maturity.md`、本 Packet 和 Gate Report。
Forbidden actions: 覆盖/stash/reset/checkout/清理未知改动；真实付费请求；部署；生产改动；秘密访问或泄露；无关模块重构。
Native verification: TypeScript/构建、项目原生 focused tests、UI 在桌面和 390×844 的基础可用性证据、必要时全量测试；fixture 不得声称真实 Provider 证据。
Independent review requirement: 实现后由独立 luna_verifier 进行只读复审；P0/P1=0 且 Luna GO 才可 Gate PASS。
Stop conditions: Provider/真实模型或计价/异步协议不可证明；扣费退款不安全；伪成功/重复付费风险；兼容或回归破坏；三次同一具体修复仍无法通过。
Gate Report path: `audits/ROUTE-B-VIDEO-BETA-MVP-gate-report.md`

## Static public-entry naming increment (2026-07-21)

Authorized S1 follow-up on commit `585d98f`: public creation labels change
only from 网页/应用原型 to 网页 and GPT Image 2 图片 to 图片 (English: Web and
Image), including matching form titles and focused tests. Registry IDs,
project kinds, intents, skills, execution carriers, provider/model contracts,
artifacts, routes, old-project display names, billing, and Video Beta behavior
remain frozen. This is local-only, not a deployment or Provider-run claim.
