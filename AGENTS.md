# dsh-workbench-plus 开发说明（供本目录内所有会话使用）

本目录是 **DSH Desktop 插件 `dsh-workbench-plus`（工作台增强）** 的包根目录。
它由 `dsh-sidebar-plus` 0.1.0 演化而来（改名 + 新增能力）。安装形态以 profile 里的依赖为准：当前发布流程产出 tgz 快照（`file:`），开发迭代可切成 `link:` 指向本目录。修改前先读完本文件。

## 能力边界

四块互不依赖的能力，任何一块发现第一方契约缺失都必须 fail-open（保留 DSH 原生行为，不报错、不崩溃）：

1. **Shell 自动识别**：探测 PowerShell 7 / Git Bash / MSYS2 / Cygwin / Nushell / WSL，追加到「新建终端」菜单，保留 DSH 原有项与顺序。
2. **右侧栏停靠**：只做「右侧 / 底部」两种停靠，底部只铺对话区底部、左侧栏保持整列高度。
3. **本地链接打开**：Markdown 里的 `file:///…` 链接点一下就打开——侧栏能渲染的格式（md/txt/代码/图片/pdf）走**侧栏预览**，其余交给系统默认程序；右键弹出 DSH 原生文件菜单。
4. **会话状态条**：侧栏底部按「待确认 / 未读 / 运行中 / 今日」汇总会话，有内容才显示、每个 chip 固定语义色，点开跨工作区列出命中行、点击直达；设置页在「设置 → 工作台增强」，含外观（5 样式 × 6 配色 × 3 圆角，含自定义）。

## 目录结构

| 路径 | 内容 | 说明 |
|---|---|---|
| `package.json` | 插件清单 | `name` / `main` / `exports` / `dsh` 是安装契约 |
| `lib/index.js` | Host 半 | 包装 `terminalController.shells()`，合并后返回，卸载恢复；`Config` 必须同时在具名与默认导出上 |
| `lib/config.js` | Host 设置 schema | `linkEnabled` 的 volatile 标记与活引用解包，详见「插件自身设置」 |
| `lib/shells.js` | Shell 探测纯逻辑 | 只依赖 Node，测试直接引用 |
| `lib/client.js` | Client 半 | **手写** `window.__ModuleLoader__` bundle，无构建步骤 |
| `locale/` | 卡片文案 | zh/en JSON |
| `cordis.patch.yml` | bundle patch | `id` 必须与 `package.json name`、client bundle `id` 三者一致 |
| `test/` | `node:test` 单测 + `fixtures/ui/` 浏览器回归夹具 | 当前 253 条单测，必须保持全绿 |
| `scripts/` | 发布/浏览器校验脚本 | `ui-layout-check.mjs`（headless Chrome，121 项断言）、`verify-pack.mjs`（市场资产 + 打包内容 + 干净安装，不发布） |
| `.github/workflows/ci.yml` | GitHub Actions | 语法检查 → 单测 → 真实浏览器布局回归 → 打包校验，全部通过才算绿 |
| `docs/` | 设计与审计文档 | 索引见 `docs/README.md` |

## 常用命令

```powershell
cd D:\dshplugin\dsh-workbench-plus
npm ci            # 只安装本地测试依赖 @deepseek-ai/schemastery → test/stubs/schemastery（干净 clone / CI 必跑）
npm test          # node --test test/shells.test.mjs test/client.test.mjs test/statusbar.test.mjs test/skill.test.mjs（253 条）
npm run test:ui   # node scripts/ui-layout-check.mjs —— headless Chrome 真实浏览器布局/配色回归（121 项断言，需本机 Chrome/Chromium/Edge，可用 WBP_CHROME_PATH 覆盖）
npm run verify:pack # node scripts/verify-pack.mjs —— 市场截图资产校验 + npm pack 内容白名单 + 干净目录安装 tgz（不发布）
npm run verify    # check + test + test:ui + verify:pack
npm run check     # node --check 四个 lib 文件 + scripts / 浏览器夹具
```

## 修改与生效

- Client 半（`lib/client.js`）由 DSH 的 client-hmr 监听，保存后自动重载；若未生效，请用户**完全退出并重开 DSH**（Ctrl+R 不会重载插件）。
- Host 半（`lib/index.js`、`lib/shells.js`）改动需要用户在 Plugins 页关闭再开启插件，或重启 DSH。
- 插件启停只走 Plugins 页 / `plugin_manager`；不要手改 profile 的 `package.json` bundles。

## 本地链接打开（第三块能力）的实现要点

**背景**：DSH 的 Markdown 渲染器只给 http(s) 链接挂 `openExternalLink`；`file:` 目标既不在外部链接白名单，也不被「本地文件」分支接管（它 `URL.canParse` 成功），最终渲染成一个**没有 click 处理、没有 target 的普通 `<a>`**。主进程 `setWindowOpenHandler` / `will-navigate` 只对 http(s) 调 `shell.openExternal`，其余一律 `preventDefault()` 且无兜底 —— 表现为「长得像链接、点了没反应、也不报错」。

**做法**：在 document 上做**捕获阶段** click 委托，命中 `a[href]` 且能解码成本地路径时，`preventDefault` + `stopPropagation`，改走 Host 既有的 `session.openWorkspacePath`（→ `explorer.exe "<file-uri>"` → 系统按 `.html` 关联用默认浏览器打开，frameset 也能完整渲染）。

**关键约束**：

