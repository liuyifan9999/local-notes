# DS 01 本地验证记录

验证日期：2026-12-23（Asia/Shanghai）

- 系统：macOS 27.3（Build 26C62），arm64。
- Node / npm：默认 PATH 为 Node v22.22.0 / npm 10.9.4；本轮全部命令显式使用 nvm 的 Node v24.13.1 / npm 11.8.0（先将它的 bin 目录放到 PATH 前面）。服务器和测试进程均在 Node 24 下运行。
- 浏览器：Google Chrome 159.0.8154.113（headless），由 Playwright-core 1.66.1 驱动；打印使用 Chrome 的打印媒体与内置 PDF 输出。
- 应用基线：local-notes 0.1.0；`package.json` SHA-256 `8e938891587dd8c5fdc222bb6bf2d7ce74ae6a349abe5694b4c226f957d2aa14`，`package-lock.json` SHA-256 `199c31cbc4ae4029b90221ebccc43b90190f535674c483d9dfbcbd67147fa57f`。依赖未升级。
- 基线控制：首次验证时该目录不是 Git 仓库（没有 `.git`），因此当时没有基线 commit ID，本轮验证没有初始化 Git。本轮验证未修改 `src/`、`server.mjs`、`tests/`，只写本报告；后续已按用户要求初始化 Git 并修改 `server.mjs`，见文末「后续变更」。
- 测试隔离：使用空的全新临时 NOTES_DIR，不动旧项目，也不使用默认 `data/`。没有读取旧项目的浏览器存储、个人笔记或密钥；旧项目仅只读查看源码。

| 验收项 | 通过、失败或未测 | 证据或复现步骤 |
|---|---|---|
| 随包启动、断网使用 | 通过 | 用 Node 24.13.1 运行 `node server.mjs`，`http://127.0.0.1:3210` 返回 200。先用随包 `dist` 启动，再用源码构建产物复核。用 Playwright 阻断所有非 `127.0.0.1` 请求后，首屏、切页、编辑器和图形滑块仍可用；浏览器只发出 7 个本机请求，被阻断 0 个，console/page error 均为 0。这是浏览器层断网模拟，未做系统级断网。 |
| npm test、源码构建 | 通过 | `npm test` 3/3（100.511 ms）：中文标题/父子关系/切线参数重启保留、旧版本不能静默覆盖新版本、拒绝无效父页面、空正文及跨来源写入。`npm ci` 成功（86 packages，0 vulnerabilities），`npm run build` 成功（Vite 7.3.8，2737 modules，约 2.17 s）。构建后 `dist` 共 29 个文件，与随包 `dist` 逐字节一致。 |
| 中文输入与快速切页 | 通过 | 通过 Chrome DevTools 的输入法组合事件（`Input.imeSetComposition` 后 `Input.insertText`）模拟中文 IME，把标题改为「切线与导数·中文验收」；在正文增加 3 个项目符号块（含 1 个嵌套项），编辑后立即切页再切回。API 返回标题、列表文本和嵌套 `children`，保存队列完成。 |
| 父子页面和重启恢复 | 通过 | 在根页下新建子页「切线图形验收」，页面树层级与面包屑正确。关闭 Node 服务进程，再以 `node server.mjs` 和同一 NOTES_DIR 重启；刷新/新开浏览器上下文后，根页标题、3 个列表块及嵌套关系、子页标题、树层级、正文和滑块值都保留，无 console/page error。 |
| /graph 插入与滑块持久化 | 通过 | 新页空行输入 `/graph`，菜单出现「抛物线与切线」；选择后插入自定义切线块。滑块从 1 用键盘调到 −1.25，界面显示「a = −1.25」和「切线斜率 −2.5」；刷新后标题、面包屑、滑块 −1.25、图形斜率 −2.5 及 API 中 `props.at = -1.25` 均保持。注意：直接按 Enter 会先选到「段落」，见下方问题 1。 |
| PDF 中文、图形和分页 | 通过 | Chrome 打印媒体输出为 A4（594.96 × 841.92 pt）。当前子页（标题＋当前图形）和根页（正文＋列表＋图形）各 1 页；PDFKit 可选中中文，例如「切线图形验收」「切线与导数·中文」；子页含 `y = x²`、`a = −1.25`、`切线斜率 −2.5`，PDF 中无侧栏、顶栏、搜索、导出按钮、页面底部区域和滑块。另用 48 块合成长页验证分页：共 4 页 A4，标题未孤立在页底，跨页段落连续，无裁字、漏段、重复或空白页。 |
| 窗口冲突和草稿下载 | 通过 | 同一浏览器上下文两窗口打开同一页 rev2。窗口一在正文加标记并保存，API 变 rev3；窗口二在旧副本上加标记保存，收到 409，显示「其他窗口已修改这页，请先下载草稿再刷新」及「下载本页草稿」「重试」按钮。下载的 JSON 草稿包含窗口二未保存的文字（旧 rev2）；刷新窗口二（接受 beforeunload 提示）后显示窗口一文字且不含窗口二文字；API 最终为 rev3 和窗口一文字。 |

