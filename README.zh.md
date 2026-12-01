# 工作台增强（dsh-workbench-plus）

DSH 工作台增强插件，提供三项互相独立、但都复用原有界面的能力：

1. **终端自动识别**：在现有“新建终端”的 Shell 菜单里补充本机已安装、但 DSH 默认没有列出的 Shell（PowerShell 7、Git Bash、WSL、Nushell 等），不新增侧栏、不新增菜单入口。
2. **右侧栏底部停靠**：同一个右侧栏支持“右侧 / 底部”两种停靠位置。底部模式下可拖动上边缘调整高度，刷新后保留。
3. **本地链接打开**：对话里的 `file:///…` 这类本地文件链接，点一下就交给系统默认程序打开（`.html` 就是默认浏览器）。

三项能力都只做原有功能的补充，不替换 DSH 的第一方侧栏组件。

## 功能

### 终端自动识别

- 打开右侧栏 → **新建终端** 标题旁的箭头，即可看到检测结果。
- 检测范围：
  - PowerShell 7 / PowerShell 7 Preview（会自动解析 `WindowsApps` 的 App Execution Alias 到真实安装路径）
  - Git Bash（从 PATH 中的 `git.exe` 推导，也扫描常见 Git 安装目录）
  - MSYS2 Bash、Cygwin Bash
  - WSL（通过 `wsl.exe --list --quiet`）：受 DSH 现有 `create` 接口限制（只传 shell 路径、Host 按路径取第一个匹配），多个发行版共享同一个 `wsl.exe` 时无法区分；因此只补 **一个** 条目 —— 只有一个发行版时显示 `WSL: <发行版>`，有多个发行版时显示 `WSL`（启动默认发行版）。
  - Nushell（PATH 及常见安装目录）
- 保留 DSH 原有的默认 Shell、`cmd.exe`、`powershell`，检测结果追加在它们之后。
- 启动参数按 Shell 类型设置：
  - PowerShell 7：`-NoLogo`
  - Git Bash / MSYS2 / Cygwin / Nushell：`-i`
  - WSL：只有一个发行版时用 `-d <发行版>`；多发行版时使用默认发行版、不带参数
- 检测结果缓存 30 秒；新安装的 Shell 最迟在下次刷新后出现。检测失败或超时只会少显示条目，不会让原有菜单不可用。
- 不执行发现的 Shell 做探测；唯一的命令是只读、隐藏窗口、1.5 秒超时的 `wsl.exe --list --quiet`。

> Windows Terminal、Tabby、Cmder 等 **GUI 终端程序不在支持范围内**：它们不能作为内嵌 PTY 标签运行。本插件只补充“能在内置终端里运行”的 Shell。

### 右侧栏底部停靠

- 右侧栏起始页 → **更多工具** → **将面板停靠到下方**。
- 底部面板只铺在 **对话区** 的底部（左侧栏保持整列高度，不会被截断），不会横跨整个页面。
- 底部模式下拖动面板上边缘可调整高度；双击重置为默认高度。对话输入框会自动上移，不会被面板盖住。
- 底部模式下 guide 入口区会改为**顶部对齐、自动换行、纵向滚动、同行卡片等高**，面板较矮时也能点到所有入口（右侧模式保持 DSH 原布局）。
- 底部模式下，右侧栏的**展开/收起**按钮图标会**顺时针旋转 90°**（直接复用 DSH 原图标：右栏竖线变成底部横线），与原生图标风格完全一致；切回右侧模式或窄窗口时保持原样。只旋转图形，tooltip、快捷键和点击行为都不变。
- **更多工具** → **将面板停靠回右侧** 恢复原位置；底部模式下还有 **重置底部面板高度**。
- 位置和高度保存在当前浏览器 localStorage（键 `dsh.workbench-plus.v1`）。
- 拖动性能：高度/宽度变量只写在 **frame 元素**上（避免每次都让 `:root` 全量重算样式）；指针移动只记录坐标，在 rAF 中合并、数值不变时跳过，不再在每个原始 pointermove 上强制读取布局；拖拽期间暂停 1 秒心跳、跳过宽度同步，并临时关闭面板/对话列的 hover 命中。右侧模式下不再写入宽度变量，减少 DSH 自身宽度拖动时的额外开销（宽度拖动的其余成本来自第一方对对话/终端的实时重排，插件不替换它们）。
- 底部模式只在窗口宽度 ≥ 768px 时生效；窄窗口、抽屉侧栏和全屏模式仍使用 DSH 原有布局。
- 支持折叠/展开、切换 Session、刷新页面；高度调整会保留。

