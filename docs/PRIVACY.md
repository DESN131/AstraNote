# AstraNote 隐私说明

## 默认数据流

AstraNote 不包含账户、分析 SDK、广告 SDK 或云端同步服务。

- 笔记保存在自托管 SQLite 文件中。
- 当前打开笔记的 Yjs 更新保存在浏览器 IndexedDB。
- 主题和最近选择状态保存在 localStorage。
- HTTP 与 WebSocket 只连接用户部署的 AstraNote 服务。

项目不会主动把笔记、设备名称或使用行为发送给第三方。

## 可能产生的外部请求

以下情况可能访问第三方：

- Markdown 中的 HTTPS 图片会由浏览器直接向图片服务器请求。
- 点击外部链接会离开 AstraNote。
- 安装依赖和拉取 Docker 基础镜像会访问 npm、Docker Hub 或镜像源。

远程图片请求会向图片服务器暴露浏览器 IP、User-Agent 和 Referer 策略允许的信息。
敏感笔记中应避免嵌入第三方图片。

## 遥测

AstraNote 应用代码不采集遥测。Docker 运行镜像设置：

```text
NEXT_TELEMETRY_DISABLED=1
```

本地开发如需关闭 Next.js CLI 遥测，可在 `.env` 设置同一变量。

## 日志

默认日志用于启动、数据库迁移、请求错误和协作认证错误。日志可能包含：

- 请求路径。
- 笔记 ID。
- Origin 校验错误。
- 服务启动错误。

不要将未经检查的生产日志公开上传。

## 导出和备份

- ZIP 备份包含笔记原始文本和元数据。
- SQLite 文件包含笔记、Yjs 快照和搜索索引。
- 浏览器导出文件由用户自行保管。
- 备份应存放在受访问控制的存储位置。

## Git 与公开仓库

以下内容不得提交到 Git：

- `.env`
- `data/` 中的 SQLite、WAL、SHM
- 导入或导出的私人笔记
- Playwright 截图、日志和测试产物
- 真实局域网 IP、主机名和本机绝对路径

仓库 `.gitignore` 已覆盖这些运行时文件。提交前建议执行：

```powershell
git status --short
git grep -n -I -E "C:\\\\Users|/Users/|192\.168\.|10\.[0-9]+\.[0-9]+\.[0-9]+"
```

## 无认证模式

AstraNote 没有用户身份、会话或权限系统。任何能够访问服务端口的人都可能读取或修改
笔记。默认只监听 `127.0.0.1`。开放局域网或公网前必须配置防火墙、TLS 和额外的
访问控制。
