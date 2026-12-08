# AstraNote 开发指南

## 环境要求

- Windows PowerShell 7
- Node.js 24
- npm 11
- Git

`better-sqlite3 13.x` 要求 Node.js 22 以上；项目推荐使用 Node.js 24。Windows
通常使用预编译二进制，如果当前 Node ABI 没有匹配包，则需要 Python、Visual C++
Build Tools 等原生编译工具链。

## 首次启动

```powershell
Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev
```

开发服务器会启动：

- HTTP：`http://localhost:3000`
- WebSocket：`ws://localhost:1234`

`server.ts` 是自定义服务器入口，同时管理 Next.js 和 Hocuspocus 生命周期，因此开发
和生产都不使用单独的 `next dev` 或 `next start`。

## 环境变量

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/astranote.db` | SQLite 文件路径 |
| `HOST` | `127.0.0.1` | HTTP 和 WebSocket 监听地址 |
| `PORT` | `3000` | Web HTTP 端口 |
| `COLLAB_PORT` | `1234` | Hocuspocus WebSocket 端口 |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | 逗号分隔的显式 Origin 白名单 |
| `NEXT_PUBLIC_COLLAB_URL` | 空，按浏览器地址推导 | 运行时 WebSocket URL 覆盖 |

同一主机的 HTTP 页面和 WebSocket 服务会自动通过 Origin 校验。例如页面
`http://192.168.1.32:3000` 自动允许 `ws://192.168.1.32:1234`。

本地 Node.js 中 `PORT` 和 `COLLAB_PORT` 是应用监听端口。Docker Compose 中这两个
变量是宿主发布端口，容器内部始终固定监听 `3000` 和 `1234`。

默认 `HOST=127.0.0.1` 只允许本机访问。需要可信局域网访问时设置
`HOST=0.0.0.0`，并配置防火墙。

`NEXT_PUBLIC_COLLAB_URL` 通过服务端 `/api/config` 在运行时提供给浏览器，不会直接
引用该变量，因此不会被 Next.js 内联进客户端构建产物。修改后重启 Node 进程，或对
Docker 执行 `docker compose up -d --force-recreate` 即可生效，无需重新构建镜像。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 创建生产构建 |
| `npm start` | 启动生产自定义服务器 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 检查 |
| `npm test` | 运行 Vitest 单元和集成测试 |
| `npm run test:watch` | Watch 模式运行测试 |
| `npm run db:generate` | 根据 Drizzle schema 生成迁移 |
| `npm run db:migrate` | 应用 `drizzle/` 中的迁移 |

## 推荐检查顺序

提交前至少运行：

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

涉及 Docker、局域网或协作连接时，再执行：

```powershell
docker compose config
docker compose up -d --build
Invoke-RestMethod http://localhost:3000/api/health
```

## 目录结构

```text
src/
  app/
    api/                  HTTP Route Handlers
  components/
    editor/               CodeMirror、Yjs、Presence、Markdown
    shell/                笔记栏、工具栏、页面级状态
    ui/                   通用按钮、菜单、弹窗和 Tooltip
  hooks/
    use-collaborative-note.ts
  lib/
    types.ts              前后端共享类型
  server/
    collab.ts             Hocuspocus 生命周期与持久化
    origin.ts             WebSocket Origin 校验
    notes.ts              笔记仓储和 FTS 查询
    import-export.ts      文本与 ZIP 导入导出
    schema.ts             Drizzle schema
drizzle/                  SQL 迁移
tests/                    Vitest 测试
data/                     运行时数据库，不提交
```

## 数据库迁移流程

1. 修改 `src/server/schema.ts`。
2. 运行 `npm run db:generate`。
3. 检查 `drizzle/` 中生成的 SQL。
4. 运行 `npm run db:migrate`。
5. 在临时数据库上执行集成测试。

生产容器启动时会自动运行迁移。迁移必须保持向后兼容，避免在启动期间破坏已有
数据库。

## FTS 与物化数据

`notes` 中的标题、正文和格式是供列表、搜索和导出使用的物化值。协同编辑期间，
真实权威状态保存在 Yjs 文档和 `note_yjs_state` 中。修改搜索逻辑时必须同时检查：

- FTS 触发器。
- 少于三个字符的 `LIKE` 回退。
- Hocuspocus `onStoreDocument` 的事务更新。
- 导入和恢复笔记时是否写入初始 Yjs 快照。

## Markdown 编辑交互

Markdown 编辑器使用 CodeMirror 语言包生成语法树，并通过自定义
`HighlightStyle` 为标题、强调、链接、列表、引用和代码着色。

在 Markdown 模式下一行只输入 `/` 和命令前缀时，会出现补全菜单：

| 命令 | 插入内容 |
| --- | --- |
| `/h1`、`/h2`、`/h3` | Markdown 标题 |
| `/todo` | `- [ ] ` |
| `/bullet` | `- ` |
| `/ordered` | `1. ` |
| `/quote` | `> ` |
| `/code` | 围栏代码块 |
| `/table` | Markdown 表格模板 |
| `/divider` | 分隔线 |

预览区的任务复选框通过 HAST 行位置定位源码行，更新后调用 Y.Text 的最小差异写入。
标题折叠由 `splitMarkdownSections` 完成，已在
`tests/editor/markdown-interactions.test.ts` 中覆盖。

## 调试建议

- WebSocket 无法连接：查看容器日志中的 `Connection origin is not allowed`。
- 手机无法访问：确认使用电脑局域网 IP，而不是手机自身的 `localhost`。
- 数据为空：检查 `DATABASE_PATH` 和工作目录是否指向同一个 `data/`。
- 原生模块错误：删除并重装 `node_modules`，确认 Node 版本和编译工具链。
- Next.js 构建缓存异常：停止服务后删除 `.next/` 再构建。
