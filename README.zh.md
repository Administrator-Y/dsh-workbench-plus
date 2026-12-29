# 工作台增强（dsh-workbench-plus）

[English](README.md) · **简体中文**

DSH 工作台增强插件，提供四项互相独立、但都复用原有界面的能力：

1. **终端自动识别**：在现有“新建终端”的 Shell 菜单里补充本机已安装、但 DSH 默认没有列出的 Shell（PowerShell 7、Git Bash、WSL、Nushell 等），不新增侧栏、不新增菜单入口。
2. **右侧栏底部停靠**：同一个右侧栏支持“右侧 / 底部”两种停靠位置。底部模式下可拖动上边缘调整高度，刷新后保留。
3. **本地链接打开**：对话里的 `file:///…` 这类本地文件链接，**左键**打开——侧栏能渲染的格式（md / txt / 代码 / 图片 / pdf）走**侧栏预览**，其余交给系统默认程序；**右键**弹出 DSH 原生的文件菜单。
4. **会话状态条**：侧栏底部汇总「待确认 / 失败 / 未读 / 运行中 / 今日」的会话，有内容才出现，每个 chip 使用固定的语义色；点开跨工作区列出命中会话、点击直达。设置页在「设置 → 工作台增强」。

四项能力都只做原有功能的补充，不替换 DSH 的第一方侧栏组件。

设置页在「设置 → 工作台增强」，分为三个页签：**会话状态条**、**本地文件链接**、**右侧边栏**。其中「右侧边栏」页里有两个开关：**停靠** 和 **终端**。

「启用终端自动识别」和「接管本地文件链接」同时作用于页面与 Host：点击后先显示「正在保存到 Host…」，**只有 Host 接受后开关才会翻转并生效**；写入失败时开关保持原值，并在下方显示原因与「重试」。打开设置页和 Host 快照变化时，以 Host 的实际状态为准校准开关，不把本地旧值当作成功。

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
- 开关：**设置 → 工作台增强 → 右侧边栏 → 终端 → 启用终端自动识别**（默认开启）。关闭后本插件不再向「新建终端」补充 Shell，只影响本插件补充的条目；下一次打开「新建终端」菜单时生效，不需要重启。

> Windows Terminal、Tabby、Cmder 等 **GUI 终端程序不在支持范围内**：它们不能作为内嵌 PTY 标签运行。本插件只补充“能在内置终端里运行”的 Shell。

### 右侧栏底部停靠

- 展开右侧栏 → 右上角「分栏」左侧的 **右侧 / 底部** 两态图标，点击即可切换。
- 底部面板只铺在 **对话区** 的底部（左侧栏保持整列高度，不会被截断），不会横跨整个页面。
- 底部模式下拖动面板上边缘可调整高度；双击重置为默认高度。对话输入框会自动上移，不会被面板盖住。
- 底部模式下 guide 入口区会改为**顶部对齐、自动换行、纵向滚动、同行卡片等高**，面板较矮时也能点到所有入口（右侧模式保持 DSH 原布局）。
- 底部模式下，右侧栏的**展开/收起**按钮图标会**顺时针旋转 90°**（直接复用 DSH 原图标：右栏竖线变成底部横线），与原生图标风格完全一致；切回右侧模式或窄窗口时保持原样。只旋转图形，tooltip、快捷键和点击行为都不变。
- **右栏顶栏的 Dock side 控件**：展开的右侧栏在「分栏」左边多一组 **右侧 / 底部** 两态图标；当前项用主题主色标出，点另一项即切换，悬停/聚焦显示「停靠于右侧 / 停靠于底部」提示。它使用现有的 `position`，不依赖开始页是否被其他插件接管；关闭「启用底部停靠」时一起隐藏。DSH 没有公开的顶栏插槽，这个控件通过 `[data-dockkit-strip-chrome]` / `[data-dockkit-split-control]` 定位贴靠，标记缺失时控件不出现（不报错，停靠和原界面仍可用）。它是唯一的位置切换入口；原「更多工具」里的两行停靠 / 重置菜单已移除。
- 位置和高度保存在当前浏览器 localStorage（键 `dsh.workbench-plus.v1`）。
- **键盘操作**：拖动上边缘用的手柄可聚焦——上、下方向键调整高度（按住 Shift 加快步进），**Enter** 恢复默认高度（与双击相同）；读屏器可读出当前面板高度及其允许范围。
- 开关：**设置 → 工作台增强 → 右侧边栏 → 停靠 → 启用底部停靠**（默认开启）。关闭后立即恢复 DSH 原有的右侧栏布局，已保存的位置和高度保留、重新开启后恢复；关闭时右栏顶栏的 Dock side 控件隐藏，不需要重启。
- 拖动性能：高度/宽度变量只写在 **frame 元素**上（避免每次都让 `:root` 全量重算样式）；指针移动只记录坐标，在 rAF 中合并、数值不变时跳过，不再在每个原始 pointermove 上强制读取布局；拖拽期间暂停 1 秒心跳、跳过宽度同步，并临时关闭面板/对话列的 hover 命中。右侧模式下不再写入宽度变量，减少 DSH 自身宽度拖动时的额外开销（宽度拖动的其余成本来自第一方对对话/终端的实时重排，插件不替换它们）。
- 底部模式只在窗口宽度 ≥ 768px 时生效；窄窗口、抽屉侧栏和全屏模式仍使用 DSH 原有布局。
- 支持折叠/展开、切换 Session、刷新页面；高度调整会保留。

