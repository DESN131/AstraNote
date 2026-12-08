# 数据、数据库与备份

## 文件位置

默认数据库位于：

```text
data/astranote.db
```

SQLite 运行时会同时使用：

```text
data/astranote.db
data/astranote.db-wal
data/astranote.db-shm
```

| 文件 | 作用 |
| --- | --- |
| `.db` | 主数据库文件 |
| `.db-wal` | Write-Ahead Log，可能包含尚未合并的最新事务 |
| `.db-shm` | WAL 共享内存索引 |

`data/` 已加入 `.gitignore`，不能提交到版本库。

## 本地与 Docker 路径

本地 Node.js：

```text
DATABASE_PATH=./data/astranote.db
工作目录: E:\project\AstraNote
实际文件: E:\project\AstraNote\data\astranote.db
```

Docker：

```text
宿主目录: E:\project\AstraNote\data
容器目录: /app/data
容器环境: DATABASE_PATH=./data/astranote.db
容器工作目录: /app
实际文件: /app/data/astranote.db
```

AstraNote 不再使用 Docker 命名卷保存应用数据。

## 数据库内容

主要对象：

- `notes`：笔记标题、正文、格式、时间和回收站状态。
- `note_yjs_state`：Yjs 二进制快照。
- `notes_fts`：FTS5 搜索索引。
- `notes_fts_*`：FTS5 内部表和同步触发器。
- `__drizzle_migrations`：已执行迁移记录。

导入的 `.md`/`.txt` 会被写入数据库，不会作为原始附件文件保留。

## 逻辑备份

推荐使用应用中的“导出与备份”：

- 单篇导出为 `.md` 或 `.txt`。
- 整库导出为版本化 ZIP。
- 恢复时创建新的笔记 ID，不覆盖已有笔记。

逻辑备份可跨操作系统和部署方式恢复，适合长期保存。

## 裸数据库备份

### 推荐方式

先停止服务：

```powershell
docker compose down
```

再复制整个目录：

```powershell
Copy-Item -Recurse -Force .\data .\backup\data-2026-12-08
```

恢复后：

```powershell
docker compose up -d
```

### 运行中备份

如果必须在线备份，应使用 SQLite 的备份机制或 `VACUUM INTO`。不要只复制
`astranote.db` 而遗漏 `-wal`，否则可能丢失最新修改或得到不一致副本。

## 手动迁移到另一台机器

1. 在源机器停止 AstraNote。
2. 复制整个 `data/` 目录。
3. 在目标机器放置到相同项目位置。
4. 保持 `DATABASE_PATH=./data/astranote.db`。
5. 启动应用，等待自动迁移。
6. 打开笔记并验证搜索结果。

如果目标机器的 `data/` 已有数据，不要直接覆盖；先备份或使用 ZIP 导入。

## 重置数据

重置会永久删除全部笔记。只在明确需要时执行：

1. 停止容器。
2. 备份现有 `data/`。
3. 删除数据库文件。
4. 启动容器，让迁移重新创建空数据库。

```powershell
docker compose down
Remove-Item -LiteralPath .\data\astranote.db
Remove-Item -LiteralPath .\data\astranote.db-wal -ErrorAction SilentlyContinue
Remove-Item -LiteralPath .\data\astranote.db-shm -ErrorAction SilentlyContinue
docker compose up -d
```

## 一致性检查

容器运行时可执行 SQLite 完整性检查：

```powershell
docker compose exec -T astranote node -e `
  "const D=require('better-sqlite3');const db=new D('/app/data/astranote.db');console.log(db.pragma('integrity_check'));"
```

健康接口只表示服务和数据库可访问，不替代完整性检查和恢复演练。
