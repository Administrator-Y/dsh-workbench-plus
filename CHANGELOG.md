# 变更历史

本插件的版本历史。格式参照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循语义化版本。

0.4.0 之前的版本记录在 git 提交里（见 `git log`），此处从 0.4.0 起按功能归档。

---

## [0.9.32] — 2026-12-29

### 修复

- **禁用/卸载插件后 Shell 补充不还原**：`terminalController` 经 Cordis 追踪代理暴露，每次读取 `shells` 都会生成新的 shadow Proxy，`restore()` 里 `controller.shells === patched` 的等号判断恒假，导致包装器在插件停用、卸载或升级后一直生效到重启 DSH。现在按 own property descriptor 判断补丁归属，并优先保存 raw own 方法；继承方法仍通过删除 own 属性还原。已用真实 Cordis 4.3 代理探针验证 `fiber.dispose()` 后 `shells()` 回到 stock 列表。
- **WindowsApps 的 `bash.exe` 别名被识别成 Bash**：`%LOCALAPPDATA%\Microsoft\WindowsApps\bash.exe` 是 WSL 的 App Execution Alias，解析后指向 `wsl.exe`。`discoverBash` 现在只在解析目标的 basename 为 `bash` 时收录该条目，不再生成名为 Bash、实际执行 `wsl.exe -i` 的必坏菜单项；PATH 查询会跳过被拒绝的别名并继续查找后面的真实 bash。

### 测试

- 单测 **281** 条（在 0.9.31 的 278 条基础上 +3）：新增「每次读方法都返回新代理」的还原用例（own 方法与原型方法各一条）、以及 `bash.exe -> wsl.exe` 假 symlink 别名用例；真实浏览器布局断言维持 **150** 项。

---

## [0.9.31] — 2026-12-29

### 修复

- **Host 写入失败不再显示成成功**：`linkEnabled` / `shellEnabled` 两个跨进程开关改为等待 Host `ConfigForm.set()` 确认后才更新本地偏好、翻转开关和影响浏览器行为；Host 拒绝、连接失败、只读或不可用时保持原值，并在开关下方显示原因与「重试」。瞬间的“skipped write 但实际值已一致”按成功处理。
- **以 Host 快照为准**：订阅 `getSnapshot()` / `subscribe()`，把 Host 的实际值校准到本地（修复以前静默失败留下的不一致，也跟随另一窗口的改动）；`loading` / `unavailable` / `readonly` 状态禁用开关并明确说明。
- **界面状态**：保存中显示「正在保存到 Host…」（`aria-busy` + disabled）；失败用 `role="alert"` + 错误色 + 重试按钮；成功才翻转，提示随后消失。

### 测试

- 单测 **278** 条（在 0.9.30 的 266 条基础上 +12，新增 Host 写入状态机与设置页反馈用例）；真实浏览器布局断言 **150** 项（在 0.9.30 的 147 项基础上 +3，覆盖 Host 失败 alert、重试按钮与 pending 状态）。

---

## [0.9.30] — 2026-12-28

### 修复