> 按设计，本插件**不修改** DSH 内置的“右侧栏 / 右侧边栏”文案；只提供自己的 Dock side 控件和中性表述。

### 本地链接打开

**问题**：DSH 的 Markdown 渲染器只给 http(s) 链接挂点击处理器与右键绑定；`file:///…` 会渲染成一个**看起来像链接、但既不能点也不能右键**的普通 `<a>`。左键被 Electron 主进程的 `will-navigate` 白名单拦掉（既不打开也不提示），右键只能弹浏览器原生菜单。

**现在**：

- **左键**：路径交给 Host，由 Host 用系统默认程序打开（Windows 走 `explorer.exe "<file-uri>"`，等价于双击；`.html` 就是默认浏览器）。
- **右键**：弹出 **DSH 原生的文件菜单**（就是在文件树 / 文件提及上右键那套）。菜单项由 DSH 自己的 `open-in-app` 与 `file-actions` 插件提供，本插件不重复实现：

| 右键菜单项 | 提供者 | 说明 |
|---|---|---|
| 在侧边栏打开 | DSH `open-in-app` | 在右侧栏预览（frameset 类页面可能空白） |
| 在浮窗中打开 | DSH `open-in-app` | 浮窗预览 |
| 在文件夹中显示 | DSH `open-in-app` | 资源管理器定位 |
| 用 XX 打开 | DSH `open-in-app` | **实时查 Host 文件关联**，显示真实默认程序名与图标 |
| 复制文件路径 | DSH `open-in-app` | 绝对路径进剪贴板 |
| 另存为… | DSH `file-actions` | 另存一份到指定位置 |

因为复用官方菜单，以后 DSH 增删菜单项、改文案、换图标、修关联枚举逻辑，本插件都会自动跟随，不需要改代码。

| 你操作的是什么 | 结果 |
|---|---|
| 左键 `file:///D:/…/报告.html` | 用系统默认程序打开（默认浏览器）。`<frameset>` 这类报告也能完整渲染 |
| 右键 `file:///D:/…/报告.html` | DSH 原生文件菜单（6 项，见上表） |
| `file://server/share/…` | 按 UNC 路径处理 |
| `file:///D:/a.md#L42` | 菜单里的预览会定位到第 42 行 |
| `http` / `https` / `mailto` / `tel` | 完全不动，仍走 DSH 原生行为 |
| `Ctrl`/`Cmd`/`Shift`/`Alt` + 左键 | 不接管，保留浏览器原生语义（比如新标签打开） |
| 对话区之外的链接 | 不接管，右键仍是浏览器原生菜单 |
| 纯 Web 部署（Host 无桌面） | 不接管，保持 DSH 原样 |

**打不开时会告诉你原因**：提示按 Host 返回的错误码区分，并带上被拒绝的完整路径：

| 情况 | 提示 | 会不会打开别的程序 |
|---|---|---|
| 文件/目录不存在 | **文件不存在** `D:\nope\x.txt` | **不会**（见下方说明） |
| 路径在工作区之外 | 路径在工作区之外，Host 无权打开 | 会尝试 |
| Host 没有访问权（共享没凭据等） | Host 没有访问这个路径的权限 | 会尝试 |
| 其他 Host 失败 | 宿主未能打开这个路径 | 会尝试 |
| 你自己取消了 | 不弹任何提示 | — |

提示走 DSH 自己的菜单服务（`contextMenus.notify`），菜单关掉也仍然可见；服务不可用时退回浏览器控制台，不会静默吞掉。

**为什么"文件不存在"要单独预检**：DSH 的 Host 对 `explorer.exe` 只判退出码，而 `explorer.exe` 收到不存在的路径时**不报错，而是打开「文档」文件夹**。所以插件在点击时先用 `workspaceFiles.stat` 预检：确认不存在就**直接提示、根本不调 opener**，避免误开别的窗口。预检只在链接能定位到所属 Session 时进行；定位不到时退回 opener 自身的判断。