- **DSH 0.3 把打开本地文件的 Remote 从 `session.openWorkspacePath` 换成了 `remote.desktopFiles.open({ path, action: "open" })`**（`dsh-api-workspace-files/src/desktop-files.ts` 的 `@Remote open`）。两个面都在不同命名空间上，一个宿主只会有其中一个：`installHostPathOpener` 绑 0.3 的新面，`installLegacyHostPathOpener` 只在槽还空着时绑 0.2.x 的旧面。返回值形状一致（`{ ok, error }`），调用方无需分支。0.3 上新面会自己做 `verifyDesktopPath`（把路径映射回 Host 并比对），所以缺文件的判定仍由 Host 给。
- 只劫持 **plain primary click**；带 Ctrl/Cmd/Shift/Alt 或非左键一律放行，保留浏览器原生「新标签打开」语义。
- `NATIVE_LINK_SCHEMES` 里的协议（http/https/mailto/tel/javascript/vbscript/data/blob/dsh-resource/dsh-app）一律不碰。
- **拿不到 Host opener 时不要 claim**：claim 了却没有后备动作，就会把「没反应」升级成「没反应，而且原生行为也被吞了」。
- `remote.session` 是嵌套 Remote 命名空间，必须在**自己的 `ctx.inject(["remote", "remote.session"], …)`** 里绑定；直接读 `ctx.remote.session` 会抛 `cannot get property ... without inject`，且不要塞进插件级 `inject` 数组（会让整个 fiber 卡在 pending）。
- 纯函数 `decodeLocalFilePath` / `isNativelyHandledScheme` 与 `installLocalLinkOpener` / `installHostPathOpener` 都挂在 `__internals` 上，测试直接覆盖。

## 会话状态条（第四块能力）的实现要点

**背景**：第一方侧栏给每个会话行画一个状态点（待确认 / 运行中 / 完成未读），但它只存在于**行内**。侧栏有十几个工作区目录，折叠起来以后状态完全不可见 —— `GroupNode` 只有 `sessionCount` 和 `expanded`，没有任何聚合字段，且折叠时 `sessions` 是空数组。这不是插件漏做，是第一方没有这个能力。

**做法**：注册 `sidebar.footer.action`（**list** 型，可与 cost-meter / oh-my-claude 等共存），从插槽自带的标准 props 读三份快照，不新增任何 `ctx.inject`：

```js
props.useSessions(state => state)      // 会话列表、updatedAt、retainedBy
props.useWorkspaces(state => state)    // 工作区分组、archivedSessionIds
props.useSessionStatus(state => state) // Map<id, {running, pendingInteraction, completionUnread}>
```

**状态优先级（与第一方行内点完全一致，不允许自创）**：待确认 → 运行中（含子代理）→ 完成未读 → 有新活动 → 空闲。

**「未读」是两个来源的并集**：`status.completionUnread === true`，**或** `updatedAt` 大于本地记录的 `lastSeen`。前者只管「跑完时你不在这个会话」，后台排队、子代理结算、其它窗口改动都只移动 `updatedAt` 而不置标志，所以要靠后者补。`lastSeen` 存 localStorage（`dsh.workbench-plus.seen.v1`，上限 400 条），**首次见到的会话只建基线**，否则新装当天会满屏未读。

**醒目度**：**每个 chip 固定自己的语义色**（默认 `native` 配色：待确认橙 / 未读绿 / 运行中灰，与第一方 StateDot 的 warn-primary / success-primary / label-tertiary 一致；其余四套预设保持各自色值），互不影响；计数是实心胶囊而不是灰色小字 —— 这正是原参考实现的问题（灰色数字被旁边的状态灯盖过）。0.4.x 曾用「整条跟随最强一档」的做法，已废弃：关掉某个开关后整条会变色，用户无法靠颜色记忆含义。`hideZero` 不是用户开关：计数为 0 的 chip 一律不渲染，全 0 时整条不渲染，避免在侧栏底部留一行永久噪音。

**设置**：`settings.section` + `settings.section.icon`（都是 list 型）。开关存 `dsh.workbench-plus.v1` 的 `statusBar` 字段，与既有的 `position` / `height` 同一个对象；`normalizeStatusBar` 给缺失字段补默认值，所以旧存档升级不需要迁移。`today` 默认 **off**（批量计数，不催人）；`pulse` 默认 **on**，但 `prefers-reduced-motion` 下自动关闭。

**关键约束**：

