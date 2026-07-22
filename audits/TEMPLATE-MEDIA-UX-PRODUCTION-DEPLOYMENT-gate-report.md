# 模板媒体与中文体验：生产部署 Gate Report

日期：2026-07-22  
候选源码：`0696044`  
候选镜像：`vanjayak/taolong:template-media-0696044-20260722T121901Z`  
镜像清单：`sha256:c269104ba6e4a2cae04a751c1d373fbf744f68eec7ce55a879e5ae9f9e711c35`

## 发布事实

- 本地 Docker 归档 `501,327,872` bytes 的 SHA-256 与远端 `/tmp` 归档一致：`59c8902a9ae9d1899f9abb40e6b1fea621399053e3ba56d31bcb58484411bdc4`。
- 生产仅执行 `docker-compose up -d --no-deps --force-recreate taolong`。
- 生产容器已确认：候选镜像、`running`、`healthy`、重启次数 `0`。
- 发布后发现图片 URL 被 Nginx 静态扩展名规则返回 404；已备份原配置，增加 `location ^~ /template-media/` 反代并以 `nginx -t` 后热加载。此改动不涉及 Nginx 重启或应用重建。

## 生产证据

| 检查 | 结果 |
| --- | --- |
| `/api/health` | 200 |
| `/projects` | 200，0 redirects |
| 匿名 `/api/projects` 与 `/api/templates` | 401，鉴权边界保留 |
| 音乐 WAV | 206、`audio/wav`、`Content-Range: bytes 0-63/176444`、immutable 缓存 |
| 图片模板预览 | 200、`image/jpeg`、440,846 bytes、immutable 缓存 |
| 视频模板预览 | 206、`video/mp4`、`Content-Range: bytes 0-63/10341176`、immutable 缓存 |
| 应用短时严重日志 | 0（fatal/panic/unhandled/EADDRINUSE/OOM） |
| `nginx -t` | 通过 |

## 未覆盖项

- `/api/templates` 的内置模板列表要求登录。生产浏览器自动化连接超时，未读取会话、未新增账号或数据库数据；该接口的合并逻辑和路由在本地集成测试已通过。
- 本次未发起任何付费模型生成请求。

## 结论

**CONDITIONAL GO（P0=0，P1=1）**。

独立只读复审确认媒体、健康、容器稳定性、Nginx 路由修复及本地集成证据均通过。唯一 P1 是生产登录态模板列表尚未完成：当前浏览器桥两次只读连接超时，因而尚不能从生产 UI 独立证明“3 个内置模板与用户私有模板合并显示、跨用户隔离、内置模板删除返回 403”。未读取会话、未创建项目、未修改数据库。

这不阻断本次发布的运行态：服务健康、同源图片/视频/音乐均已公网复测。后续在可用的既有登录浏览器中补一条只读模板列表验证即可升为 GO。