> 按设计，本插件**不修改** DSH 内置的“右侧栏 / 右侧边栏”文案；只提供自己的“面板位置”菜单和中性表述。

### 本地链接打开

**问题**：DSH 的 Markdown 渲染器只给 http(s) 链接挂点击处理器；`file:///…` 会渲染成一个**看起来像链接、但没有任何点击行为**的普通 `<a>`。点下去被 Electron 主进程的 `will-navigate` 白名单拦掉，既不打开、也不提示。

**现在**：普通左键点一下 `file:///…` 链接，就把路径交给 Host，由 Host 用系统默认程序打开（Windows 走 `explorer.exe "<file-uri>"`，等价于双击；`.html` 就是默认浏览器）。

| 你点的是什么 | 结果 |
|---|---|
| `file:///D:/…/报告.html` | 用系统默认程序打开（默认浏览器）。`<frameset>` 这类报告也能完整渲染 |
| `file://server/share/…` | 按 UNC 路径打开 |
| `http` / `https` / `mailto` / `tel` | 完全不动，仍走 DSH 原生行为 |
| `Ctrl`/`Cmd`/`Shift`/`Alt` + 点击 | 不接管，保留浏览器原生语义（比如新标签打开） |
| 纯 Web 部署（Host 无桌面） | 不接管，保持 DSH 原样（没有可用的系统打开能力时不会假装能开） |

**边界**：`file:` 与裸 Windows 路径之外的自定义协议（`vscode:`、`obsidian:` 等）**不支持** —— 需要改 DSH 主进程的协议白名单，属于改本体，不在本插件范围内。Web 端（非桌面版）没有系统打开能力，同样不生效。

## 安装

### 本工作区的安装状态

当前桌面 profile 以 **bundle** 方式安装，启用/禁用由插件管理页开关控制：

- `C:\Users\YANG\.dsh\profiles\desktop\package.json` 的依赖里增加了：
  `"dsh-workbench-plus": "link:D:/dshplugin"`
- 开关会把 `"dsh-workbench-plus"` 加入/移出 `dsh.profile.bundles`。切换由 DSH 的 Profile 管理即时应用：**本工作区 2026-11-05 实测，启用后无需重启**，客户端 slot 立即出现 `sidebar-plus-dock`、Host 行即时挂载；停用同样即时生效。
- 修改插件**源码**后仍建议完全退出并重新打开 DSH 以重新加载（`Ctrl+R` 不会重新加载插件）。

这种方式下，**插件管理页的开关就是唯一开关**：关闭它会把 `dsh-workbench-plus` 从 bundle 列表移除，Host 与客户端半侧都会卸载。

> 本工作区插件当前为**开启状态**（2026-11-05 16:13 由插件管理接口启用，等价于管理页开关）。若需关闭，请用插件管理页开关，不要手改 `cordis.patch.yml`。

> 不要同时在 `cordis.patch.yml` 里再加 `workbench-plus` 的 insert 行。此前正是“bundle + 用户 patch 插入行”重复启用，才导致插件管理页关闭后功能仍存在。当前 `cordis.patch.yml` 已移除该 insert 行，只保留说明注释。

### 从本地路径重新安装

在 profile 目录执行：

```powershell
$pnpm = 'C:\Users\YANG\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
node $pnpm add --dir 'C:\Users\YANG\.dsh\profiles\desktop' 'link:D:\dshplugin'
```