- **子代理运行状态漏报**：`runningChildCount` 改读第一方客户端的 `projectionsBySession[parent].values.subagentCatalog`，并用每个子代理自身的 `SessionStatus.running` 判断是否在跑；旧代码遍历 `list.ids` 且比较客户端不存在的 `parentSessionId`，导致子代理计数恒为 0，主会话停下而后台子代理仍运行时「运行中」chip 和折叠徽标都不显示它。无 catalog 的旧快照回退到客户端的 `parentId` 字段。
- **无标题会话显示「未命名会话」**：标题回退改为读取第一方 `displayTitle`（持久标题 → 项目目录名），只有 `displayTitle` 也等于 session id 时才保留未命名占位。
- **失败任务显示成绿色「未读」**：读取 `SessionStatus.completionFailed`，新增独立「失败」chip（默认开启，固定使用第一方 `state-error-primary` 错误红，不随配色预设变化）与弹层行点 `data-dot="error"`；失败会话计入「失败」而非「未读」，避免把出错当成顺利跑完，也避免与「未读」重复计数。
- **折叠窄条徽标重复计数**：`deriveStatusView` 新增按会话去重的 `counts.attention`，`attentionTotal` 优先使用它；同一会话同时处于「未读 + 运行中」或「待确认 + 运行中」时，窄条徽标按 1 个会话计，不再把 chip 计数直接相加。
- **原生「标为已读」后状态条未读清不掉**：移除浏览器本地的 `lastSeen` 时间戳账本（`dsh.workbench-plus.seen.v1`）、`markSeen` / `seenTransitions` / `nextSeenStamp` 和打开会话时的写戳逻辑；「未读」完全由 Host 的 `completionUnread` 决定，第一方右键「标为已读」或读状态变化会立即反映到状态条。
- **双击本地链接开两份、拖选文字误打开文件**：`installLocalLinkOpener` 现在像第一方 `MarkdownAnchor` 一样尊重选择守卫——多击（`detail > 1`）、按下到松开位移超过 4px 的拖动、存在非折叠文本选区时都不接管；键盘/辅助技术触发（`detail === 0`）仍正常放行，并补充 `pointerdown` 捕获监听及卸载清理。
### 测试

- 单测 **266** 条（+2 净增）：覆盖本地 `seen` 账本移除与 Host 已读权威、失败红点与失败 chip、失败替换未读、`completionFailed` 无 `completionUnread` 的兜底、子代理 catalog 与 `parentId` 回退、`displayTitle` 回退、窄条去重、多击/拖动/选区守卫与键盘放行。
- 真实浏览器断言 **147** 项（+12）：夹具新增「失败」chip 与弹层 `error` 行点，校验 5 个 chip 的布局、glyph 尺寸顺序（10/10/10/14/10）、各预设与自定义配色下失败标记固定为错误红。

---

## [0.9.29] — 2026-12-28

### 修复

- **状态圆点变成圆角方形**：DSH 0.4 的 `dsh-client-ui-theme` 在支持 `corner-shape` 的浏览器上给所有元素及 `::before` / `::after` 统一设置 `corner-shape: superellipse(1.5)`。插件用 `border-radius: 50%` 画的 6–14px 圆点被渲染成 squircle，看起来就是圆角方形。实测这些圆盒子的宽高都相等，问题不在宽高比；原生 `StateDot.module.css` 的做法是显式 `corner-shape: round`，本插件对所有全圆和胶囊采用同一写法：状态条弹层行点与 glyph 核心、dots 模式的 `::before` 圆点、glyph 模式的 `::after` 核心、OngoingLoader 的轨道与弧线、折叠 rail 徽标、pill 形态的 chip 与计数、设置页开关轨道/滑块/信息图标、底部停靠调整手柄。小圆角/方形 chip 角仍跟随主题的 superellipse 外观，不强制改成 round。

### 测试

- 单测 **264** 条（+1）：锁定每个全圆/胶囊规则的 `corner-shape: round`，并确认小圆角/方形 chip 不被强制 round。
- 真实浏览器断言 **135** 项（+5）：新增第一方 0.4.0-rc.1 `corner-shape.css` 夹具，`checkRoundShapes` 验证主题生效时各圆点/核心/转圈/胶囊的 computed corner-shape 为圆形而非 `superellipse(1.5)`、所有圆盒宽高相等，并在四个非正方形拉伸容器里保持 6×6 / 10×10 / 7×7。修复前实测唯一失败项是所有圆形元素 computed 为 `superellipse(1.5)`；修复后为 `superellipse(1)`（即 `round`）。
- 市场截图 8 张全部在真实 DSH 0.4.0-rc.1 界面、独立演示 profile 中重拍；只展示 `TEST` / `dsh-workbench-plus` 演示工作区、示例数据与中性 `C:\dsh-demo` 路径，不含账号、头像、余额、真实工作区或用户名路径；图 3/5 使用当前 README，图 2 展示修复后的正圆/转圈。

---

## [0.9.28] — 2026-12-27

### 兼容 DSH 0.4.0-rc.1