- **不要给 `[data-slot="sidebar.footer.action"]` 写样式**：那是共享出口，会连带改动同插槽其他插件的条目（参考实现在这里用了 `!important`）。所有选择器必须以 `.wbp-` 开头。**唯一例外（0.9.20）**：DSH 0.3 的第一方 `.footerActions` 是一条**不换行**的横向 flex 行（`.footerActions { display:flex }`），`ds-harness-remote`（`footer-lane.ts`）和 `dsh-agent-arena` 都按「单行 seat」契约排版（Remote 在 seat 数 >2 或宽度不够时切 36px 纯图标，Arena 宽条 `flex:0 1 auto;width:fit-content` 会被挤压截断）。`dsh-cost-meter` 的 `client.ui.js` 自带一条 `[data-slot="sidebar.footer.action"]:has(>[data-cm-sidebar-card],>[data-slot-item]>[data-cm-sidebar-card]) { display:flex!important;flex:1 1 auto;min-width:0;flex-wrap:wrap;align-content:flex-start }`，只在它自己的卡片挂载时把共享出口变成可换行容器。**禁用 cost-meter 后这条规则消失**，本插件 `.wbp-bar` 的 `width:100%` 作为 nowrap 行的 flex item 会被压到 Remote/arena 右侧剩下的宽度里（filled 样式 chips 竖排；glyph 样式还挤得下），同时 Remote 的 `footer-lane.ts` 把本插件算作第 3 个 seat 而切成纯图标、arena 被挤压截断。为此 0.9.20 加了唯一一条触碰共享出口的规则：`[data-slot="sidebar.footer.action"]:has(> [data-slot-item] > .wbp-bar) { display:flex!important; flex:1 1 auto; min-width:0; flex-wrap:wrap; align-content:flex-start; }`，只在本插件**宽条**存在时恢复换行（折叠 `.wbp-rail` 不命中），只改 flex 流，不给任何其他条目设颜色/尺寸/字体。该选择器结构已按第一方 `dsh-client-ui-slots` 的 list 出口 DOM（outlet > `[data-slot-item]` display:contents > 插件根元素）与 cost-meter 生效中的同构规则核对。**不要扩大这条规则的作用范围**（比如去掉 `:has(... > .wbp-bar)` 改成常驻），改它必须同步 `test/statusbar.test.mjs` 的回归用例（断言只有一条规则触碰共享出口且只改 flex 流）。
- 弹层用 `position: fixed`：侧栏容器会裁掉绝对定位的子元素。
- **弹层跟随与自动关闭（0.9.21）**：`popupOpen = popoverShouldShow(open, settings.enabled === true, visible, mode)` 是弹层是否存在的唯一判据（渲染、外部点击/Esc 监听、`aria-expanded`、chip 高亮共用）。当前 chip 因计数归零 / 开关关闭 / 整条禁用从 `visible` 消失时，`popupOpen` 立即为 false，另一个 effect 把 `open` 状态复位为 false（避免计数恢复后幽灵重开）。`open` 为 true 且 `popupOpen` 时，`installPopoverPlacementFollower(barRef, setPlacement, window)` 用 **requestAnimationFrame 循环** 每帧读取 `barRef.current`（宽条与折叠 rail 互换后 ref 指向新节点）和 `window.innerWidth/innerHeight`，经 `barPopoverPlacement` → `placeBarPopover` 计算新位置；`samePopoverPlacement` 比较 left/bottom/width，相同则返回旧对象避免每帧 render；同时挂 window `resize` 监听作无 rAF 时的回退。effect 返回的清理函数必须停止循环、取消待执行帧并解绑监听。`openWith` / rail 点击仍保留一次即时的 `place()`；不要退回只在打开时算一次位置。事件与效果都放在 early return 之前，不能破坏 hooks 顺序。回归：`test/statusbar.test.mjs` 的「popover placement」「popover lifecycle while open」覆盖纯函数、假调度器（锚点替换、窗口变宽、去重、cleanup、无 rAF 回退、无 window 不报错）与源码接线断言；真实浏览器布局测试在 `test/fixtures/ui/`。
- 三个快照 hook 任一缺失就**整条不渲染**，不是渲染空壳。
- 状态条注册放在自己的 `try/catch` 里，失败只 `console.warn`，不影响另外三块能力。

**预览（测试数据）**：状态条「没有内容就整条隐藏」是设计行为，但也意味着新装看起来和装坏了一样。设置页的「用示例数据预览」开关把 `buildPreviewSnapshot()` 造的样例快照喂给同一条渲染路径，所以栏和弹层都能直接点开查看。要点：