## 旧项目存储格式

结论：旧 BlockNote 体验站使用浏览器 **localStorage**，不是 IndexedDB、文件或服务端。没有后端，也没有版本冲突协议。只读检查了旧项目的 `package.json`、`src/App.tsx`、`src/seed.ts` 和 README；没有读取实际 localStorage 值。

- 旧应用版本：1.0.0；BlockNote ^0.59.0、React ^19.3.1、Vite ^8.4.5。旧 README 说明内容在浏览器本地，刷新后还在。
- 存储键：`blocknote-showcase:v1`；值为一个 JSON 序列化后的 `Store`。键名带 `v1`，但记录内部没有 `schemaVersion`、`rev`、`updatedAt` 或删除墓碑；是整库覆盖写，约 240 ms 防抖。
- 页面变更后从 `editor.document` 取 BlockNote 块数组并随整页保存；`blocks` 中保存的是 BlockNote 默认 schema 的块（含 `id`、`type`、`props`、`content`、`children` 等）。

```ts
type Store = {
  pages: Page[]
  currentPageId: string
  theme: "light" | "dark"
}

type Page = {
  id: string
  title: string
  icon: string                 // Emoji 字符串；草稿默认 "📄"
  parentId: string | null
  blocks: ShowcaseBlock[]      // 来源于 editor.document
}

type ShowcaseBlock = PartialBlock<
  DefaultBlockSchema,
  DefaultInlineContentSchema,
  DefaultStyleSchema
>
```

关联规则：

- **页面父子关系只由 `Page.parentId` 指向 `Page.id` 决定**，与 BlockNote 的块级 `children`（同一个页面内的块嵌套）是两套独立结构。根页面是 `parentId === null` 或父 id 已不存在的页面；页面顺序按 `pages` 数组顺序。
- 初始预设页面 id 为 `home`、`reading`、`rereading`、`reading-method`、`week`、`design`、`whitespace`、`fragments`，默认打开 `home`。新建页面 id 形如 `page-<毫秒时间戳 base36>-<5 位 base36 随机串>`，`title` 为「未命名页面」，`icon` 为 `📄`，`blocks` 为 `[{ type: "paragraph" }]`，`parentId` 为创建时传入的页面 id（或 `null`）。
- 旧版演示 id 列表是 `welcome`、`blocks`、`nesting`、`child-a`、`child-b`、`grandchild`、`about`。迁移逻辑只要发现任意一个旧 id，就移除全部预设 id 与旧 id 的页面，换成新的 8 个预设页；保留其它自定义页面。若保留页的父 id 已不在保留集合里，就把其 `parentId` 置空；`currentPageId` 若失效则回退。
- 旧代码没有页面删除，也没有独立的 schema 版本号；`theme` 和 `currentPageId` 与页面数组放在同一个对象。localStorage 按浏览器 origin 隔离，默认约 5 MB 级配额，非项目数据目录。

虚构的两页示例（简化；实际 `blocks` 还带 BlockNote 生成的块 id 和完整 props）：

```json
{
  "pages": [
    {
      "id": "example-root",
      "title": "示例根页面",
      "icon": "📄",
      "parentId": null,
      "blocks": [
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "示例正文", "styles": {} }
          ],
          "children": []
        }
      ]
    },
    {
      "id": "example-child",
      "title": "示例子页面",
      "icon": "📄",
      "parentId": "example-root",
      "blocks": [
        {
          "type": "paragraph",
          "content": [
            { "type": "text", "text": "子页示例正文", "styles": {} }
          ],
          "children": []
        }
      ]
    }
  ],
  "currentPageId": "example-child",
  "theme": "light"
}
```

## 优先修复建议

