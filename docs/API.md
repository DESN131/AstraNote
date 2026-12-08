# AstraNote HTTP API

## 通用约定

- API 只接受本应用的本地客户端调用，没有认证层。
- JSON 响应默认包含 `Cache-Control: no-store`。
- 笔记 ID 是 UUID 字符串。
- 标题最大 500 字符，创建时正文最大 5MiB。
- 输入校验失败返回 `400`，记录不存在返回 `404`，未知错误返回 `500`。

错误格式：

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Readable error message"
  }
}
```

错误码：

- `BAD_REQUEST`
- `NOT_FOUND`
- `CONFLICT`
- `IMPORT_FAILED`
- `INTERNAL_ERROR`

## 接口总览

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET` | `/api/notes` | 列表和搜索 |
| `POST` | `/api/notes` | 创建笔记 |
| `GET` | `/api/notes/:id` | 获取笔记 |
| `GET` | `/api/notes/:id/state` | 获取 Yjs 二进制快照 |
| `DELETE` | `/api/notes/:id` | 移入回收站 |
| `POST` | `/api/notes/:id/restore` | 从回收站恢复 |
| `DELETE` | `/api/trash/:id` | 永久删除单篇笔记 |
| `DELETE` | `/api/trash` | 清空回收站 |
| `GET` | `/api/notes/:id/export` | 导出单篇笔记 |
| `GET` | `/api/export` | 导出整库 ZIP |
| `POST` | `/api/import` | 导入单个文件 |
| `POST` | `/api/import/backup` | 恢复 ZIP 备份 |
| `GET` | `/api/config` | 浏览器运行时配置 |
| `GET` | `/api/health` | 健康检查 |

## 笔记

### `GET /api/notes`

查询参数：

- `view`: `active` 或 `trash`，默认 `active`。
- `q`: 可选搜索词，最多取前 500 字符。

活动笔记按 `updatedAt` 降序；回收站按删除时间降序。

响应：

```json
{
  "notes": [
    {
      "id": "uuid",
      "title": "标题",
      "format": "markdown",
      "createdAt": 1790000000000,
      "updatedAt": 1790000000000,
      "deletedAt": null,
      "excerpt": "正文摘要"
    }
  ]
}
```

### `POST /api/notes`

请求：

```json
{
  "title": "可选标题",
  "content": "可选初始正文",
  "format": "markdown"
}
```

`format` 可选 `markdown` 或 `plain`，默认 `markdown`。成功返回 `201`：

```json
{
  "note": {
    "id": "uuid",
    "title": "",
    "content": "",
    "format": "markdown",
    "createdAt": 1790000000000,
    "updatedAt": 1790000000000,
    "deletedAt": null
  }
}
```

### `GET /api/notes/:id`

返回 `{ "note": Note }`。回收站中的笔记仍可读取，用于恢复和导出。

### `GET /api/notes/:id/state`

返回 `application/octet-stream` 的 Yjs 快照。客户端通常先使用 IndexedDB；只有本地
没有状态时才需要读取该接口。

### `DELETE /api/notes/:id`

将活动笔记移入回收站。成功返回：

```json
{ "ok": true }
```

### `POST /api/notes/:id/restore`

从回收站恢复。返回 `{ "note": Note }`。

## 回收站

### `DELETE /api/trash/:id`

永久删除一篇已进入回收站的笔记，并级联删除 Yjs 快照。

### `DELETE /api/trash`

永久删除回收站全部笔记。

## 导入导出

### `GET /api/notes/:id/export?format=md|txt`

- `format=md`：返回 `text/markdown; charset=utf-8`。
- `format=txt`：返回纯文本。
- 响应包含 UTF-8 Content-Disposition 文件名。

### `GET /api/export`

返回 `application/zip`。ZIP 包含：

```text
manifest.json
notes/<number>-<safe-title>.md
notes/<number>-<safe-title>.txt
```

Manifest 版本为 `1`，最多 5,000 篇笔记。

### `POST /api/import`

`multipart/form-data`，字段名 `file`：

- 支持 `.md` 和 `.txt`。
- 最大 10MiB。
- UTF-8，不允许无效编码。
- 文件名作为标题。
- 始终创建新笔记，不覆盖已有数据。

成功返回 `201`：

```json
{
  "note": { "...": "Note" },
  "imported": 1,
  "warnings": []
}
```

### `POST /api/import/backup`

`multipart/form-data`，字段名 `file`，只接受版本 1 AstraNote ZIP。

限制：

- ZIP 最大 100MiB。
- 单篇笔记最大 5MiB。
- 解压后笔记正文总量最大 50MiB。
- 最多 5,000 篇。

恢复创建新笔记 ID，不覆盖现有数据，并保留活动/回收站状态。

响应：

```json
{
  "imported": 10,
  "warnings": []
}
```

## 健康检查

### `GET /api/health`

```json
{
  "ok": true,
  "database": "up",
  "collaboration": "up"
}
```

## WebSocket 协作

- 浏览器使用 `@hocuspocus/provider`。
- 文档名是笔记 ID。
- 默认地址为 `ws://<页面主机>:<COLLAB_PORT>`。
- `NEXT_PUBLIC_COLLAB_URL` 可覆盖地址。
- 客户端从 `/api/config` 在运行时读取覆盖地址，不依赖构建时内联。
- 同一主机 Origin 自动允许。
- 跨主机访问必须加入 `ALLOWED_ORIGINS`。
- HTTP 和 WebSocket 服务共享同一进程和 SQLite 文件。
