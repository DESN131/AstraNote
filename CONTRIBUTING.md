# Contributing

## Before changing code

```powershell
npm install
npm run db:migrate
npm run dev
```

提交前运行：

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

涉及 Docker 时再运行：

```powershell
docker compose config
docker compose up -d --build
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

## Privacy rules

- 不提交 `.env`、`data/`、SQLite、WAL、SHM、截图、日志或备份。
- 文档示例使用 `<电脑局域网IP>` 或 RFC 5737 文档地址，不使用真实私网 IP。
- 不提交本机绝对路径、用户名、令牌、Cookie 或 Authorization 头。
- 测试必须使用临时数据库目录并在结束后清理。

## Scope

当前版本专注单用户、本地 SQLite 和 Yjs 实时协作。新增多用户权限、附件、文件夹或
多实例部署前，应先更新产品规格和架构文档。