- **`engines.dsh` 增加 0.4 分支**：`>=0.4.0-rc.1 <0.5.0-0`。显式带预发布标签的分支才能让 `0.4.0-rc.1` 通过 semver 检查；0.2.x / 0.3.x 两段保留，不再整包被判 `incompatible-version`。
- **本地文件预检查适配新形参**：`remote.workspaceFiles.stat(sessionId, location, signal)` 的第二个参数在 0.4 改为 `{ path, hostId? }`（绝对路径）。插件先按新形状调用；只在网关以 `gateway/bad-request` / `gateway/internal` 表示旧宿主不认对象参数时，才回退到 0.2.x / 0.3.x 的字符串 `path`。真实的 `workspace-file/not-found` 结论不重试、不隐藏。
- **Remote 关联服务键迁移到冒号键**：`ctx.inject` 改用 `remote:desktopFiles` / `remote:session` / `remote:workspaceFiles`（Cordis 0.4 的写法），同时注册旧的 `remote.<name>` 键作为 0.2.x / 0.3.x 的兼容分支；同一命名空间只绑定一次。`remote.desktopFiles.open({ path })` 的返回值由 Remote 载体统一包成 `RemoteResult`，`ok` 仍是成功标志，无需改调用。

### 测试

- 单测 **263** 条（+3）：新增双键注入、`WorkspaceLocation` 形参、旧宿主字符串回退、not-found 不重试、旧 Cordis 只解析点号键的用例；真实浏览器布局断言 **130** 项；`npm run verify:pack` 通过。
- 已在 **DSH 0.4.0-rc.1** 安装并加载验证：`desktop` profile 从 `dist/dsh-workbench-plus-0.9.28.tgz`（`file:`）安装，`list_bundles` 报告 0.9.28 `enabled: true` 且无 `error`，`list_plugins` 中 `include:workbench-plus` 的 `fiberPhase` 为 `active`；Client 端 `workbench-plus-status`（`sidebar.footer.action`）与 `workbench-plus`（`settings.section`）两个注册均为 `active`，Host 的 `Config` schema 为 `schema` 状态。

---

## [0.9.27] — 2026-12-21

### 无障碍

- **会话状态弹层的键盘可达性**：弹层打开（点击或键盘激活）后焦点移到第一条会话；筛选为空时落在弹层自身（`tabIndex="-1"`）。切换筛选时焦点跟随到新列表。**Esc** 关闭并把焦点还给触发它的 chip 或折叠按钮（只在焦点位于弹层内且触发元素仍连接时）；外部点击不抢焦点。
- **状态摘要的读屏播报**：宽条与折叠 rail 各渲染一个视觉隐藏的 `role="status"` 礼貌实时区域，内容由 `barLiveSummary()` 按当前实际显示的 chip 生成；折叠按钮的可访问名称也带上该摘要。
- **底部停靠调整手柄**：补 `aria-valuemin` / `aria-valuemax` / `aria-valuenow`（与高度钳制共用 `dockHeightBounds()`）及 `aria-description` 键盘说明；聚焦后按 **Enter** 与双击一样恢复默认高度。

### 测试与文档

- 单测 **260** 条（+4，覆盖焦点目标 / 聚焦回退、焦点归还条件、中英文摘要、组件接线）；真实浏览器布局断言 **130** 项（+2，覆盖 `.wbp-srOnly` 的 1px 裁剪与 status 语义）。
- README（中 / 英）：状态条不再写“整条颜色取最强一档”，改为每 chip 固定语义色；Host 本地文件 opener 更新为 DSH 0.3 的 `remote.desktopFiles.open({ path })` 与 0.2.x 兼容面的现状；兼容性记录指向 0.3.0-rc.3 的实际验证；同步测试计数与键盘/读屏说明。

---

## [0.9.26] — 2026-12-17

### 移除

