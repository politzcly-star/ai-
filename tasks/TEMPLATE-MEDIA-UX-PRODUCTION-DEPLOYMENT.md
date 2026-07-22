# 模板媒体与中文体验：生产部署任务包

## 范围

- 候选源码：`0696044 feat(templates): localize media and add starter projects`
- 生产服务：仅 `taolong`；不迁移数据库、不重建其他 Compose 服务。
- 配套路由：`/template-media/` 必须优先反代至 `127.0.0.1:7456`，避免图片/视频扩展名被 Nginx 静态规则截获。

## 验收

1. 容器使用候选镜像并处于 `running/healthy/0`。
2. `/api/health`、`/projects`、匿名鉴权边界正常。
3. 本地音乐、图片及视频模板素材均通过公网同源路径访问，保留正确 MIME、缓存和 Range 语义。
4. Nginx 配置检查通过，短时严重运行日志为空。

## 回滚

- Compose 备份：生产 `deploy/backups/template-media-0696044-20260722T121901Z/docker-compose.yml`。
- 前一镜像：`vanjayak/taolong:happyhorse-1af5a15-20260722T151500Z`。
- Nginx 备份：`/www/server/panel/vhost/nginx/ai.taolong.com.conf.template-media-20260722-123400.bak`。
- 回滚动作仅恢复上述配置并重新创建 `taolong`，随后执行 `nginx -t` 和热加载；不执行整栈停止。