- 样例行 id 一律带 `PREVIEW_PREFIX`（`wbp-preview-`），`isPreviewId()` 判定后**不调用 `openSession`**，绝不把假 id 交给 Host。
- 预览是**会话级状态，不落盘**：刷新即恢复真实数据，不进 `normalizeStatusBar` 的持久化字段。
- 预览时机下即使三个 hook 都不存在也要能渲染（样例数据不需要宿主），这是唯一允许绕过 hook 检查的路径。
- **真实数据永远优先**：一旦 `hasRealAttention()` 判定真实数据里出现待确认/未读/运行中，立即自动关掉预览（并回写开关），绝不把真实提醒遮在示例后面。`today` 不参与判定——它几乎总是非零，会让预览一开就退。
- 设置页读取走 `getSettings()` **而不是 `props.settings`**：注册注入的是 reader 函数，直接读属性会让开关永远停在默认值（已修，见 0.4.1）。
- **外观系统（0.5.0）**：五套样式（`solid` 白底细边 / `filled` 实心强调 / `dots` 极简圆点 / `gradient` 渐变柔光 / `glyph` 仅图标和数字）× 六套配色（`native` / `default` / `cool` / `soft` / `strong` / `custom`）× 三种圆角（`pill` / `small` / `square`），全部由 `data-style` / `data-palette` / `data-radius` / `data-solid` 四个属性驱动，改设置只换属性不重注册。**每个 chip 的颜色是固定的**（`--wbp-c` 由 `data-chip` 决定），不再有整条跟随最高优先级的 tone —— 那是 0.4.x 的行为，会导致"关掉某个开关后整条变色"，用户无法记忆颜色含义。`native` 是 0.9.15 新增的默认配色，三个令牌与第一方 StateDot 一致（待确认 `state-warn-primary`、未读 `state-success-primary`、运行中 `label-tertiary`，随主题解析）；`default` / `cool` / `soft` / `strong` 四套预设的色值**保持原样**，所以升级后用户已选的配色不会变 —— 不要改这些旧色值，要改只能改 `native`。旧 `default` 的键名不变、只把显示名从「默认」改成「经典（Classic）」，所以升级前选了「默认」的用户存的值仍是 `default`，界面上看到新名字、颜色不变。`default` 配色仍是基础 `.wbp-bar` 规则本身，所以它没有 `data-palette="default"` 选择器（测试已按此断言）；`native` 有独立的 `[data-palette="native"]` 规则。`glyph` 样式（0.9.16）放在「外观」tab 的「样式」组里而不是圆角（0.9.18 起 tab 叫「会话状态条」、组叫「样式」，避免两个标题都叫「外观样式」）：chip 不画容器与文字，只显示 `.wbp-glyph` 图标（小点 = StateDot 10px 槽 / 6px 核心；运行中 = 复刻的 OngoingLoader 14px 转圈，`.wbp-glyphRotor` / `.wbp-glyphArc`，`prefers-reduced-motion` 下停）加数字；图标和数字取 `--wbp-c`（跟随配色）。选中 `glyph` 时圆角组通过 `choiceGroup(..., disabled)` 置灰并显示 `settingRadiusOff` 提示，已存的 `radius` 值保留、切回其他样式恢复。新增样式/配色/圆角必须同步：`BAR_STYLES` / `BAR_PALETTES` / `BAR_RADII` 常量、`normalizeStatusBar` 的白名单、CSS 规则、以及 `PALETTE_SWATCHES` 的三色预览。
- **状态条弹层的行标记跟随配色与样式（0.9.19）**：`.wbp-dot` 不再写死第一方令牌，改用 `--wbp-dot-c`（`warning` → `--wbp-a`、`ongoing` → `--wbp-r`、`done` → `--wbp-u`、`idle` → `state-idle-primary`）；`glyph` 样式下 `.wbp-pop[data-style="glyph"] .wbp-dot` 变成 10px 槽位 / 6px 核心的原生小点，`ongoing` 行渲染 14px 转圈（复用 `.wbp-glyphTrack/Rotor/Arc`，`prefers-reduced-motion` 下停）。`.wbp-pop` 与 `.wbp-rail` 各自带 `data-style` / `data-palette` / `data-solid`，配色变量规则的选择器为 `.wbp-bar, .wbp-rail, .wbp-pop` 与 `.wbp-bar[data-palette="x"], .wbp-rail[data-palette="x"], .wbp-pop[data-palette="x"]`；折叠窄条的 `data-tone` 颜色也改用 `--wbp-a/u/r`。改配色变量选择器时同步测试里的匹配正则。
- **不要用 `bg-layer-1/2/3` 或 `bg-base` 画控件底色**：浅色主题下这四个令牌**全部解析成纯白** `rgb(255,255,255)`，画在白色设置卡片上就是"开关消失"。关闭态的开关轨道用 `state-idle-primary`（浅色 `rgb(212,212,212)` / 深色深灰），计数胶囊用 `interactive-bg-active`，说明块用 `interactive-bg-hover`。只有弹层可以用 `bg-layer-1`，因为它同时有边框和阴影把边界画出来。这个坑真实发生过一次（0.4.1 的开关在浅色下完全不可见，用户以为功能没做），已有回归用例 `never paints a control with a background that equals the card in light mode` 守着。

## 设置页：右侧边栏两个开关（0.9.23）

设置页在 `StatusBarSettings`（`settings.section`）里画自己的 tab strip，现在三页签：`会话状态条`（`tabAppearance`）、`本地文件链接`（`tabFiles`，0.9.23 从「本地文件打开」改名）、`右侧边栏`（`tabSidebar`）。**页签名都是名词，别把 `tabFiles` 改回动词短语；页内文案只说本插件的行为，不替其他侧栏插件表态。**