- **「更多工具」里的停靠 / 重置行**：既然右栏顶栏已有 Dock side 两态图标，位置切换不再保留第二套入口。
  - 不再注册 `sidebar.right.tab.guide.actions` 插槽（原 `workbench-plus-dock`）；「将面板停靠回右侧 / 下方」和「重置底部面板高度」两行不再出现，也不占其他插件在该插槽的条目。
  - 删除 `DockMenuItem`、`DockGlyph`、`ResetHeightGlyph` 及 `currentPosition` / `togglePosition` / `resetHeight` 菜单回调；不再加载 `@deepseek-ai/dsh-client-ui-primitives` 的 `MenuItemButton`；zh/en 词典移除对应的 `dockToBottom` / `dockToRight` / `resetHeight` 三条文案。
  - 位置切换只保留右栏顶栏的 **右侧 / 底部** 控件和现有 `position` 持久化。底部面板仍可拖上边缘调高、双击重置默认高度；设置页仍只保留「启用底部停靠」总开关。

### 测试

- 单测 **256** 条：移除 More-tools 菜单测试，新增 `retired More-tools dock rows` 断言不注入 / 不注册该插槽，打包白名单把已删除符号列为不得出现。
- 真实浏览器布局回归 **128** 项、`verify:pack` 不变；本地与 CI 验证通过后随 0.9.26 发布到 npm。

### 文档与资产

- 在真实 DSH 0.3.0-rc.3 里重新截取全部 8 张插件市场截图（`assets/screenshot-*`，`screenshots.json` 清单同步）：
  - 1 浅色会话状态条的折叠态（示例数据：待确认 2 / 未读 2 / 运行中 1 / 今日 5）
  - 2 `screenshot-2-statusbar-popover.png`：浅色「今日」会话弹层展开态（示例会话 5 行：正在执行、等你确认、跑完了但还没看、还有一个待批准、后台又更新了一次），原深色状态条截图已移除
  - 3 本地文件链接 + 侧栏预览 + DSH 原生右键文件菜单
  - 4 工作区文件右键面板的「新建终端」Shell 列表（含 PowerShell 7、Git Bash）
  - 5 `screenshot-5-dock-side.png`（替换原 `screenshot-5-sidebar-tools.png`）显示右栏顶栏的右侧 / 底部 Dock side 两态控件
  - 6–8 三张设置页截图；其中 8 为「右侧边栏」页的停靠 / 终端开关

---

## [0.9.25] — 2026-12-17

### 新增

- **右栏顶栏 Dock side 控件**：展开的右侧栏在「分栏」左边新增 **右侧 / 底部** 两态图标（`role="radiogroup"` + 两个 `role="radio"`），当前项用主题主色标出；点击另一项即时切换，悬停 / 聚焦显示「停靠于右侧 / 停靠于底部」。
  - 与「更多工具」菜单里的停靠行共用 `prefs.position` 和持久化；不依赖开始页，因此 Better Sidebar 接管开始页时入口仍然可用。
  - 关闭「启用底部停靠」总开关时隐藏，重新开启后按保存的 position / height 恢复。
  - DSH 没有公开的顶栏插槽：控件用 `[data-dockkit-strip-chrome]` / `[data-dockkit-split-control]` 定位贴靠到顶栏；找不到时静默跳过（0.9.26 起不再回退到原「更多工具」菜单）。只监听 `[data-rightbar-col]` 子树的 childList 并过滤无关变更，多个保留 Session 的面板各有一份且状态同步。

### 测试

- 单测 261 条：新增 Dock side 顶栏控件的插入位置、图标、状态同步、点击 / 键盘、开关隐藏与恢复、延迟到达 / pane 移动、多 strip 同步和 fail-open。
- 真实浏览器布局回归 128 项：新增 Dock side 组尺寸（28px、两枚 24px 按钮）、位置、选中态主色 / 边框 / 底色、16px 图标、tooltip 内容与默认隐藏。

---

## [0.9.24] — 2026-12-17

### 新增