然后把 `dsh-workbench-plus` 加入 profile 的 `dsh.profile.bundles`；或在插件管理页“添加插件”里选择本地目录并启用。插件包声明了 `dsh.bundle.patch`，因此安装后会作为 bundle 出现在插件管理页。

> **不要**额外把 `workbench-plus` 的 insert 行写进 `cordis.patch.yml`。bundle 方式已经会插入该行；再写一次会让插件管理页的开关失效。

## 禁用与卸载

- **临时禁用**：在 **插件管理页** 关闭“工作台增强”开关即可（等价于从 `dsh.profile.bundles` 移除）。
- **卸载**：
  ```powershell
  $pnpm = 'C:\Users\YANG\AppData\Local\Programs\DeepSeek Harness\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
  node $pnpm remove --dir 'C:\Users\YANG\.dsh\profiles\desktop' dsh-workbench-plus
  ```
  并从 `dsh.profile.bundles` 移除 `dsh-workbench-plus`。
- 禁用或卸载后：
  - `terminalController.shells` 恢复为原方法，Shell 菜单回到 DSH 默认内容；
  - 底部停靠的 `data-*` 属性、样式、拖拽手柄和 CSS 变量会被清理，右侧栏回到原布局；
  - 本地链接的捕获阶段监听被移除，`file://` 链接回到 DSH 原生（点不动的）行为。
  - localStorage 中的偏好键可以保留，也可以手动删除。

## 兼容性

- 目标 DSH 版本：`>=0.2.1-rc.1 <0.3.0-0`（在 `engines.dsh` 中声明）。
- 已在 **DSH 0.2.2-rc.1** 上完成源码级兼容性核对：8 项第一方契约（`terminalController.shells`、`sidebarRightTabs`/`keepMounted`、guide actions slot、DOM 属性与网格、主题变量、client manifest、locale）全部成立；2026-11-18 已在 **0.2.2-rc.3** 上复核通过；2026-12-01 在 **0.2.2-rc.5** 上重新核对 `terminalController.shells`（`@Remote` 装饰）、`sidebar.right.tab.guide.actions` slot、`sidebarRightTabs`/`openTab`/`openResource` 与 `session.openWorkspacePath` 仍然存在。核对记录见 [docs/compat-dsh-0.2.2-rc.1.md](docs/compat-dsh-0.2.2-rc.1.md)。
- 本地链接打开依赖 Host 的 `session.openWorkspacePath` Remote（经 `ctx.inject(["remote","remote.session"], …)` 绑定）。该 Remote 缺失时（例如纯 Web `/` 部署、或 Host 无桌面打开能力）插件**不接管点击**，链接保持 DSH 原生行为。
- 插件在 **Windows** 上完成主要验证；macOS / Linux 启用 Nushell 探测，其他 Shell 仍依赖 DSH 原有检测。
- 底部停靠依赖第一方数据属性：
  - `[data-rightbar-col]`
  - `[data-sidebar-right-panel]`（`push` / `fullscreen`）
  - `[data-sidebar-right-open]`
  - `[data-rightbar-collapsed]`
  - `[data-rightbar-fullscreen]`
  - `[data-side="rightbar"]`（仅用于隐藏第一方的右侧栏拖拽柄）
- 对话区列通过 `[data-rightbar-col]` 的 `previousElementSibling` 定位，并由插件临时打上自有标记 `data-dsh-dock-center-col`；插件卸载时会移除该标记。
- 底部模式的横向 guide 布局依赖第一方稳定属性 `[data-sidebar-right-guide]` 做作用域（只在该模式下覆盖第一方的居中排列）；属性不存在时样式不生效，退回 DSH 原布局（fail-open）。
- 底部模式的“展开/收起”按钮图标旋转是**纯 CSS**：在 `[data-dsh-dock-position="bottom"]` 下对 `[data-sidebar-right-expand]` / `[data-sidebar-right-toggle]` 的 `svg` 应用 `rotate(90deg) scaleX(-1)`；不改 DOM 节点、不碰 tooltip/aria/快捷键/点击行为，属性或结构变化时规则不命中即 fail-open。
- 终端补充通过包装 `terminalController.shells()` 实现，卸载时会恢复原方法。若 DSH 后续改变这一内部约定，需要相应调整。
- `keepMounted` 补丁同样依赖 `sidebarRightTabs` 服务；服务不存在或 definition 被冻结时插件 fail-open，退回 DSH 原生标签页生命周期。

