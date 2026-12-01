# D:\dshplugin 工作目录说明（供本目录内所有会话使用）

本目录是 **DSH Desktop 插件 `dsh-sidebar-plus`（侧栏增强）** 的包根目录，并通过 `link:` 安装进 `desktop` profile。修改前先读完本文件。

## 目录结构

| 路径 | 内容 | 说明 |
|---|---|---|
| `package.json` | 插件清单 | `name` / `main` / `exports` / `dsh` 是安装契约，不要改动或重命名 |
| `lib/index.js` | Host 半 | 探测本机 Shell 并补进「新建终端」菜单（Node 侧） |
| `lib/shells.js` | Shell 探测纯逻辑 | 测试直接引用 |
| `lib/client.js` | Client 半 | **手写** `window.__ModuleLoader__` bundle，无构建步骤；负责底部停靠、图标、菜单行 |
| `locale/` | 菜单文案 | zh/en JSON，插件自注册 locale namespace |
| `cordis.patch.yml` | bundle patch | 包含 include 行；profile 的 `cordis.patch.yml` 不应再插 sidebar-plus 行 |
| `test/` | `node:test` 单测 | 当前 45 条，必须保持全绿 |
| `docs/` | 设计与审计文档 | 索引见 `docs/README.md`；迁移到其他电脑见 `docs/portable-setup.md` |

## 常用命令

```powershell
cd D:\dshplugin
npm test          # 等价于 node --test test/shells.test.mjs test/client.test.mjs（45 条）
npm run check     # node --check lib/client.js、lib/index.js、lib/shells.js
```

## 修改与生效

- Client 半（`lib/client.js`）由 DSH 的 client-hmr 监听，保存后自动重载；若未生效，请用户**完全退出并重开 DSH**（Ctrl+R 不会重载插件）。
- Host 半（`lib/index.js`、`lib/shells.js`）改动需要用户在 Plugins 页关闭再开启插件，或重启 DSH。
- 插件启停只走 Plugins 页 / `plugin_manager`；不要手改 profile 的 `package.json` bundles。

## 兼容与边界（重要）

- 不替换第一方终端/侧栏视图；只依赖第一方稳定 DOM 属性与 service（完整清单见 `docs/compat-dsh-0.2.2-rc.1.md`），缺失时 fail-open（保留 DSH 原生行为，不报错、不崩溃）。
- 右侧栏只做「右侧 / 底部」两种停靠；**不要**尝试把侧栏做成真正的独立 OS 窗口（DSH 桌面端仍是单窗口，且主窗口 `setWindowOpenHandler` 对 `window.open` 返回 deny；应用内浮窗方案另议）。
- 不要改 DSH 内置的「右侧栏/右侧边栏」文案；插件只改自己的文案、图标与几何。
- 不在本目录放临时文件/解包产物；截图、预览、临时脚本一律放 `%TEMP%`。本目录曾经的 `.scratch/` 已清理，不要把类似目录再放回来。

## 测试约定

- 新增/修改行为必须带 `node --test` 用例；保持用例总数只增不减或等价替换，不得留失败用例。
- 测试使用假 DOM（`test/client.test.mjs` 内的 helpers），不启动真实浏览器。