- **会话状态条配色新增「自定义」**：在原有五套预设之后多一个自定义色卡，可分别调整 **待确认 / 未读 / 运行中 / 今日** 四个颜色（取色器或直接输入 `#RRGGBB` 十六进制）。
  - 「今日」只在自定义模式下参与取色；五套预设保持原来的中性色。
  - 初始颜色取自经典配色三色 + 中性灰 `#61666b`，可随时「恢复默认」。
  - 自定义色同时作用于展开宽状态条、折叠窄条、会话弹层行点及五种样式（含图标 + 数字）；软底（12% 混色）自动生成，无需另选。
  - 非法十六进制输入会标红、失焦还原，不写入存储；取色与预设切换即时生效并持久化到 localStorage。

### 实现

- 新增 `statusBar.custom = { awaiting, unread, running, today }`（小写 `#rrggbb`），`normalizePaletteColor` / `normalizeCustomPalette` 逐键校验回退，旧存档缺字段自动补默认。
- `customPaletteVars()` 输出 `--wbp-a/u/r/t` 及 soft 变量，以内联 `style` 同时挂到 `.wbp-bar`、`.wbp-rail`、`.wbp-pop`；CSS 新增 `--wbp-t/--wbp-t-soft` 与 `.wbp-bar[data-palette="custom"] .wbp-chip[data-chip="today"]` 规则，预设的 today 规则不变。
- 设置页在自定义色卡下展开编辑器（四行：色块 + 十六进制输入 + 恢复默认）；单测 253 条、真实浏览器布局断言 121 项覆盖 custom 的 chips / 弹层行点 / 折叠 rail 与 today 仅 custom 生效。

---

## [0.9.23] — 2026-12-16

### 新增

- **设置页新增「右侧边栏」页签**，含两枚总开关：
  - **停靠 → 启用底部停靠**：关闭时立即停止底部停靠并恢复 DSH 原有右侧栏布局；已保存的停靠位置和高度保留，重新开启后恢复。关闭时「更多工具」里的停靠操作隐藏。
  - **终端 → 启用终端自动识别**：关闭后本插件不再向「新建终端」补充 Shell（只影响本插件追加的条目，保留 DSH 与其他插件的 Shell 条目）；下一次打开菜单时生效，不需要重启。
- 设置页三个页签统一为名词：**会话状态条 / 本地文件链接 / 右侧边栏**（「本地文件打开」更名为「本地文件链接」）。

### 实现

- 停靠开关完全在浏览器半边：复用 `dock.start()` / `dock.dispose()` 做即时启停，偏好写入 `prefs.dockEnabled`；开机即为关闭状态时不启动心跳。
- 终端识别开关新增 Host Config volatile 字段 `shellEnabled`（默认开启），沿用本地文件链接的 `configForms` 同步通道；`terminalController.shells()` 的包装器每次调用时读取该开关，关闭时直接返回上游结果，不探测、不合并、不影响其他插件追加的 Shell。

---

## [0.9.22] — 2026-12-16

### 改进

- **「重置底部面板高度」补齐前置图标**：新增 `ResetHeightGlyph`（方案 A「底栏复位」——回转箭头 + 底部圆角基线），在「更多工具」菜单里与「将面板停靠回右侧」等条目共用 14px 图标列；图标用 `currentColor` 跟随菜单图标色，并带 `aria-hidden`（文字已说明动作）。
- 此前该行没有 `icon`，文字从行首起、比相邻条目靠左 20px；现在图标中心与文字起点均与上方条目一致，并增加像素级几何 / 接线断言锁定。

---

## [0.9.21] — 2026-12-16

### 改进

- **会话状态条弹层跟随布局**：弹层打开期间每帧读取当前锚点（宽条或折叠 rail）和视口重算固定定位，拖动窗口、调整 / 折叠侧栏或 footer 其他插件挂载时保持贴合；位置没变时复用旧对象，不会每帧重绘。
- **弹层自动关闭**：当前筛选的 chip 因计数归零、对应开关关闭或整条禁用而消失时，弹层立即关闭并清掉打开状态，计数恢复后不会幽灵重开；chip 补充 `aria-haspopup="dialog"` / `aria-expanded`。

### 测试与发布工程