- 第三页 `SidebarSettings` 两个分组：`停靠`（`sidebarDockSection`）→ `启用底部停靠`（`sidebarDockEnabled` / `sidebarDockEnabledHint`）；`终端`（`sidebarTerminalSection`）→ `启用终端自动识别`（`sidebarShellEnabled` / `sidebarShellEnabledHint`）。两个 `role="switch"` 按钮由 `getDockEnabled()` / `getShellEnabled()` 读状态，`onToggle("dockEnabled" | "shellEnabled", bool)` 写回；`subscribe` 刷新状态。注册 `settings.section` 的 `inject()` 必须同时提供这两个 getter，`DockMenuItem` 的 `inject()` 要有 `getDockEnabled`。
- 前端偏好（localStorage `dsh.workbench-plus.v1`）：`prefs.dockEnabled` / `prefs.shellEnabled`，在 `normalizePrefs` / `writePrefs` 两处都显式列出；缺省为 `true`，只有严格 `false` 才算关（与 Host `linkEnabledOf` / `shellEnabledOf` 的「not false = on」一致）。不要用 `!!value`：那会把老 profile 的缺省值或脏值误判为关。
- **底部停靠开关（即时）**：`toggleSetting("dockEnabled", …)` 改 prefs → `persist()` → `applyDockEnabled()`（`prefs.dockEnabled !== false ? dock.start() : dock.dispose()`）→ `notifySettings()`。`dock.dispose()` 的既有清理就是全部回滚：去掉 `data-dsh-dock-position` / 高度 / 宽度变量、`data-dsh-dock-dragging`、对话列 marker、拖拽手柄；清掉心跳 / resize 监听 / rAF / drag 状态。启动时 `ctx.effect` 也先 `applyDockEnabled()` 再返回 `dock.dispose()` 清理：**关闭时开机不 start，`dock.dispose()` 在 `!started` 时直接 return**。关闭期间不清 `prefs.position` / `height`，再次打开走同一个 `dock.start()`，按保存的位置和高度恢复。`togglePosition()` / `resetHeight()` 开头都要 `if (prefs.dockEnabled === false) return`；`DockMenuItem` 在 `getDockEnabled() === false` 时直接 `return null`（两行停靠操作都不渲染，别留灰项）；getter 抛错时 fail-open 仍显示原菜单。别改成卸载/重装 wrapper 或清掉 `DOCK_CSS`：样式表常驻但无属性时是 inert。
- **终端自动识别开关（Host 侧，下一次 `shells()` 调用生效）**：Config schema（`lib/config.js`）加第二个 volatile 字段 `shellEnabled`（`SHELL_ENABLED_FIELD`，默认 `true`）；`shellEnabledOf(config)` 与 `linkEnabledOf` 同一套活引用解包。`apply(ctx, config)` 给 `installShellDiscovery` 传 `enabled: () => shellEnabledOf(config)`；`patchedShells` **每次调用**都先读这个 predicate，`false`（或读取抛错，fail-open）时直接 `return await original.call(controller, agent, signal)` —— **不探测、不合并、也不移除其他包装器**。开启时仍按原逻辑 `discovery.read()` + `mergeShells`。浏览器用 `syncHostFlag(field, enabled, label)` 泛化旧的 `syncLinkEnabled`（保留 `syncLinkEnabled` / `syncShellEnabled` 两个薄包装，`form.set(field, value)` / `form.mutate` 的键是 `ENTRY_ID`）；`shellEnabled` 写回后 Host 在下一次 `terminalController.shells()`（即下次打开「新建终端」菜单）读到，已打开的菜单不会自己刷新，打开中的终端不受影响。`cordis.patch.yml` 同时 seed `linkEnabled: true` 与 `shellEnabled: true`。`installTerminalKeepMounted`（标签保活）不属于这个开关，继续常开。
- 测试（`test/client.test.mjs`、`test/statusbar.test.mjs`、`test/shells.test.mjs`、`test/skill.test.mjs`）：prefs 默认 / 往返 / 非法值；`DockMenuItem` 隐藏与 fail-open；运行期关→开→关停靠（DOM marker / 手柄 / 定时器全清、position/height 保留、关时回调 no-op、再开恢复）；`dockEnabled:false` 开机无心跳；shell 开关写 `configForms` 的 `['workbench-plus','shellEnabled',false/true]`；`SidebarSettings` 渲染两个 switch、各自写入对应 key；Host `installShellDiscovery` 的 enabled 开关（off 不读 discovery、抛错回 stock、再开恢复合并）；Config 两字段 volatile / 默认值。
- 这一版是 **仅本地验证**，未提交/未推送/未发 npm。改完需 `npm run check && npm test && npm run test:ui && npm run verify:pack`，`npm pack` 后用 `plugin_manager install_bundle(file:…)` 安装；需要完全重开 DSH 才加载新的 Host 侧 Config / 包装器（Client 热更新通常只换浏览器半边，Host 的 `shellEnabled` 字段要重启后才出现在真实 runtime schema 里）。

## 自定义配色（0.9.24）

- `BAR_PALETTES` 末尾新增 `custom`；`statusBar.custom = { awaiting, unread, running, today }` 存 hex（小写 `#rrggbb`）。默认值 `DEFAULT_CUSTOM_PALETTE`：前三个 = 经典配色 `#f59e0b` / `#7c3aed` / `#4176e6`，`today` = `#61666b`（中性）。`normalizePaletteColor(value, fallback)` 接收 6 位 hex（`#` 可省），非法用 fallback；`normalizeCustomPalette(raw)` 逐键回退；`normalizeStatusBar` 带 `custom`，旧存档缺字段自动补默认。`custom` 随 `writePrefs` 一起持久化。
- 「今日」只在 custom 模式下参与取色：基础 `.wbp-bar, .wbp-rail, .wbp-pop` 加 `--wbp-t` / `--wbp-t-soft` 默认 tokens；`.wbp-bar[data-palette="custom"] .wbp-chip[data-chip="today"] { --wbp-c: var(--wbp-t); --wbp-soft: var(--wbp-t-soft); }`；五套预设的 today 规则保持中性色不变。
- 自定义颜色通过 `customPaletteVars(custom)` 变成 8 个 CSS 变量（a / u / r / t 及 soft = `color-mix(in srgb, <hex> 12%, transparent)`）；`StatusBar` 里计算 `customVars`，以内联 `style` 同时放到 `.wbp-pop`、`.wbp-rail`、`.wbp-bar`，`data-palette="custom"` 继续设置。非 custom 时 `customVars` 为 null，不内联。
- `paletteGroup(current, custom)`：custom 色卡显示四色（含 today），其它预设有各自 3 色；每个 swatch 加 `data-palette` 便于测试/样式。`appearancePanel` 调用 `paletteGroup(settings.palette, settings.custom)`，并在 custom 选中时于色卡下插入 `customPaletteEditor(settings.custom)`（`.wbp-customPalette` / `.wbp-customColorRow` / 原生 `.wbp-customColor` 色块 / `.wbp-customHex` 十六进制输入 / `.wbp-customPaletteReset` 恢复默认）。脚注 `customPaletteFoot`。
- 写入：色块 input 的 `onChange` → `commitCustomColor(key, value)` → `commit("custom", next)` → `props.onToggle("custom", next)` → `toggleSetting` 写 `prefs.statusBar.custom` 并 `normalizeStatusBar`。hex 文本为非受控、以 `key=colourKey+":"+value` 重挂；有效 hex 在 blur / Enter 提交，非法在 blur 还原并标记 `data-invalid`，不写存储；「恢复默认」写 `defaultCustomPalette()`。**没有自动对比度**（用户明确不用）；「今日」只在自定义模式可改。
- 测试：`test/statusbar.test.mjs` 的 `custom palette` 覆盖默认 / 校验 / 存储 / 变量 / CSS / 四行编辑器与写入 / 重置 / 源码接线；`test/client.test.mjs` 有 settings handler 持久化 custom 的集成用例；真实浏览器 `layout-checks.js` 检查 custom 的 chips（含 today）、弹层行点、折叠 rail；`scripts/ui-layout-check.mjs` 的 `customStyleAttr()` 生成等价内联变量。当前 253 单测 / 121 UI 断言。设计预览在 `%TEMP%\wbp-custom-palette-preview.html`（不进仓库）。0.9.24 仅在本地打包安装验证，未提交/未发布。