> **区分"插件坏了"和"路径读不到"**：右键菜单里路径类项目变灰、或左键弹出上面这条提示，都说明 Host 校验没过 —— 先确认路径在当前登录会话里能不能打开（网络共享通常要 `net use` 或先在资源管理器里连一次并记住凭据），而不是插件故障。

**开关同时管两半。**「设置 → 工作台增强 → 本地文件链接」的开关一关，恢复 DSH 原生行为 —— `file:///` 链接点了没反应、右键没有文件菜单；同时不再把教模型写这类链接的 `local-file-links` 技能列给模型，模型下一轮起不再主动写可点链接。**不需要重启**，下一轮生效。裸路径不受影响：DSH 自己渲染成行内代码并走侧栏预览，DOM 上没有路径可给插件读。

**边界**：

- `file:` 与裸 Windows 路径之外的自定义协议（`vscode:`、`obsidian:` 等）**不支持** —— 需要改 DSH 主进程的协议白名单，属于改本体，不在本插件范围内。
- 右键接管依赖 DSH 的 `contextMenus` 服务与对话区的 `[data-conversation-session]` 属性；两者缺失时插件**不接管右键**，退回浏览器原生菜单（fail-open）。
- **裸 UNC（`\\server\share\...`）不走本插件**：DSH 自己会把它渲染成文件/目录按钮，左键是侧栏预览、右键已是原生菜单。要左键直接开资源管理器，请使用 `file://server/share/...` 形式。

### 会话状态条

**问题**：DSH 侧栏给每个会话行画一个状态点，但它只在**行内**。会话一多、工作区目录一折叠，你就得逐个点开文件夹才能知道谁在等你 —— 这正是原版最费神的地方。

**做法**：在侧栏底部（设置按钮上方）加一条状态汇总。它不是新列表，只读第一方已有的三份状态快照。

| 位置 | 显示什么 |
|---|---|
| 侧栏底部 | `待确认 N` / `失败 N` / `未读 N` / `运行中 N` / `今日 N`，有内容的才出现 |
| 每个 chip 的颜色 | 固定自己的语义色：默认 `native` 配色下待确认橙、失败红、未读绿、运行中灰（与第一方 StateDot 一致）；失败始终使用第一方错误色，不随配色预设变化；关掉别的开关不会改变它的颜色 |
| 点任意 chip | 上方弹出按工作区分组的会话列表，点行直接进会话 |
| 侧栏折叠成窄条 | 收成一个图标 + 合并计数 |
| 全部为 0 | **整条不渲染**，侧栏底部保持原样 |

状态条和弹层支持键盘与读屏：打开弹层后焦点落在第一条会话（筛选为空时落在弹层本身），切换筛选会跟着进入新列表，**Esc** 关闭并把焦点还给触发它的 chip 或折叠按钮；计数变化会通过礼貌（polite）实时区域播报。折叠窄条的按钮读屏名称也会带上当前计数。

**五种状态的判定**（与第一方行内点完全一致，不另造语义）：

- **待确认**：审批、计划审阅、提问 —— 有会话停下来等你处理
- **失败**：一轮运行失败且还没看过（`completionFailed`）：弹层行点是红色错误点，计入「失败」而不再计入「未读」；可在设置里单独开关
- **运行中**：正在执行，包含子代理
- **未读**：正常跑完但你没打开过（`completionUnread`，不含失败的会话）。完全以 DSH Host 的已读状态为准，在侧栏右键「标为已读」会立刻从状态条消失
- **今日**：本地零点之后有更新的会话（批量计数，默认关闭）

**设置页**位于「设置 → 工作台增强」，可分别开关上面四项、总开关、呼吸动画，并调整**外观**：

- **样式**：白底细边 / 实心强调 / 极简圆点 / 渐变柔光 / 仅图标和数字（只显示 DSH 原生小点或转圈 + 数字，不画胶囊）
- **配色**：DSH 原生（默认）/ 经典 / 冷色系 / 低饱和 / 高对比 / 自定义。自定义可分别设置待确认 / 未读 / 运行中 / 今日四个颜色：「今日」只在自定义模式参与取色，其余预设保持中性色；「失败」固定用第一方错误色，不在自定义范围内；初始从经典三色 + 中性灰起手，可随时恢复。
- **圆角**：胶囊 / 小圆角 / 方形
- **待确认用实心强调**：只在「实心强调」和「渐变柔光」下有效

