# AstraNote 部署指南

## 支持方式

- 本机 Node.js 生产进程。
- Docker Compose 单容器部署。

两种方式都要求整个数据库只由一个 AstraNote 进程管理。不要对同一 SQLite 文件启动
多个无状态副本。

## 环境变量

[.env.example](../.env.example) 的前四个变量同时适用于本地和 Docker：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/astranote.db` | SQLite 路径 |
| `HOST` | `127.0.0.1` | 本机监听地址和 Docker 端口发布地址 |
| `COLLAB_PORT` | `1234` | WebSocket 端口 |
| `PORT` | `3000` | Web HTTP 端口 |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | 显式允许的额外 Origin |

可选变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_COLLAB_URL` | 空，按页面地址推导 | 运行时自定义 WebSocket URL |

优先级：

```text
PowerShell 环境变量 > .env > Compose 默认值
```

Compose 中 `PORT` 和 `COLLAB_PORT` 只控制宿主机发布端口，容器内部始终监听
`3000` 和 `1234`。例如：

```dotenv
PORT=3100
COLLAB_PORT=1340
```

会暴露：

```text
3100:3000
1340:1234
```

`COLLAB_PORT` 同时作为 `NEXT_PUBLIC_COLLAB_PORT` 构建参数，使浏览器自动连接正确
的宿主 WebSocket 端口。修改端口后必须使用 `--build` 重新构建容器。

`HOST` 默认 `127.0.0.1`，Docker 端口只发布到本机回环地址。容器内部始终使用
`0.0.0.0` 监听，以便端口映射工作。需要可信局域网访问时设置：

```dotenv
HOST=0.0.0.0
```

并确保 `PORT` 和 `COLLAB_PORT` 对应防火墙规则已开放。

修改 `.env` 后必须重建容器：

```powershell
docker compose up -d --force-recreate
```

## Docker Compose

### 首次启动

```powershell
Copy-Item .env.example .env
New-Item -ItemType Directory -Force data
docker compose up -d --build
```

Compose 会：

1. 构建并打标签 `astranote:latest`。
2. 将项目 `./data` 绑定到容器 `/app/data`。
3. 容器启动前执行数据库迁移。
4. 启动 HTTP 和 Hocuspocus 服务。
5. 通过 `/api/health` 执行容器健康检查。

数据库路径映射：

```text
Host:      E:\project\AstraNote\data\astranote.db
Container: /app/data/astranote.db
```

### 状态与日志

```powershell
docker compose ps
docker compose logs -f astranote
Invoke-RestMethod http://localhost:3000/api/health
```

期望健康检查：

```json
{
  "ok": true,
  "database": "up",
  "collaboration": "up"
}
```

### 更新

```powershell
git pull
docker compose up -d --build
```

如果 `.env` 或端口发生变化：

```powershell
docker compose up -d --build --force-recreate
```

### 停止

```powershell
docker compose down
```

该命令不会删除项目 `data/` 目录。不要对绑定挂载的数据使用有风险的卷清理命令。

## 本机 Node.js

```powershell
Copy-Item .env.example .env
npm ci
npm run db:migrate
npm run build
npm start
```

`npm start` 会运行 `server.ts`，同时启动 Next.js 和 Hocuspocus。生产模式不使用
Next.js standalone 输出。

## 局域网与手机

1. 设置 `HOST=0.0.0.0` 并重建容器。
2. 查询电脑局域网 IP：

   ```powershell
   Get-NetIPAddress -AddressFamily IPv4 |
     Where-Object { $_.IPAddress -notlike '127.*' }
   ```

3. 手机访问：

   ```text
   http://<电脑局域网IP>:3000
   ```

4. 浏览器会连接同一主机的 WebSocket：

   ```text
   ws://<电脑局域网IP>:1234
   ```

同一主机的 Origin 会被自动接受。`ALLOWED_ORIGINS` 只在页面域名和 WebSocket
域名不同时需要设置。

如果页面能打开但实时同步失败，检查 Windows 防火墙是否允许 `1234/tcp`。以管理员
PowerShell 创建入站规则：

```powershell
New-NetFirewallRule `
  -DisplayName "AstraNote Collaboration" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 1234 `
  -Action Allow
```

只在可信局域网中开放端口。AstraNote 没有身份认证。

## 反向代理

推荐将 Web 和 WebSocket 都置于 TLS 之后。关键要求：

- Web 反向代理到应用 `PORT`。
- WebSocket 反向代理到应用 `COLLAB_PORT`。
- 保留 WebSocket Upgrade 和 Connection 头。
- 使用 HTTPS 页面对应 `wss://` WebSocket。
- 页面和 WebSocket 不同域名时，将页面 Origin 加入 `ALLOWED_ORIGINS`。
- 自定义 WebSocket 地址时设置 `NEXT_PUBLIC_COLLAB_URL`；该值通过
  `/api/config` 在运行时读取。

示例 Caddy 配置片段：

```caddyfile
notes.example.com {
  reverse_proxy 127.0.0.1:3000
}

collab.example.com {
  reverse_proxy 127.0.0.1:1234
}
```

对应环境：

```dotenv
PORT=3000
COLLAB_PORT=1234
ALLOWED_ORIGINS=https://notes.example.com
NEXT_PUBLIC_COLLAB_URL=wss://collab.example.com
```

`NEXT_PUBLIC_COLLAB_URL` 不会写入浏览器构建产物。修改 `.env` 后执行
`docker compose up -d --force-recreate` 即可；只有 `PORT`、`COLLAB_PORT` 等
构建参数变化时才需要 `--build`。

## 数据迁移

手动迁移时：

1. `docker compose down`
2. 复制整个 `data/` 目录。
3. 在目标环境恢复 `data/`。
4. 确认 `.env` 的 `DATABASE_PATH` 仍为 `./data/astranote.db`。
5. `docker compose up -d`

不要在容器运行时只复制 `astranote.db`。应同时复制 WAL 和 SHM，或使用应用内 ZIP
导出。

## 安全边界

- 默认没有登录和权限控制。
- 不要把 `3000` 或 `1234` 直接暴露到公网。
- 使用防火墙限制来源网段。
- 公网访问必须使用 TLS 和额外的身份认证代理。
- 定期验证备份可恢复，而不是只检查备份文件存在。