- **真实浏览器布局回归**：新增 `npm run test:ui`（headless Chrome / Chromium，110 项断言），覆盖无 / 有 dsh-cost-meter 的 footer、折叠 rail、五种配色对 chips / 弹层行点 / rail 的传播，以及 glyph 样式的行标记；0.9.19 与 0.9.20 的 CSS-only 回归均有对应的变异验证。
- **GitHub Actions CI**（`.github/workflows/ci.yml`）：语法检查 → 单测 → 真实浏览器布局回归 → 打包校验。
- **`npm run verify:pack`**：真实 `npm pack` 检查文件白名单，并把 tgz 干净安装到临时项目验证版本与关键代码（只校验，不发布、不写仓库）。
- **CI 干净环境依赖修正**：`lib/config.js` 依赖的 `@deepseek-ai/schemastery` 只有 DSH 宿主提供，单测用 `test/stubs/schemastery` 替身；现以 `file:` devDependency 登记并提交 `package-lock.json`，CI 先 `npm ci`，不再依赖手工放进 `node_modules` 的副本。

---

## [0.6.3] — 2026-12-07

### 新增

- **侧栏预览支持行号锚点**：`file:///C:/a.ts#L12` 会定位到第 12 行。

  行号作为**导航参数**传递，不进入资源地址——同一个文件打开两次不同行号是同一个标签页被要求滚动两次，而不是两个标签页。

  只有 `text` 和 `code` 类型的第一方预览会响应行号。`markdown` 类型渲染的是排版结果，源码行号在渲染视图里没有对应位置，因此**按设计忽略**这个参数（选择保留渲染视图，而不是退回源码列表）。

### 变更

- **npm 发布**：以 `dsh-workbench-plus@0.6.3` 发布，用户可直接按包名安装，**不需要本机装 git**。

### 相关

- 插件市场条目合并：awesome-dsh-plugin#21560

---

## [0.6.2] — 2026-12-07

### 修复

- **`sidebarRight` 服务改为点击时解析**，而不是 `apply` 时快照一次。

  该服务由 `ui-sidebar-right` 用 `ctx.reflect.provide` 提供，而那个包是 `ui-chat` 的客户端依赖，**在本插件之后**才挂载。在 `apply` 里取一次会把 `null` 冻结下来，之后任何点击都刷新不了——这正是「预览功能装了却始终走系统程序」的原因。

  改为每次点击时查找后，与加载顺序无关。

### 新增

- **预览被拒绝时用 DSH 菜单提示原因**。用户没有控制台可看，「还是弹了记事本」与「服务从未解析到」在外部看起来完全一样。现在四种拒绝路径各自说明是哪种。

---

## [0.6.1] — 2026-12-07

内部迭代版本，未单独发布。

---

## [0.6.0] — 2026-12-07

### 新增

- **预览分级**：`file:` 链接点击时先判断能否在侧栏预览，能则用第一方 `sidebarRight.openResource`，不能才交给系统默认程序。

  此前一律送系统程序，导致同一个 `.md` 文件「写成裸路径能预览、写成 `file://` 就交给记事本」的不一致。

  | 类型 | 行为 |
  |---|---|
  | `.md` `.txt` `.json` `.yaml` `.ts` `.py` `.css` `.html` 等代码与配置 | 侧栏预览 |
  | `.png` `.jpg` `.svg` `.pdf` | 侧栏预览 |
  | `.docx` `.xlsx` `.pptx` | 系统程序（第一方预览渲染不了，会开空标签） |
  | `.zip` `.exe` `.msi` `.mp4` | 系统程序 |
  | **未知扩展名** | 系统程序（fail-open，退回旧行为） |

### 设计取舍

- **只看扩展名，不嗅探内容**。读文件判断 `<frameset>` 会给每次点击加一次往返，而预览渲染不了时侧栏自己会显示错误，比在这里猜好。
- `openResource` 是同步 void，在「无 tab 类型认领该地址」或「侧栏未挂载」时**抛错**。插件捕获后返回 false，调用方接着走系统程序——预览失败不会让点击变成没反应。

---

## [0.5.0] — 2026-12-04

### 新增

- **外观系统**：4 套样式 × 4 套配色 × 3 种圆角，全部由 `data-style` / `data-palette` / `data-radius` / `data-solid` 属性驱动，改设置只换属性不重新注册。

