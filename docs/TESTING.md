# AstraNote 测试指南

## 自动化检查

提交前执行：

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

当前 Vitest 覆盖两层：

- SQLite 集成测试：迁移、创建、搜索、回收站、Yjs 物化、ZIP 备份和文本导入。
- Origin 单元测试：显式白名单、局域网同主机、IPv4/IPv6 和非法 Origin。

当前测试规模为 2 个测试文件、8 个测试。测试使用临时目录和临时 SQLite 文件，
不会修改项目 `data/`。

## Docker 验证

```powershell
docker compose config
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:3000/api/health
```

期望：

- 镜像为 `astranote:latest`。
- 容器状态为 `healthy`。
- 数据挂载为项目 `data/` 到容器 `/app/data`。
- `/api/health` 返回数据库和协作服务均为 `up`。

## 浏览器验收

项目当前使用 Playwright CLI 做人工验收，不包含独立的 Playwright 测试文件。

```powershell
npx --yes --package @playwright/cli playwright-cli open http://localhost:3000
npx --yes --package @playwright/cli playwright-cli snapshot
```

模拟第二设备：

```powershell
npx --yes --package @playwright/cli playwright-cli --session second open http://localhost:3000
```

移动端视口：

```powershell
npx --yes --package @playwright/cli playwright-cli resize 390 844
```

## 发布验收清单

### 基础功能

- 创建笔记时旧笔记仍保留。
- 标题、正文和格式可编辑并持久化。
- Markdown 标题、强调、链接、列表和代码具有语法着色。
- 输入 `/to` 时出现任务列表候选，回车后插入 `- [ ] `。
- 预览任务复选框可切换源码中的 `[ ]`/`[x]`。
- 预览标题可折叠和展开所属内容。
- 刷新页面后内容不丢失。
- 中文短词和英文长词都可搜索。
- 删除、恢复、永久删除和清空回收站行为正确。
- 单篇导入导出和整库 ZIP 恢复成功。

### 协作

- 两个浏览器会话打开同一笔记时显示两台在线设备。
- 电脑修改后手机尺寸会话实时更新。
- 手机尺寸会话修改后电脑实时更新。
- 关闭页面后其他设备在线数量减少。
- 断网期间当前笔记仍可编辑，重连后收敛。

### 局域网

- 手机使用 `http://<电脑局域网IP>:3000` 打开页面。
- WebSocket 自动连接同主机 `:<COLLAB_PORT>`。
- 日志中不存在 `Connection origin is not allowed`。
- Windows 防火墙允许协作端口。

### UI 状态

- 没有笔记时显示“等待打开笔记”。
- 打开笔记后显示连接中或已同步。
- 断网后显示离线，重连后恢复。
- 其他设备删除当前笔记后，本端变为只读。
- 390px 宽度无横向溢出，编辑/预览页签可切换。
- 390px 移动端编辑区顶部不超过约 200px，且格式、同步和页签仍可操作。

### 数据

- 容器挂载为 `项目/data -> /app/data`。
- 数据库文件位于 `data/astranote.db`。
- 停止并重建容器后数据仍存在。
- 手工复制完整 `data/` 后可恢复。

## 已知缺口

- 没有自动化 Playwright 测试套件。
- 没有 React 组件测试。
- 没有持续压测或大规模附件性能测试，因为附件不在当前范围内。
- 实时延迟目标需要在实际局域网硬件上测量，CI 不负责性能断言。
