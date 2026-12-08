# AstraNote 故障排查

## 先检查基础状态

```powershell
docker compose ps
docker compose logs --tail 200 astranote
Invoke-RestMethod http://localhost:3000/api/health
```

健康结果：

```json
{
  "ok": true,
  "database": "up",
  "collaboration": "up"
}
```

`database` 表示 SQLite 可访问，`collaboration` 表示 Hocuspocus 服务在运行。

## 手机能打开页面但不同步

### 确认访问地址

手机上不能访问 `localhost:3000`，因为它指向手机自身。

Docker 和本地 Node 默认只监听 `127.0.0.1`。确认 `.env` 中已设置：

```dotenv
HOST=0.0.0.0
```

并执行：

```powershell
docker compose up -d --force-recreate
```

正确格式：

```text
http://<电脑局域网IP>:3000
```

### 确认 WebSocket 地址

页面为：

```text
http://192.168.1.32:3000
```

浏览器会自动使用：

```text
ws://192.168.1.32:1234
```

### 查看 Origin 拒绝

```powershell
docker compose logs --tail 200 astranote
```

如果出现：

```text
Connection origin is not allowed
```

检查页面和 WebSocket 主机名是否一致。AstraNote 自动允许同主机 Origin；不同主机时
必须在 `.env` 中设置：

```dotenv
ALLOWED_ORIGINS=http://notes.example.com
```

重建容器：

```powershell
docker compose up -d --force-recreate
```

### 检查 1234 端口

页面能打开但 WebSocket 不能连接，通常是 `1234/tcp` 被防火墙拦截。

```powershell
Test-NetConnection <电脑局域网IP> -Port 1234
```

在可信局域网中允许入站连接：

```powershell
New-NetFirewallRule `
  -DisplayName "AstraNote Collaboration" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 1234 `
  -Action Allow
```

## 页面显示“等待打开笔记”

这是未选择任何笔记时的正常状态。打开或新建笔记后，状态才会变为连接中、已同步或
离线。

如果已经选中笔记但仍显示“等待打开笔记”，确认页面已加载最新构建，并检查
`selectedNote` 是否成功加载。

## 新建笔记后旧笔记消失

该问题已修复。新建笔记现在会插入列表顶部，而不是替换列表。若仍出现：

1. `docker compose up -d --build --force-recreate`
2. 手机和电脑强制刷新页面
3. 检查是否运行了旧镜像 `astranote:latest`

```powershell
docker compose ps
docker images astranote
```

## 数据目录为空或笔记丢失

检查挂载：

```powershell
docker inspect astranote-astranote-1 `
  --format "{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}"
```

期望：

```text
E:\project\AstraNote\data -> /app/data
```

检查容器环境：

```powershell
docker inspect astranote-astranote-1 --format "{{json .Config.Env}}"
```

默认应为：

```text
DATABASE_PATH=./data/astranote.db
```

如果修改了 `DATABASE_PATH`，必须确保新路径仍位于挂载的 `/app/data` 下，否则数据
不会写回项目目录。

## `.env` 修改后没有生效

执行：

```powershell
docker compose config
docker compose up -d --force-recreate
```

`docker compose restart` 不会重新解析 Compose 文件中的环境变量。

优先级：

```text
PowerShell 环境变量 > .env > Compose 默认值
```

## 端口被占用

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3000,1234
```

在 `.env` 中同时修改：

```dotenv
PORT=3100
COLLAB_PORT=1340
```

然后重建：

```powershell
docker compose up -d --force-recreate
```

手机访问地址也需同步改为新端口。

## `better-sqlite3` 构建失败

典型错误：

```text
Could not find any Python installation
node-gyp rebuild
```

本地开发需要 Python 和 C++ 编译工具链。Dockerfile 已临时安装并清理 `python3`、
`make` 和 `g++`，正常情况下无需宿主机提供这些工具。

## Docker Hub 拉取失败

典型错误：

```text
failed to authorize
connectex: A connection attempt failed
```

确认 Docker Desktop 已应用网络代理，然后重试：

```powershell
docker pull node:24-bookworm-slim
docker compose build
```

## SQLite 数据库被锁定

- 确认只运行一个 AstraNote 应用进程。
- 不要把数据库放在不支持可靠文件锁的网络盘。
- 不要多个容器同时写同一个 SQLite 文件。
- 检查是否存在遗留的开发服务占用数据库。

## 构建缓存异常

停止服务后重建：

```powershell
npm run build
```

如仍异常，可删除 `.next/` 缓存后重试。不要删除 `data/`。

## 提交问题时应提供的信息

- 操作系统和 Node/Docker 版本。
- `.env` 中四个变量，隐藏敏感信息。
- `docker compose config`。
- `docker compose logs --tail 200 astranote`。
- 浏览器页面的完整地址和手机端 WebSocket 错误。
- 是“页面打不开”还是“页面可开但实时同步失败”。
