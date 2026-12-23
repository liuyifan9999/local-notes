# DS 本机任务 01 · 验证基线，识别旧数据

你负责本机复现和兼容性检查。我在这个会话中负责编辑器、交互块、存储接口、审查回传结果和下一轮集成。第一轮先不重写界面，不迁移真实笔记。先交一份可复核的结果。

## 一、保留原现场

- 读 README.md，确认新目录独立于旧 BlockNote 体验站。只在新目录里运行命令，使用空的测试库。原项目若可见，只读检查源码里的存储方式及页面类型定义，不读取私人笔记、浏览器存储内容或密钥。不可见就标为未知。
- 不需要公网、远端仓库或 API Key。不要改动原项目、启动隧道、推送远端或上传笔记。不要自动创建新账号。
- 确认 Node 24。先用 node server.mjs 跑随包版本。执行 npm test。若能联网，再运行 npm ci 和 npm run build，对照源码构建结果。已有私人数据时另设 NOTES_DIR。不要顺手升级依赖。
- 本轮分工为 DS 负责 docs/ 和 tests/。如发现需要修改 src/ 或 server.mjs 的问题，先用脱敏步骤复现并写入报告，方便双方独立改动。

## 二、逐项验收

1. 断外网、保留本机回环。使用中文输入法编辑标题和含列表的正文，连续切页，关闭服务再开启。验证标题、层级和正文。
2. 新建子页，空行敲 /graph 插入图形。调到 a = −1.25。刷新后斜率应为 −2.5。
3. A4 打印当前页，确认 PDF 能选中中文，包含当前切线图，没有导航和滑块。留意 macOS 中文字体和换页。
4. 两个窗口打开同一页，窗口一先保存，再改窗口二。窗口二应提示冲突，并能下载草稿。刷新后应保留窗口一的文字。
5. 识别旧项目是本地存储、IndexedDB、文件或其他方案。只列字段名、类型、版本及 ID 和父子关系规则。可用虚构数据做两页示例，禁止附带原始库。

## 三、交回

在 docs/DS_REPORT.md 写明系统、Node、浏览器和版本号，构建及测试结论，每项标通过、失败或未测，失败项给最短复现。最后附旧格式概要与建议。不要包含真实姓名、本机绝对路径、密钥或真实笔记。只交报告即可。

如采用 Git，先确认该目录没有其他仓库，得到用户对初始化的同意后在独立新目录建立本地基线。下面的命令仅适用于全新目录。暂存后先核对清单，确保只有源码和开发文档。已有仓库请从干净基线切分支，跳过初始化。

```sh
git init -b main
git add .gitignore README.md DS_START.md THIRD_PARTY.txt package.json package-lock.json tsconfig.json vite.config.js index.html src server.mjs tests
git diff --cached --stat
git commit -m "Local notes 0.1 baseline"
git switch -c ds/verify-01
```

完成后只提交本轮报告及相关测试。没有 Git 身份配置时可直接交报告，无需改变全局配置。

```sh
git add docs/DS_REPORT.md
git diff --cached
git commit -m "Verify local notes on target machine"
git diff main...HEAD -- docs tests > ../ds-01.patch
```

交回脱敏报告或审核过的补丁，并附基线 commit ID。如只有文字报告，直接粘贴即可。不要用整个工作目录作为回传包。
