# Security Policy

## Supported versions

当前仅维护主分支上的 `0.1.x` 系列。

## Reporting a vulnerability

AstraNote 没有内置认证系统。安全问题通常与以下方面有关：

- 意外暴露 HTTP 或 WebSocket 端口
- Origin 校验绕过
- Markdown 预览中的危险 URL
- 导入 ZIP 或文件解析
- SQLite 文件权限和备份泄露

请不要在公开 Issue 中粘贴真实笔记、数据库、密钥、局域网 IP 或完整主机路径。
优先使用 GitHub 仓库的私密漏洞报告功能。如果该功能不可用，可以创建不包含利用细节
和敏感数据的最小 Issue，请求维护者提供私下沟通方式。

## Deployment expectations

- 默认只监听 `127.0.0.1`。
- 不要直接把 `3000` 或 `1234` 暴露到公网。
- 局域网访问应限制在可信网段。
- 公网访问必须使用 TLS 反向代理和额外身份认证。
- `.env`、`data/`、日志和备份不应提交到 Git。