## 更多工具菜单（右侧栏停靠）

右侧栏起始页 → **更多工具** 里的行由 `DockMenuItem` 用第一方 `MenuItemButton` 渲染（`icon` 属性传入 SVG）。行的结构固定为：`[icon 列 14px] 6px [label]`，`.itemIcon svg` 会把任意 SVG 缩到 14×14，颜色取 `--dsw-alias-menu-icon`（`currentColor`）。

- **0.9.22 给 `重置底部面板高度` 加了前置图标（选定方案 A「底栏复位」）**：`ResetHeightGlyph()` = 回转箭头（Lucide rotate-ccw 几何在 16 网格上重排，`transform="translate(3.56 1.96) scale(0.37)"`、strokeWidth 3.05、圆头圆角、`stroke="currentColor"`）+ 底部圆角基线 (`rect x=3.15 y=11.8 w=9.7 h=1.5 rx=.75 fill=currentColor opacity=.5`)。「将面板停靠回右侧/下方」仍用 `DockGlyph`；两者同为 16×16 viewBox、同套 1px 线条语言，在菜单里都以 14×14 显示、中心落在同一图标列（x=15px），文字起点 x=28px。**之前 reset 行没有 `icon`，`MenuItemButton` 不预留图标列，文字从 x=8px 起，比相邻行靠左 20px** —— 别把 `icon` 漏回；也不要硬编码灰色（`currentColor` 同时管浅/深主题）。`test/client.test.mjs` 的「More tools row」有像素级锁定：行要有 `ResetHeightGlyph` 作为 `icon`、SVG 的 viewBox / transform / strokeWidth / 两条 path d / 基线 rect / opacity 均与设计一致、且无 `#hex`/rgb/hsl 字面色。设计预览是临时 HTML（`%TEMP%/wbp-dock-menu-icon-preview.html`），**不进仓库、不是市场截图**；实现若改几何，要同步预览与测试。

## 预览分级（第三块能力的补充）

**背景**：第一方对**裸路径**（`D:\a\b.md`）有 `fileMentions` 机制，左键走**侧栏预览**；但 `file:///` 协议链接不在其中，被本插件接管后一律送到 OS。结果是同一个 .md 文件，写成裸路径能预览、写成 file:// 就交给记事本 —— 不一致。

**做法**：`file:` 点击先判断能否侧栏预览，能则用第一方 `sidebarRight.openResource`，不能才走 `session.openWorkspacePath`。

- 判断**只看扩展名**，不嗅探内容。读文件看 `<frameset>` 会给每次点击加一个往返，而预览渲染不了时侧栏自己会显示错误，比在这里猜好。
- `shouldPreviewInSidebar(path, previewAvailable)`：`previewAvailable === false` 时一律不预览；未知扩展名走 OS（fail-open 到旧行为），因为渲染不了的预览等于点击失效。
- `SYSTEM_ONLY_EXTENSIONS` 优先于白名单：`.docx/.xlsx/.pptx`（第一方 documentpreview 渲染不了，会开空标签）、压缩包与安装包、音视频播放器。
- **回退策略**：`openResource` 是同步 void，内部 `require()` 在「无 tab 类型认领该地址」或「侧栏未挂载」时**抛错**。插件捕获后返回 false，调用方接着走 OS —— 所以预览失败不会让点击变成没反应。
- 地址格式 `dsh-resource://file/session/<sessionId>/<path>`：段级编码，冒号保留给盘符，`#`/`?`/空格可往返。没有 sessionId 时不预览（该地址需要 Session 语境）。
- `sidebarRight` 用 `ctx.get` 拿，**不进插件级 inject**（嵌套命名空间塞进 inject 会让 fiber 卡 pending，见上文铁律 2）。

## 注册 skill（Host 半）

插件可以往 `ctx.skills` 注册 provider，让模型知道本插件的输出约定。我们的 `local-file-links` 就是这么来的：渲染器只把 `[名](file:///…)` 变成可点击链接，模型不知道这件事，所以需要一条 skill 告诉它。

**铁律：服务走 `ctx.inject`，不要放插件级 `inject`。**

```js
export const inject = []                    // ✅ 保持空

function installSkillRegistration(ctx, log) {
  ctx.inject(['skills'], (scope) => {        // ✅ 运行时注入
    const skills = scope.get('skills')
    if (!skills) return
    registerLocalFileLinkSkill({ skills }, log)
  })
}
```

```js
export const inject = ['skills']            // ❌ 整个插件会卡死
```

插件级 `inject` 是**硬性前置条件**：服务必须在 `apply()` 之前就绪，否则 fiber 停在 pending，**`apply` 一次都不会被调用**。表现是插件在 Plugins 页显示「运行中」，但所有功能都不生效，**且没有任何日志**。

这个坑真实发生过：0.7.1 声明了 `inject: ['skills']`，结果 skill 没注册、Shell 探测也没跑、连诊断文件都写不出来。排查浪费了 4 个版本——因为一直在猜「服务名对不对」「作用域对不对」，而真正的问题是 **`apply` 根本没执行**。