外观改动即时生效，全部尊重 `prefers-reduced-motion`。开关存本地，刷新后保留。默认组合是：待确认 / 失败 / 未读 / 运行中开、「今日」关、「待确认」有内容时数字轻微呼吸（`prefers-reduced-motion` 下自动关闭）。

**没有数据时它不显示，怎么自检？** 这是刻意的：全部计数为 0 时整条隐藏，侧栏底部保持原样。代价是新装完成看起来和没装一样，所以设置页提供 **「用示例数据预览」** 开关：打开后状态条立刻换成 5 条示例会话（2 条待确认、2 条未读、1 条运行中，分两个工作区），弹层也能正常点开看分组和相对时间。**一旦出现真实的待确认、失败、未读或运行中会话，预览会自动关闭**，绝不会把真实提醒遮在示例后面。预览不落盘，刷新即恢复真实数据，示例行的 id 也不会被交给 DSH 打开。

**边界**：

- 只读状态，**不修改** DSH 的已读记录；「未读」完全跟随第一方 Host 的 `completionUnread`，插件不再保存本地的「上次查看」时间戳，因此在侧栏右键「标为已读」、切换窗口或清浏览器数据都不会让未读状态漂移。失败会话单独计入「失败」，不会混进「未读」。
- 已归档会话、空白草稿、子代理会话不参与计数 —— 与侧栏列表里能看到、能点开的范围保持一致。
- 三个快照 hook 任一缺失时整条不渲染（fail-open），不会留一个空壳占位。
- 不占用第一方的独占插槽（折叠徽标、整个浏览区），因此与通知、归档、搜索类插件可以同时启用。

## 安装

插件是标准的 DSH bundle 包（声明了 `dsh.bundle.patch` 与 `dsh.client`），安装后出现在 **Plugins（插件管理）页**，由页面开关控制启停。

### 方式一：从 npm 装（最简单）

插件已发布到 npm，官网页面：<https://www.npmjs.com/package/dsh-workbench-plus>

在 DSH 的 **Plugins → Add plugin** 里填包名即可：

```
dsh-workbench-plus
```

或命令行：

```powershell
dsh plugin --profile desktop add dsh-workbench-plus
```

这条路径**不需要本机装 git**，也不经过 GitHub。

### 方式二：在 DSH 界面里装本地 tarball

