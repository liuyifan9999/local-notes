# 本地笔记 · 0.1

第一轮只验证一件事。关掉外网，仍能写一篇带交互图形的中文笔记，重启后继续写，再把当前图形和正文保存成 PDF。

## 运行

请把压缩包解压到**新的、可写的目录**。需要 Node.js 24，已在 24.24.0 上验证。随包提供 dist，首次体验可完全断网。进入含 server.mjs 的 local-notes 目录运行

```sh
node server.mjs
```

访问 [http://127.0.0.1:3210](http://127.0.0.1:3210)，保留终端，按 Ctrl+C 停止。端口占用时可以设置环境变量 PORT。只接受 127.0.0.1，不能用 localhost 替代。无需账号、API Key、全局 npm 包或独立数据库。

## 五分钟体验

1. 在「微积分 / 切线与导数」拖动滑块。把 a 调到 −1.25，切线斜率应为 −2.5。刷新后检查参数。
2. 从「…」新建子页，直接输入标题和正文。空行输入 `/graph` 选择「抛物线与切线」。图形由 BlockNote 自定义块渲染，当前仅这一种曲线。
3. 切换页面后返回。退出服务并启动，再从左侧选中自己的页。用 ⌘K 或 Ctrl+K 搜索标题。
4. 右上角「导出 PDF」打开浏览器打印窗口，用 Chromium 系浏览器选择「另存为 PDF」，纸型 A4，关闭浏览器的页眉和页脚。仅当前页，图形按当前参数静态输出。
5. 「…」可以下载所有笔记的 JSON。此文件含私人正文和图片，请保存在仓库之外。

## 数据

- 数据默认写入项目下的 data/notes.sqlite，可在启动前用 NOTES_DIR 指向独立的可写目录。不同测试库请用独立目录。请勿把新版本直接解压覆盖旧目录。
- 输入后约 320 ms 自动提交，切页前等待保存。若有冲突，先下载本页草稿，再刷新对照。草稿与全库 JSON 暂无一键导入。
- 正式备份请先停止服务，再完整复制 data 目录到其他位置。恢复时用 NOTES_DIR 指向该副本再启动。不要只复制正在写入的 SQLite 主文件。
- 支持粘贴或上传 2 MiB 以内的本地 PNG、JPEG、GIF、WebP，按数据 URL 保存。单次保存的 JSON 上限 16 MiB。不加载远程图片。此版没有移除页面的按钮。
- 这是个人本机开发版，无登录和加密功能。不要将此端口映射到公网。未接入原体验站数据、ZeroNews、第三方 AI、Excalidraw 或 3D。未来发布服务需与编辑器隔离，仅提供明确选中的只读快照。

## 从源码开发

Git 中不包含 dist。首次构建需要 npm 访问依赖源。每次修改前端后重新构建，并刷新浏览器。修改服务端后重启进程。

```sh
npm ci
npm test
npm run build
npm start
```

- src/main.tsx 控制页面树、切页、保存队列和冲突提示。
- src/Editor.tsx 注册 BlockNote 0.59.0、中文菜单及切线图形。
- src/style.css 包括屏幕和打印样式。
- server.mjs 使用 Node 内置 HTTP 与 SQLite。接口包含 GET/POST /api/pages、GET/PUT /api/pages/:id 和 GET /api/export。保存时携带 rev，过期返回 409。
- tests/storage.test.mjs 用临时目录测试重启、版本冲突及错误输入。
- 依赖版本由 package-lock.json 固定，预构建包的第三方声明见 THIRD_PARTY.txt。

本机 DS agent 请先阅读 DS_START.md。