**排查顺序**（按这个顺序，不要跳）：
1. `apply` 执行了吗？——在 `apply` 开头写一个文件，看它出不出现
2. 写文件的代码能在 ESM 里跑吗？——`require` 不存在，用 `import { writeFile } from 'node:fs/promises'`
3. 服务拿到了吗？——在 `ctx.inject` 回调里打日志
4. 注册返回的 provider 被接受了吗？——`list()` 的长度

注册逻辑本身可以用一个假 registry 离线验证（`test/skill.test.mjs` 就是这么测的），不需要启动 DSH。

**其他约束**：
- 名字必须匹配 `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`
- `invocation: { modelInvocable: true, userInvocable: false }`——模型自己加载，不给用户命令入口
- `get()` 返回的对象必须含 `name` / `description` / `invocation` / `source` / `provider` / `content`
- skill 正文放在 `skills/` 下，**`package.json` 的 `files` 必须列 `skills`**，否则打包后读不到

## 插件自身设置（Host `Config` / volatile）

本地链接开关要同时被浏览器和 Host 看到：浏览器负责拦截点击，Host 负责决定是否注册 `local-file-links` skill。跨进程唯一的通道是本插件自己的 `Config` 字段 `linkEnabled`（`.volatile()` 标记 → 浏览器用 `ctx.configForms` 写、值存进 profile、loader 以活引用交给 `apply()`）。

**两个坑都真实发生过，加起来赔了 8 个版本（0.9.0–0.9.7），而且都是静默失败：**

1. **`Config` 必须挂在默认导出上。** loader 装载插件时先做 `exports.default ?? exports` 解包（`cordis-plugin-loader` 的 `unwrapExports`），`dsh-settings` 再从 `fiber.runtime.Config` 取 schema。只要写了 `export default { apply }`，具名导出的 `Config` 对设置系统**完全不可见**：namespace 不出现，前端读到 `status: "unavailable"`，每次写回 `accepted: false`，控制台没有任何报错。正确写法是 `export default { Config, apply }`（对照 `dsh-commandcode-goat` 的 `export default { name, inject, Config, apply }`）。
2. **schemastery 的节点是可调用函数，不是普通对象。** `typeof schema` 是 `'function'`。用 `typeof field !== 'object'` 做类型守卫会把每个真实节点判成 unsupported，`.volatile()` 一次都没执行，schema 保持未标记 —— 症状与第 1 条一模一样。

**其余约束**：

- **开关是即时的，不要退回「按开关决定是否注册」。** provider 常驻注册，`list()` 每次现读 `linkEnabledOf(config)`；`loader/volatile-update` 里调 `control.invalidate()` 让 `dsh-skill` 的 catalog 缓存失效，而 `dsh-tool-skill` 在每轮 `agent/pre-step` 都会重建 catalog，所以下一轮模型就看到新状态。关掉时 `list()` 返回 `[]`、`get()` 返回 `undefined`，模型看不到也不会写死链。0.9.8 及以前是「关就不注册、开就必须重启」，0.9.9 去掉了这个重启。
- **光有 skill 不够，规则还要进系统提示。** skill 的 catalog 只有一行 description，正文按需加载；干净 VM 里的一次会话正是只看 description、把文件名排成表格、一条链接都没有（0.9.10 实测）。所以 `installPromptGuidance()` 通过 `ctx.inject(['systemPrompt'])` 注册 `workbench-plus:local-file-links` 段：`text` 是函数，每次组装时按活引用返回规则或空串（关掉即消失），`order: 8950` 落在第一方 deliverable 文件引用之前，`interpolate: false` 让示例保持字面量。服务缺失时 fail-open，只保留 skill。
- 同上，**skill 的 description / whenToUse 必须把「列目录、表格」写进适用范围**：旧文案的 “e.g. a report, log, screenshot” 让模型把文件清单判成「顺带提及」而跳过。现在两处口径一致。
- `.volatile()` 返回**新节点**（`Schema(this)` 克隆），必须写回 `dict[key]`，否则标记丢失；它会保留 `meta.default`。
- volatile 字段在 `apply()` 里拿到的是活引用 `{ get() }`，不是布尔值；读取走 `linkEnabledOf()` 解包。
- `.volatile()` 从 schemastery 3.18.4 起才有；部署解析的是 profile 自己的副本，所以 `fieldVolatility` 先探测再标记，旧副本下宁可不给表单也不能导入即崩。
- 离线验证不需要启动 DSH：`test/stubs/schemastery` 把节点做成可调用函数、`volatile()` 返回新节点，`test/skill.test.mjs` 断言 `fieldVolatility === 'configured'` 与 `meta.volatile === true`。**桩若退化成普通对象，这两个坑就测不出来**（0.9.7 的桩正是这样，211 条全绿但真机仍是 unavailable）。
- 判断「开关没生效」先看 `fiber.runtime.Config` 在不在，再看 schema：上游 `describe()` 的三道过滤是 `schema(entry) → fiber ACTIVE → volatileForm 非空`，前两道与 schema 写法无关。
- 真机验证可以不用重启 DSH：把包复制进 profile 的 `node_modules/<probe>`，用 `ELECTRON_RUN_AS_NODE=1 <DSH_NODE_EXECUTABLE>` 跑一段脚本，依次做 `ns.default ?? ns` 解包、取 `runtime.Config`、复刻 `volatileForm()`、并调用 `schema({})` 检查活引用 —— 这样能拿到与 `dsh-settings` 一致的判定结果。
- **写回等于默认值的开关会让覆盖条目从 `profile/cordis.patch.yml` 里消失**，这是上游行为：loader 落盘前走 `schema.simplify()`，值等于 `meta.default` 时返回 `null`。所以 `linkEnabled: true` 不写覆盖（回落到 bundle patch 的 `true`），只有 `false` 才会留下 `config: { linkEnabled: false }`。现场验证时「开关一开、patch 里 grep 不到」是正常的，不是写穿失败。