### 修复

- **每个 chip 的颜色固定**（`--wbp-c` 由 `data-chip` 决定）。

  0.4.x 用「整条跟随最强一档」的 tone，关掉某个开关后整条会变色，用户无法靠颜色记忆含义。

- **浅色主题下开关不可见**：开关轨道原本用 `bg-layer-2`，而浅色主题下 `bg-layer-1/2/3` 与 `bg-base` **全部解析成纯白** `rgb(255,255,255)`，画在白色设置卡片上就是「开关消失」。改用 `state-idle-primary` 并在滑块上加发丝边。

  已加回归测试 `never paints a control with a background that equals the card in light mode` 守着。

---

## [0.4.3] — 2026-12-04

### 修复

- **预览示例不再遮蔽真实数据**：一旦真实数据里出现待确认/未读/运行中，立即自动关掉预览并回写开关。

  `today` 不参与判定——它几乎总是非零，会让预览一开就退。

---

## [0.4.2] — 2026-12-04

### 修复

- 预览开关在浅色主题下不可见（与 0.5.0 同源问题，先在这一版修复了开关部分）。

---

## [0.4.1] — 2026-12-04

### 修复

- **设置页开关不再停在默认值**：注册时注入的是 reader 函数（`getSettings`），直接读 `props.settings` 属性会让开关永远显示默认值。

---

## [0.4.0] — 2026-12-04

### 新增

- **会话状态条**：侧栏底部按「待确认 / 未读 / 运行中 / 今日」汇总会话，有内容才显示、点开跨工作区列出命中行、点击直达。

  状态优先级与第一方行内点完全一致：待确认 → 运行中（含子代理）→ 完成未读 → 有新活动 → 空闲。

  「未读」是两个来源的并集：`status.completionUnread === true`，**或** `updatedAt` 大于本地记录的 `lastSeen`。

  设置页在「设置 → 工作台增强」，含「用示例数据预览」开关（示例数据用于验证外观，因为状态条在没有内容时整条隐藏）。

---

## [0.3.2] — 2026-12-02

### 新增

- **本地链接预检**：点击前先经 `workspaceFiles.stat` 确认文件存在，按 Host 错误码分级提示。

  `session.openWorkspacePath` 信任 `explorer.exe` 的退出码，而该进程在目标缺失时会打开「文档」文件夹而不是失败。预检把「打开了错的东西」变成「什么都没打开，但原因说清楚了」。

---

## [0.3.1] — 2026-12-01

### 修复

- 本地文件打开被拒绝时，改用 DSH 菜单提示，而不是只写控制台。

---

## [0.3.0] — 2026-12-01

### 新增

- **右键本地链接弹出 DSH 原生文件菜单**（复用 `open-in-app` / `file-actions`），而不是浏览器默认菜单。

---

## [0.2.1] — 2026-12-01

### 新增

- 可分享的安装指南（界面 / CLI / 手动三种方式），`docs/` 打进 tarball。

---

## [0.2.0] — 2026-12-01

### 新增

- **本地链接打开**：Markdown 里的 `file:///…` 链接点一下交给系统默认程序。

  DSH 的渲染器只给 http(s) 链接挂 `openExternalLink`；`file:` 目标既不在外部链接白名单，也不被「本地文件」分支接管，最终渲染成一个没有 click 处理、没有 target 的普通 `<a>`。表现为「长得像链接、点了没反应、也不报错」。

  做法是在 document 上做捕获阶段 click 委托，命中 `a[href]` 且能解码成本地路径时 `preventDefault` + `stopPropagation`，改走 Host 既有的 `session.openWorkspacePath`。

### 变更

- 由 `dsh-sidebar-plus` 更名为 `dsh-workbench-plus`。
- 修复桩环境下 Shell 探测会漏出宿主机的 Program Files 路径。

---

## [0.1.0] — 2026-11-20

### 新增

- 初始版本（继承自 `dsh-sidebar-plus`）：Shell 自动识别、右侧栏底部停靠。
