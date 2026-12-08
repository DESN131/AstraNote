# AstraNote

AstraNote 是一个单用户、本地自托管的 Web 笔记应用。它使用 Next.js、SQLite、
Yjs 和 Hocuspocus，实现纯文本/Markdown 笔记、多设备实时同步、离线编辑和本地数据
管理，不依赖账户、云数据库或第三方笔记服务。

仓库：<https://github.com/DESN131/AstraNote>

## 功能

- Markdown 与纯文本笔记，标题和正文分开保存。
- CodeMirror 6 编辑器，桌面端双栏编辑/预览，移动端页签切换。
- Markdown 语法着色和 `/` 快捷候选，可快速插入标题、任务、列表、代码块和表格。
- 预览区支持点击任务复选框回写源码，以及点击标题折叠/展开所属内容。
- 移动端压缩顶部工具栏、格式与同步状态行，将更多高度留给编辑和预览。
- Yjs CRDT 多端协同，支持并发编辑、远程光标和设备在线状态。
- 当前打开的笔记在断网后继续写入 IndexedDB，恢复网络后自动合并。
- SQLite FTS5 搜索，支持中文子串和英文查询。
- 回收站、恢复、永久删除和清空回收站。
- 单篇 `.md`/`.txt` 导入导出，以及版本化 ZIP 整库备份恢复。
- 默认 Codex 风格深灰主题，支持亮色主题。
- Node.js 和 Docker Compose 部署，自动执行数据库迁移。

## Docker 快速开始

需要 Docker Desktop 或兼容的 Docker Compose 环境。

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

启动后访问：

- Web：`http://localhost:3000`
- 协作 WebSocket：`ws://localhost:1234`

检查状态：

```powershell
docker compose ps
Invoke-RestMethod http://localhost:3000/api/health
docker compose logs -f astranote
```

数据库直接保存在项目目录：

```text
data/astranote.db
data/astranote.db-wal
data/astranote.db-shm
```

## 本地开发

需要 Node.js 24 和 npm。

```powershell
Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev
```

`npm run dev` 会同时启动 Next.js HTTP 服务和 Hocuspocus WebSocket 服务。

## 局域网与手机访问

默认服务只监听 `127.0.0.1`，局域网设备无法直接访问。需要手机访问时，先在 `.env`
中显式设置：

```dotenv
HOST=0.0.0.0
```

然后重建：

```powershell
docker compose up -d --force-recreate
```

手机不能使用 `localhost` 访问运行在电脑上的 AstraNote。请先取得电脑的局域网 IP，
然后在手机浏览器打开：

```text
http://<电脑局域网IP>:3000
```

例如电脑局域网 IP 是 `<电脑局域网IP>`：

```text
http://<电脑局域网IP>:3000
```

浏览器会自动连接同一主机的 `ws://<电脑局域网IP>:1234`。同一主机的局域网 Origin
会被协作服务自动接受，不需要手动修改 `ALLOWED_ORIGINS`。如果页面能打开但 WebSocket
无法连接，请检查 Windows 防火墙或路由器是否允许 `1234/tcp`。

## 环境变量

[.env.example](.env.example) 的前四个变量同时供本地 Node.js 和 Docker Compose
使用：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/astranote.db` | SQLite 数据库路径 |
| `COLLAB_PORT` | `1234` | 协作 WebSocket 端口 |
| `PORT` | `3000` | Web HTTP 端口 |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | 跨主机 Origin 白名单，逗号分隔 |

Docker 中 `PORT` 和 `COLLAB_PORT` 是宿主发布端口；容器内部固定使用 Web `3000`、
WebSocket `1234`。修改端口时需要执行 `docker compose up -d --build`。

可选变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_COLLAB_URL` | 空，按浏览器地址推导 | 运行时 WebSocket 地址覆盖 |

环境变量优先级：

```text
PowerShell 环境变量 > .env > Compose 默认值
```

修改 `.env` 后需要重建容器：

```powershell
docker compose up -d --force-recreate
```

## 数据与备份

- 推荐使用应用内“导出与备份”生成可移植 ZIP。
- 手动迁移时先停止服务，再复制整个 `data/` 目录。
- 不要在运行中只复制 `astranote.db`，应同时保留 WAL 和 SHM 文件。
- `data/` 已被 Git 忽略，不能提交到版本库。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 开发模式启动 HTTP 和协作服务 |
| `npm run build` | 创建生产构建 |
| `npm start` | 启动本地生产服务器 |
| `npm run lint` | 运行 ESLint |
| `npm run typecheck` | 运行 TypeScript 检查 |
| `npm test` | 运行单元和 SQLite 集成测试 |
| `npm run db:generate` | 生成 Drizzle 迁移 |
| `npm run db:migrate` | 应用数据库迁移 |

## 文档

- [文档导航](docs/README.md)
- [产品规格](docs/PRODUCT_SPEC.md)
- [实现记录](docs/IMPLEMENTATION_PLAN.md)
- [系统架构](docs/ARCHITECTURE.md)
- [HTTP API](docs/API.md)
- [开发指南](docs/DEVELOPMENT.md)
- [部署指南](docs/DEPLOYMENT.md)
- [数据与备份](docs/DATA.md)
- [故障排查](docs/TROUBLESHOOTING.md)
- [测试指南](docs/TESTING.md)
- [隐私说明](docs/PRIVACY.md)
- [安全策略](SECURITY.md)
- [贡献指南](CONTRIBUTING.md)

## 安全说明

AstraNote 没有账户、权限和认证层。它适合运行在可信的本机或局域网环境。不要直接
暴露到公网；需要远程访问时，应使用带 TLS 和访问控制的反向代理。