1. 从 [Releases](https://github.com/Administrator-Y/dsh-workbench-plus/releases) 下载 `dsh-workbench-plus-0.9.30.tgz`，放到本机任意固定目录。
2. 打开 DSH → 左侧栏 **Plugins（插件）** → **Add plugin（添加插件）**。
3. 粘贴 tarball 的**绝对路径**，或粘贴解压后目录的绝对路径，点 **Install**。
4. 到 **已安装** 里确认「工作台增强 / Workbench Plus」的开关是**打开**状态。
5. 刷新页面（`Ctrl+R`）。若没生效，**完全退出并重新打开 DSH**。

`link:` 方式安装（指向解压后的目录）还有一个好处：以后改源码只需刷新页面，不用重新打包。

### 方式三：从 GitHub 装

```powershell
dsh plugin --profile desktop add github:Administrator-Y/dsh-workbench-plus
```

这条路径依赖本机已安装 git（DSH 用 `git ls-remote` 解析仓库），且安装的是仓库当时的快照。需要 git 时优先用**方式一**。

### 方式四：手工编辑 profile（前三种都不行时）

编辑 `%USERPROFILE%\.dsh\profiles\<profile>\package.json`：

```json
{
  "dependencies": {
    "dsh-workbench-plus": "link:C:\\你解压到的路径\\dsh-workbench-plus"
  },
  "dsh": {
    "profile": {
      "bundles": ["...", "dsh-workbench-plus"]
    }
  }
}
```

然后在 profile 目录执行一次 `pnpm install`，再重启 DSH。

> **不要**额外把 `workbench-plus` 的 insert 行写进 profile 的 `cordis.patch.yml`。bundle 方式已经会插入该行；再写一次会让插件管理页的开关失效（关闭后功能仍在）。

### 从 dsh-sidebar-plus 迁移

本插件由 `dsh-sidebar-plus` 0.1.0 改名而来，**两者不能同时启用**（都会往终端菜单和侧栏加东西，行为会重复）。先禁用/卸载旧的，再装这个。侧栏偏好键从 `dsh.sidebar-plus.v1` 改为 `dsh.workbench-plus.v1`，停靠位置与高度需要重设一次。

## 禁用与卸载

- **临时禁用**：在 **插件管理页** 关闭「工作台增强」开关即可（等价于从 `dsh.profile.bundles` 移除）。
- **完全卸载**：在插件管理页移除，或从 `dependencies` 与 `dsh.profile.bundles` 里删掉 `dsh-workbench-plus`，再执行一次 `pnpm install` 并重启。
- 禁用或卸载后：
  - `terminalController.shells` 恢复为原方法，Shell 菜单回到 DSH 默认内容；
  - 底部停靠的 `data-*` 属性、样式、拖拽手柄、右栏顶栏的 Dock side 控件和 CSS 变量会被清理，右侧栏回到原布局；
  - 本地链接的捕获阶段监听被移除，`file://` 链接回到 DSH 原生（点不动的）行为；
  - localStorage 中的偏好键可以保留，也可以手动删除。

## 兼容性

- 目标 DSH 版本：`>=0.2.1-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0`（在 `engines.dsh` 中声明）。每一段都带显式预发布起点，否则 semver 会把 `0.3.0-rc.1` / `0.4.0-rc.1` 排除，整包被判 `incompatible-version`。
- 兼容性记录：0.2.2 的 8 项源码级审计（含 0.2.2-rc.3 / rc.5 复核）保留在 [docs/compat-dsh-0.2.2-rc.1.md](docs/compat-dsh-0.2.2-rc.1.md)；0.3.x 支持已落地，0.9.26 在 **DSH 0.3.0-rc.3** 实机完成功能验证并重截全部市场截图；0.9.28 在 **DSH 0.4.0-rc.1** 实机安装验证。升级到新的 DSH 版本时，仍需按下方的 DOM / service 依赖逐项复核。
- 本地链接打开的 Host opener：DSH 0.4 使用 `remote.desktopFiles.open({ path })`（省略 `action` 即系统默认程序），通过新的冒号关联键 `remote:desktopFiles` 绑定，并同时注册旧的 `remote.desktopFiles` 键以兼容 0.2.x / 0.3.x；0.2.x 的 `session.openWorkspacePath` 仍作为兼容入口。两个宿主入口互斥，存在哪个绑哪个；都缺失时（例如纯 Web `/` 部署、或 Host 无桌面打开能力）插件**不接管点击**，链接保持 DSH 原生行为。
- 预检查使用 `remote.workspaceFiles.stat`：DSH 0.4 的形参为 `(sessionId, { path, hostId? }, signal)`，0.2.x / 0.3.x 为 `(sessionId, path, signal)`；插件先发新形状，只在参数形状被拒时回退旧字符串路径。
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
- 右栏顶栏 Dock side 控件没有第一方公开插槽：插件以 `[data-dockkit-strip-chrome]`（顶栏右侧宿主 chrome 容器）与 `[data-dockkit-split-control]`（分栏按钮）为锚点，在自己的根节点 `[data-wbp-dock-side]` 中放两个 `role="radio"` 按钮（`data-wbp-dock-side-pos` = `right` / `bottom`）。插件只监听 `[data-rightbar-col]` 子树的 childList；其他侧栏内容变化不会触发它。顶栏结构改变时控件不出现；停靠与其他功能仍可用（fail-open）。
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
- **会话状态条只读第一方状态**：它不改写 DSH 的已读记录，也不接管侧栏会话行。若你同时装了其他「会话分诊」类插件，两者的计数可能并存并各自显示；卸载其中一个即可。
- 状态条依赖 `useSessions` / `useWorkspaces` / `useSessionStatus` 三个插槽标准 hook；第一方若改掉它们，状态条会整体消失并保留原侧栏，不会报错或拖坏界面。

## 开发与测试

无构建步骤；`lib/client.js` 是手写的 DSH ModuleLoader 约定的浏览器 bundle。

```powershell
cd <插件目录>
npm ci              # 仅安装本地测试依赖（@deepseek-ai/schemastery 的 test/stubs 替身）
npm test            # 278 条 Node 单测（假 DOM，不启动浏览器）
npm run test:ui     # 150 项真实浏览器布局/配色回归（headless Chrome/Chromium/Edge）
npm run verify:pack # 市场截图资产 + 打包内容 + tgz 干净安装校验（不发布）
npm run verify      # 语法检查 + 以上全部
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
test/*.test.mjs       # Node 内置 test runner（当前 278 条）
scripts/              # 真实浏览器布局回归、打包校验
test/fixtures/ui/     # 第一方/同行插件 footer CSS 夹具与浏览器断言
.github/workflows/ci.yml # CI：单测 + 真实浏览器回归 + 打包校验
docs/                 # DSH 0.2.2-rc.1 兼容性审计、上游 issue 草案
```

## License

MIT
