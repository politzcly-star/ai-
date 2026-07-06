# Docker 部署说明

## 概述

本项目使用 Docker 容器化部署，包含自动构建和手动部署两种方式。

## 架构

```
ai.taolong.com
    │
    ├── Nginx (反向代理)
    │       │
    │       └── Docker Container (taolong:dev)
    │               │
    │               ├── Next.js SSR (端口 3000)
    │               │
    │               └── Daemon API 服务 (端口 7456)
```

## 快速开始

### 1. 本地构建和部署

```bash
cd /www/wwwroot/ai.taolong.com
./deploy/deploy-docker.sh
```

### 2. 检查状态

```bash
# 查看容器状态
docker ps | grep taolong

# 查看日志
docker logs taolong --tail 50

# 测试 API
curl http://127.0.0.1:7456/api/health
```

## 部署选项

```bash
# 强制重建（忽略 git 变化）
./deploy/deploy-docker.sh --force

# 构建但不重启容器
./deploy/deploy-docker.sh --noupdate
```

## GitHub Actions CI/CD

### 设置 Secrets

在 GitHub 仓库设置以下 Secrets：

| Secret | 说明 | 示例 |
|--------|------|------|
| `ALIYUN_REGISTRY_USERNAME` | 阿里云 registry 用户名 | your-username |
| `ALIYUN_REGISTRY_ACCESS_KEY` | 阿里云 access key | xxxxxxxx |
| `DEPLOY_HOST` | 部署服务器 IP | 1.2.3.4 |
| `DEPLOY_USER` | SSH 用户名 | root |
| `DEPLOY_SSH_KEY` | SSH 私钥 | -----BEGIN RSA... |
| `CI_HTTP_PROXY` | HTTP 代理 (可选) | http://proxy:8080 |
| `CI_HTTPS_PROXY` | HTTPS 代理 (可选) | http://proxy:8080 |

### 触发构建

1. **自动构建**: 推送到 `main` 分支的以下目录有变更时自动触发：
   - `apps/daemon/**`
   - `apps/web/**`
   - `packages/**`
   - `deploy/Dockerfile`

2. **手动构建**: 在 GitHub Actions 页面手动运行 `Build & Deploy Docker Image` workflow

## Docker Compose

```yaml
# 关键配置
services:
  taolong:
    image: taolong:dev
    ports:
      - "127.0.0.1:7456:7456"
    volumes:
      # 前端静态文件（热更新）
      - /www/wwwroot/ai.taolong.com/apps/web/out:/app/apps/web/out:ro
      # 数据持久化
      - taolong_open_design_data:/data/.od
    mem_limit: 384m
```

## 故障排除

### 容器无法启动

```bash
# 查看详细日志
docker logs taolong

# 检查端口占用
netstat -tlnp | grep 7456
```

### API 返回 404/500

```bash
# 检查 API 路由是否注册
docker exec taolong grep "buildPointsRouter" /app/apps/daemon/dist/server.js

# 检查路由文件
docker exec taolong cat /app/apps/daemon/dist/auth-routes.js | grep -A 5 "buildPointsRouter"
```

### 前端静态文件更新后未生效

```bash
# 确保容器内文件是最新的
docker exec taolong ls -la /app/apps/web/out/index.html

# 重启容器
docker restart taolong
```

## 镜像仓库

- 阿里云镜像: `registry.cn-beijing.aliyuncs.com/taolong/open-design`
- 本地镜像: `taolong:dev`

## 维护

### 清理未使用的镜像

```bash
docker image prune -f
docker system prune -f
```

### 更新数据目录权限

```bash
docker exec taolong chown -R taolong:taolong /data/.od
```
