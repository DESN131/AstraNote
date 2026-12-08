# AstraNote 系统架构

## 运行时拓扑

AstraNote 使用一个自定义 Node.js 进程同时运行两个服务：

```text
Browser
  ├─ HTTP :3000 ──> Next.js App Router ──> SQLite
  └─ WS   :1234 ──> Hocuspocus ──> active Y.Doc ──> SQLite
```

- `PORT` 控制 Web HTTP 端口，默认 `3000`。
- `COLLAB_PORT` 控制协作 WebSocket 端口，默认 `1234`。
- `HOST` 默认 `127.0.0.1`，只允许本机访问；局域网访问需显式改为 `0.0.0.0`。
- 两个服务共享同一数据库连接和 Hocuspocus 内存文档状态。
- 应用按单进程设计，不支持多实例或无状态 Serverless 部署。

## 组件边界

| 区域 | 职责 |
| --- | --- |
| `src/app` | Next.js 页面、API Route Handlers |
| `src/components/shell` | 笔记列表、工具栏、弹窗、主题和响应式外壳 |
| `src/components/editor` | CodeMirror、Yjs 绑定、Presence、Markdown 预览 |
| `src/hooks/use-collaborative-note` | Y.Doc、IndexedDB、Hocuspocus 生命周期 |
| `src/server` | SQLite、迁移、搜索、导入导出、Origin 校验和协作持久化 |
| `server.ts` | Next.js 与 Hocuspocus 的生产启动和优雅退出 |

## 客户端启动流程

1. Next.js 加载应用外壳和活动笔记列表。
2. 用户选择笔记后创建独立的 `Y.Doc`。
3. `y-indexeddb` 先恢复浏览器中的本地 Yjs 更新。
4. `@hocuspocus/provider` 连接 `ws://<host>:<COLLAB_PORT>`。
5. 服务端加载 `note_yjs_state`，返回缺失的 Yjs 更新。
6. `y-codemirror.next` 将 `content` 文本绑定到 CodeMirror 编辑器。
7. Awareness 广播设备名称、颜色、光标和选区。

未选择笔记时不会打开 Hocuspocus 文档，工具栏显示“等待打开笔记”。只有打开具体
笔记后才进入“连接中”“已同步”或“离线”状态。

## Yjs 文档模型

每篇笔记对应一个 Hocuspocus 文档，文档名就是笔记 ID：

```text
Y.Doc
  ├─ Y.Text("title")
  ├─ Y.Text("content")
  └─ Y.Map("meta").format = "plain" | "markdown"
```

标题和正文使用 CRDT 文本合并并发编辑。格式是文档元数据，不参与文本合并。

## 数据模型

### `notes`

保存列表和搜索需要的物化字段：

- `id`
- `title`
- `content`
- `format`
- `created_at`
- `updated_at`
- `deleted_at`

### `note_yjs_state`

保存每篇笔记最新的 Yjs 二进制快照。Hocuspocus 首次打开笔记时读取该快照；如果
快照不存在，则从 `notes` 的物化值初始化新的 Y.Doc。

### FTS5

`notes_fts` 使用 `trigram` tokenizer，并由 SQLite 触发器同步。查询少于三个
Unicode 字符时回退到标题和正文 `LIKE`。中文子串搜索依赖这一设计。

## 持久化时序

1. WebSocket 广播更新给其他在线客户端，不等待 SQLite。
2. Hocuspocus 使用 300ms debounce、1000ms max debounce 持久化。
3. `onStoreDocument` 解码 Y.Doc。
4. 在同一 SQLite 事务中更新 `notes`、FTS 索引和 `note_yjs_state`。
5. 最后一个连接关闭时立即执行最终持久化。

因此实时编辑延迟通常远低于数据库物化和搜索索引刷新延迟。

## 离线与重连

- 浏览器使用 IndexedDB 保存当前已打开笔记的 Yjs 更新。
- WebSocket 断开后编辑器保持本地可写。
- 重连时双方交换状态向量，Yjs 自动合并离线期间产生的修改。
- 离线应用刷新不在当前支持范围内，因为应用外壳没有 Service Worker 缓存。

## 笔记生命周期

- 新建笔记在服务端创建 `notes` 行和初始 Yjs 快照。
- 新建成功后客户端将摘要插入当前列表顶部，而不是替换整个列表。
- 删除笔记写入 `deleted_at`，并关闭该文档的协作连接。
- 其他在线客户端收到连接断开后检查服务端记录；若已删除则切换为只读并提示打开
  回收站。
- 永久删除会级联删除 `note_yjs_state`。

## Origin 校验

协作服务接受两类 Origin：

1. `ALLOWED_ORIGINS` 中显式列出的完整 Origin。
2. Origin 主机名与 WebSocket 请求 Host 主机名一致的同源访问。

第二类规则使手机通过 `http://192.168.x.x:3000` 打开页面时，可以自动连接
`ws://192.168.x.x:1234`，无需在 IP 变化后修改白名单。不同主机的反向代理仍需
显式配置 `ALLOWED_ORIGINS`。

## 安全边界

- 没有登录、会话、用户身份或权限系统。
- Origin 校验只能阻止错误来源，不能保护公开暴露的网络。
- 数据库连接和 Hocuspocus 服务必须由单个可信进程管理。
- 局域网以外访问应通过 TLS 和访问控制反向代理。

## 扩展约束

- 不要同时运行多个写入同一 SQLite 文件的应用实例。
- 不要把数据库放在不可靠的网络共享盘。
- 不要用多个无状态容器水平扩容，除非同时替换 Hocuspocus 持久化和广播方案。
- 引入附件、版本历史或全文多语言分词前，应先评估 SQLite 文件增长和备份策略。