## 兼容与边界

- 不替换第一方终端/侧栏视图；只依赖第一方稳定 DOM 属性与 service（清单见 `docs/compat-dsh-0.2.2-rc.1.md`），缺失时 fail-open。
- 右侧栏只做「右侧 / 底部」；**不要**尝试做成独立 OS 窗口（桌面端单窗口且 `setWindowOpenHandler` 对 `window.open` 返回 deny）。
- 不要改 DSH 内置的「右侧栏/右侧边栏」文案；插件只改自己的文案、图标与几何。
- 不在本目录放临时文件/解包产物；截图、预览、临时脚本一律放 `%TEMP%`。
- 自定义协议（`vscode:`、`obsidian:` 等）**开不了**：主进程没有对应兜底，插件层也拿不到 `shell.openExternal`。要支持得改 DSH 本体，不建议。

## 测试约定

- 新增/修改行为必须带 `node --test` 用例；用例总数只增不减或等价替换，不得留失败用例。
- **单测不启动浏览器**：使用假 DOM / 假 React（`test/client.test.mjs` 内的 helpers 或 `test/statusbar.test.mjs` 顶部的假 React）；组件 effect 逻辑通过抽出的纯函数 + 假调度器来测（`installPopoverPlacementFollower`、`popoverShouldShow`、`samePopoverPlacement`、`barPopoverPlacement`），源码接线再用正则断言防漏接。
- **CSS / 布局 / 配色回归必须走真实浏览器**：`npm run test:ui`（`scripts/ui-layout-check.mjs`）用本机 Chrome / Chromium / Edge 无头模式运行 `test/fixtures/ui/` 夹具，读取真实 `BAR_CSS`；目前 121 项断言，覆盖：宽 footer 无 cost-meter（filled、glyph）、有 cost-meter、折叠 rail、五种配色对 chips / 弹层行点 / 折叠窄条的传播、glyph 弹层小点与转圈。它是 0.9.19 行点不跟配色、0.9.20 footer 被挤压两起 CSS-only 回归的守卫。夹具来源：`dsh-footer.css`（第一方 0.3 `SidebarRoot.module.css` 布局摘录）、`footer-peers.css`（本机 ds-harness-remote 0.6.11 / dsh-agent-arena 1.20.2 的 footer 入口布局摘录）、`cost-meter-wrap.css`（dsh-cost-meter 1.9.117 的 outlet 换行规则）、`theme-tokens.css`（代表性令牌）、`layout-checks.js`（在页面内取 computed style / 几何并返回报告）。**不要改成截图/像素对比**：只断言结构、几何与 computed style，避免字体与平台差异；**不要用假 DOM 或只 grep CSS 代替它**。调试：`node scripts/ui-layout-check.mjs --verbose`（全部指标）、`--screenshot <path>`（保真预览）、`--keep`（保留临时 harness）；`WBP_CHROME_PATH` / `CHROME_PATH` 可覆盖浏览器路径。CI：`.github/workflows/ci.yml` 在 ubuntu-latest 上跑 check → test → 确认真实 Chrome/Chromium + 安装 `fonts-noto-cjk`（标签宽度断言需要 CJK 字体）→ test:ui → verify:pack。改 footer/配色 CSS 后若 `test:ui` 报 fixture 过期，先核对上面的来源版本再更新夹具；用「把修复改回旧写法 → test:ui 必须变红」验证断言有效（0.9.20 的 footer 规则禁掉、0.9.19 的行点改回固定令牌，都会让 test:ui 失败）。
- **发布前打包校验**：`npm run verify:pack`（`scripts/verify-pack.mjs`）在打包前先校验市场资产：`screenshots.json` 1–8 张（上游 `probe-screenshots.mjs` 上限 8）、路径为仓库内相对路径、每张是有效 PNG、没有未被引用的 `assets/screenshot-*`、`assets/icon-180.png` 为 180×180 PNG、`marketplace-entry.yml` 引用该图标且有 category；随后真实 `npm pack` 到临时目录，检查 `files` 白名单（必需文件齐全、test/scripts/assets 不混入、`screenshots.json` 不进 npm 包），再把 tgz 干净安装到临时项目并核对版本与客户端标志代码；不发布、不写仓库。CI 同样跑它。当前清单 8 张：1–7 + `screenshot-8-right-sidebar.png`（旧 `screenshot-8-glyph.png` 已从清单移除并删除）。**以后加/换截图先跑 `npm run verify:pack`，别越过 8 张上限**。
- **`npm ci` 是干净 clone / CI 的前置**：`lib/config.js` 在运行时 import `@deepseek-ai/schemastery`（只有 DSH 宿主才带真实包），单测用 `test/stubs/schemastery` 的本地替身；`package.json` 的 `devDependencies` 指向 `file:test/stubs/schemastery`，`package-lock.json` 已提交。别依赖手工复制进 `node_modules` 的副本，否则本地绿、GitHub Actions 首次 `npm test` 会报 `ERR_MODULE_NOT_FOUND`（0.9.22 真实踩过）。CI 第一步 `npm ci --no-audit --no-fund` 只装这个本地依赖；不要把 stub 放进 `files` 或发布到 npm。
- **测试必须与宿主机隔离**：`lib/shells.js` 里 `programFilesRoots(env)` 是唯一的 Program Files 根来源；不要重新写死 `'C:\Program Files'`。曾经因为写死回退，桩环境的测试会扫到真机装的 PowerShell 7，导致 2 条用例在装了 PS7 的机器上必红。