1. **`/graph` 菜单的默认高亮项是「段落」，不是「抛物线与切线」。** 输入 `/graph` 后菜单同时出现「段落」和「抛物线与切线」，高亮在「段落」上，直接 Enter 会插入普通段落。原因：BlockNote 默认 Paragraph 项带别名 `paragraph`，查询 `graph` 经 `filterSuggestionItems` 模糊匹配到了该别名，且默认项排在自定义项前面；自定义项已有别名 `graph` 和 `tangent`。最短复现：新页空行输入 `/graph` → 直接 Enter → 得到段落而不是图形。建议把该查询的默认 Paragraph 过滤掉（如提供 `/graph` 专用菜单项并排除 paragraph），或把自定义项置于默认项之前；也可改用不会冲突的触发词。当前通过 ↓/点击「抛物线与切线」可正常插入，不阻塞其余验收。
2. **带图形的页面打印时会把淡蓝选中的框带入 PDF。** 当页面第一个块就是切线块时，BlockNote 初始选择会把它挂上 `ProseMirror-selectednode`（实测加载后该类数量为 1）；BlockNote 默认 CSS 用 `.ProseMirror-selectednode > .bn-block-content::after` 的背景和 inset box-shadow 画选中框，而项目的打印 CSS 又设置了 `print-color-adjust: exact`，因此图形周围出现很浅的蓝框。点击标题不能让该选中态消失（已实测）。最短复现：打开「切线图形验收」→ 打印/导出 PDF → 图形外有淡蓝色框。建议在 `@media print` 中清除 `.ProseMirror-selectednode` 的伪元素背景/阴影/轮廓，或在调用打印前让编辑器清除选择；这属于低优先级打印观感问题，不妨碍 PDF 中文、图形、无导航/滑块的验收。
3. **旧格式迁移要谨慎。** 旧数据无 schema 版本、更新时间或每页 rev，新应用使用服务端 SQLite/rev；两者不能直接互相覆盖。建议后续做一次显式、可撤销的导入：导入前完整备份旧 localStorage JSON，先 dry-run 校验每个 page 的 `id`、`parentId` 引用、blocks 结构与重复 id，再写入新 schema（例如增加 `schemaVersion`、`updatedAt`、`rev`，新 id 用 UUID）。旧的 `migrateLegacyPages` 采用“看到任意旧演示 id 就替换全部预设页”的策略，不要直接复用于新的服务端数据，以免误删用户在预设 id 下改过的内容。
4. **冲突草稿目前只能下载、不能导回。** 窗口二的冲突处理和草稿内容已通过验收，但 README 明确说明草稿与全库 JSON 暂无一键导入。若用户要继续编辑窗口二的文字，只能手工复制；建议后续给草稿导入/合并入口，或在界面上解释下一步。自动保存按整页 rev 检查，同一页不同块的并发编辑也会发生 409，这是当前版本的预期行为。
5. **运行环境提醒。** 这台机器的默认 shell `node` 是 22.22.0，不满足 engines 的 Node 24 要求；README 的实测版本是 24.24.0，而本机 Node 24.13.1 已验证可用。启动脚本不会自动切换 Node，建议启动前做版本检查或固定 Node 24 的 PATH/版本管理器配置。

## 补充观察（不影响通过结论）

- 在 headless Chrome 中点击「导出 PDF」会触发 `beforeprint`，但 `window.print()` 不会在该模式下完成；本轮用同一个应用的打印媒体直接调用 Chrome 的 PDF 输出完成验证，未把 headless 限制判为应用缺陷。真实浏览器中由用户选「另存为 PDF」。
- 长页跨页段落在 PDFKit 的纯文本抽取里会出现行序交错（视觉顺序正常，不算丢字）；视觉渲染逐页检查无裁字。自动做纯文本比对时需注意此抽取顺序差异。
- 未测范围：系统级断网（仅以请求拦截模拟）、实体打印机、Chrome/Chromium 以外的浏览器、其它操作系统、真实触摸/移动设备。
- 测试中生成的临时长页、冲突测试页仅存在于独立测试 NOTES_DIR，不在旧项目、真实数据或默认 `data/`；交付只有本报告。

## 后续变更（Git 协作准备）

- 经用户同意，在独立项目目录初始化 Git。`main` 为 `f55e560`（V0.1 原始基线），`ds/verify-01` 包含本报告（`01ba4e5`）与公网审核访问改动（`085d282`）；上方验收结论对应 `01ba4e5` 时的文件状态。
- `server.mjs` 新增可选 `PUBLIC_ORIGIN`：未设置时仍只允许本机 Host/Origin；设置后只额外允许该源的 Host 与同源 Origin，其他跨源写入仍返回 403。该改动仅用于用户要求的 ChatGPT 审核访问，已通过 `npm test`（3/3）和对本地/公网 Host/Origin 的黑盒检查；不改数据格式和界面。
- Git 管理准备没有迁移旧项目数据，也没有改动旧项目。