## 已知限制

- 只支持能在内置 PTY 中运行的 Shell，不启动外部 GUI 终端。
- **WSL 多发行版**：DSH 0.2.2-rc.1 的 `terminalController.create` 只接收 `shellPath`，Host 按路径取第一个匹配；多个发行版共享同一个 `wsl.exe` 时无法分别启动，因此本插件只展示一个 WSL 条目（见上文“终端自动识别”）。
- 底部模式在窗口宽度 < 768px、全屏模式或抽屉侧栏下自动让位给 DSH 原布局。
- 底部面板折叠时，浮动的独立窗格可能被裁剪；重新展开即可。
- 检测结果依赖 Host 进程的 PATH 和文件系统可见性；若某个 Shell 安装在非标准位置且不在 PATH，需要扩展 `lib/shells.js`。
- **新建终端首屏延迟不由本插件控制**：0.2.2-rc.1 源码分析确认 `connected` 状态在首个渲染帧被 xterm 写出之前就已置位，且 687KB 终端 chunk 的加载/执行只有几十毫秒量级；剩余约 4 秒尚未定位（需要在同一构建上用埋点重测，候选为 ConPTY 内 shell 首提示符、浏览器首绘、重复 attach）。插件不替换第一方终端视图，因此无法在不承担高兼容性风险的前提下修复。可提交给上游的完整 issue 草案、证据与修复建议见 [docs/upstream-terminal-first-paint.md](docs/upstream-terminal-first-paint.md)。
- 终端标签页默认会保持挂载（`keepMounted`）以减少切换标签时的“正在连接”重连；该补丁只影响切换/再次激活，不影响首次打开。如果该行为与后续 DSH 版本冲突，插件会 fail-open 并保留 DSH 原本的生命周期。
- `shell.bottom` 底部行：DSH 0.2.2 的 frame 是两行 grid，第二行 `shell.bottom` 当前为空，本插件按 `bottom: 0` 定位；若将来有插件占用该行，底部面板会与其重叠，需要相应避让（当前无影响）。
- 不承诺覆盖 DSH 升级后的第一方 DOM/CSS 变化；插件对这些变化采取 fail-open（找不到就保持原界面）。
- 本地链接打开**不支持自定义协议**（`vscode:`、`obsidian:`、`jetbrains:` 等）：Electron 主进程对这些 scheme 没有 `shell.openExternal` 兜底，插件层也拿不到该能力。要支持必须改 DSH 主进程的协议白名单。

## 开发与测试

无构建步骤；`lib/client.js` 是手写的 DSH ModuleLoader 约定的浏览器 bundle。

```powershell
cd D:\dshplugin
node --test test/shells.test.mjs test/client.test.mjs
```

只读探测 smoke check（不会启动终端）：

```powershell
node -e "import('./lib/shells.js').then(async m => console.log(await m.detectInstalledShells()))"
```

目录结构：

```text
package.json          # dsh.bundle / dsh.client 声明
cordis.patch.yml      # 作为 bundle 安装时插入 host 行
lib/index.js          # host：terminalController.shells 集成与缓存
lib/shells.js         # 纯探测/合并逻辑
lib/client.js         # 浏览器：底部停靠、菜单、拖拽手柄、持久化
locale/*.json         # 插件页元信息
test/*.test.mjs       # Node 内置 test runner（当前 41 条）
docs/                 # DSH 0.2.2-rc.1 兼容性审计、上游 issue 草案
```

## License

MIT
