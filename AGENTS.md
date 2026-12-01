# dsh-workbench-plus 开发说明（供本目录内所有会话使用）

本目录是 **DSH Desktop 插件 `dsh-workbench-plus`（工作台增强）** 的包根目录。
它由 `dsh-sidebar-plus` 0.1.0 演化而来（改名 + 新增能力），通过 `link:` 安装进 `desktop` profile。修改前先读完本文件。

## 能力边界

三块互不依赖的能力，任何一块发现第一方契约缺失都必须 fail-open（保留 DSH 原生行为，不报错、不崩溃）：

1. **Shell 自动识别**：探测 PowerShell 7 / Git Bash / MSYS2 / Cygwin / Nushell / WSL，追加到「新建终端」菜单，保留 DSH 原有项与顺序。
2. **右侧栏停靠**：只做「右侧 / 底部」两种停靠，底部只铺对话区底部、左侧栏保持整列高度。
3. **本地链接打开**：Markdown 里的 `file:///…` 链接点一下就交给系统默认程序。

## 目录结构

| 路径 | 内容 | 说明 |
|---|---|---|
| `package.json` | 插件清单 | `name` / `main` / `exports` / `dsh` 是安装契约 |
| `lib/index.js` | Host 半 | 包装 `terminalController.shells()`，合并后返回，卸载恢复 |
| `lib/shells.js` | Shell 探测纯逻辑 | 只依赖 Node，测试直接引用 |
| `lib/client.js` | Client 半 | **手写** `window.__ModuleLoader__` bundle，无构建步骤 |
| `locale/` | 卡片文案 | zh/en JSON |
| `cordis.patch.yml` | bundle patch | `id` 必须与 `package.json name`、client bundle `id` 三者一致 |
| `test/` | `node:test` 单测 | 当前 55 条，必须保持全绿 |
| `docs/` | 设计与审计文档 | 索引见 `docs/README.md` |

## 常用命令

```powershell
cd D:\dshplugin\1201\dsh-workbench-plus
npm test          # node --test test/shells.test.mjs test/client.test.mjs（55 条）
npm run check     # node --check 三个 lib 文件
```

## 修改与生效

- Client 半（`lib/client.js`）由 DSH 的 client-hmr 监听，保存后自动重载；若未生效，请用户**完全退出并重开 DSH**（Ctrl+R 不会重载插件）。
- Host 半（`lib/index.js`、`lib/shells.js`）改动需要用户在 Plugins 页关闭再开启插件，或重启 DSH。
- 插件启停只走 Plugins 页 / `plugin_manager`；不要手改 profile 的 `package.json` bundles。

## 本地链接打开（第三块能力）的实现要点

**背景**：DSH 的 Markdown 渲染器只给 http(s) 链接挂 `openExternalLink`；`file:` 目标既不在外部链接白名单，也不被「本地文件」分支接管（它 `URL.canParse` 成功），最终渲染成一个**没有 click 处理、没有 target 的普通 `<a>`**。主进程 `setWindowOpenHandler` / `will-navigate` 只对 http(s) 调 `shell.openExternal`，其余一律 `preventDefault()` 且无兜底 —— 表现为「长得像链接、点了没反应、也不报错」。

**做法**：在 document 上做**捕获阶段** click 委托，命中 `a[href]` 且能解码成本地路径时，`preventDefault` + `stopPropagation`，改走 Host 既有的 `session.openWorkspacePath`（→ `explorer.exe "<file-uri>"` → 系统按 `.html` 关联用默认浏览器打开，frameset 也能完整渲染）。

**关键约束**：

- 只劫持 **plain primary click**；带 Ctrl/Cmd/Shift/Alt 或非左键一律放行，保留浏览器原生「新标签打开」语义。
- `NATIVE_LINK_SCHEMES` 里的协议（http/https/mailto/tel/javascript/vbscript/data/blob/dsh-resource/dsh-app）一律不碰。
- **拿不到 Host opener 时不要 claim**：claim 了却没有后备动作，就会把「没反应」升级成「没反应，而且原生行为也被吞了」。
- `remote.session` 是嵌套 Remote 命名空间，必须在**自己的 `ctx.inject(["remote", "remote.session"], …)`** 里绑定；直接读 `ctx.remote.session` 会抛 `cannot get property ... without inject`，且不要塞进插件级 `inject` 数组（会让整个 fiber 卡在 pending）。
- 纯函数 `decodeLocalFilePath` / `isNativelyHandledScheme` 与 `installLocalLinkOpener` / `installHostPathOpener` 都挂在 `__internals` 上，测试直接覆盖。

## 兼容与边界

- 不替换第一方终端/侧栏视图；只依赖第一方稳定 DOM 属性与 service（清单见 `docs/compat-dsh-0.2.2-rc.1.md`），缺失时 fail-open。
- 右侧栏只做「右侧 / 底部」；**不要**尝试做成独立 OS 窗口（桌面端单窗口且 `setWindowOpenHandler` 对 `window.open` 返回 deny）。
- 不要改 DSH 内置的「右侧栏/右侧边栏」文案；插件只改自己的文案、图标与几何。
- 不在本目录放临时文件/解包产物；截图、预览、临时脚本一律放 `%TEMP%`。
- 自定义协议（`vscode:`、`obsidian:` 等）**开不了**：主进程没有对应兜底，插件层也拿不到 `shell.openExternal`。要支持得改 DSH 本体，不建议。

## 测试约定

- 新增/修改行为必须带 `node --test` 用例；用例总数只增不减或等价替换，不得留失败用例。
- 测试使用假 DOM（`test/client.test.mjs` 内的 helpers），不启动真实浏览器。
- **测试必须与宿主机隔离**：`lib/shells.js` 里 `programFilesRoots(env)` 是唯一的 Program Files 根来源；不要重新写死 `'C:\Program Files'`。曾经因为写死回退，桩环境的测试会扫到真机装的 PowerShell 7，导致 2 条用例在装了 PS7 的机器上必红。
