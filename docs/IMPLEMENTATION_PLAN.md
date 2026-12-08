# AstraNote 实现与验收记录

## 已交付功能

| 区域 | 实现 |
| --- | --- |
| 应用外壳 | 响应式 Next.js App Router 工作区、暗色/亮色主题 |
| 笔记模型 | 纯文本/Markdown、独立标题正文、SQLite 物化 |
| 协作编辑 | Yjs Y.Doc、CodeMirror 6、Hocuspocus WebSocket |
| 离线编辑 | IndexedDB 持久化和重连合并 |
| Presence | 设备标识、在线设备、远程光标和选区 |
| 搜索 | FTS5 trigram 与短查询 LIKE 回退 |
| 生命周期 | 新建、编辑、搜索、回收站、恢复、永久删除 |
| 导入导出 | `.md`/`.txt`、版本化 ZIP 备份恢复 |
| 部署 | Node 自定义服务器、自动迁移、Docker Compose |
| 数据 | 项目 `data/` 绑定挂载，可直接迁移 |
| 质量检查 | ESLint、TypeScript、Vitest、生产构建、Docker 健康检查 |

## 实施阶段

1. 建立产品、架构、API、开发、部署和测试文档。
2. 创建 Next.js/TypeScript 基线和共享类型。
3. 实现 SQLite schema、迁移、仓储、FTS 和 HTTP API。
4. 实现 Yjs 模型与 Hocuspocus 持久化。
5. 实现 CodeMirror、IndexedDB、Presence 和 Markdown 预览。
6. 实现响应式界面、主题、搜索、弹窗和导入导出。
7. 验证多会话协作、删除处理、移动布局和生产构建。
8. 修复局域网 Origin、创建笔记列表覆盖和无笔记连接状态。
9. 统一 Docker 镜像标签和项目目录数据挂载。

## 关键设计决策

- CRDT 自动合并优于“后写覆盖”或全量自动保存。
- WebSocket 负责低延迟广播，SQLite 负责最终持久化。
- SQLite 同进程单写者比多进程共享更可靠。
- 浏览器 IndexedDB 只保证当前打开会话的离线能力。
- Docker 数据使用项目目录绑定挂载，不使用命名卷。
- `.env` 只开放四个 Compose 可覆盖变量，避免配置面过宽。

## 验收结果

- 两个浏览器会话可双向同步标题、正文和格式。
- 手机通过局域网 IP 打开时 WebSocket Origin 校验通过。
- 新建笔记时已有笔记保留在列表中。
- 没有笔记时显示“等待打开笔记”而不是永久连接中。
- 远程删除当前笔记后，本端转为只读。
- 中文和英文搜索可用。
- ZIP 恢复不会覆盖已有笔记 ID。
- Docker 镜像 `astranote:latest` 可构建并运行。
- 容器使用 `healthy` 状态，数据落在项目 `data/`。
- 当前自动化测试为 2 个测试文件、8 个测试。

## 已知边界

- 没有认证和权限系统。
- 没有自动 Playwright 测试套件。
- 没有附件、标签、文件夹和版本历史。
- 不支持无状态多实例或 Serverless 部署。
