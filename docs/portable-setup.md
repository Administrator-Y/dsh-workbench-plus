# 在其他电脑上继续开发（便携包说明）

本文件是随压缩包/仓库分发的迁移说明。它只包含**源码与文档**，不包含本机的 DSH profile 配置、浏览器 localStorage 或任何本机路径。

## 包内容

- `package.json` / `cordis.patch.yml` / `LICENSE` / `README*.md` / `AGENTS.md` / `.gitignore`
- `lib/`（Host + Client 两半）、`locale/`、`test/`、`docs/`

不包含：

- `node_modules/`（本插件没有运行时依赖）
- 本机 DSH profile（`%USERPROFILE%\.dsh\profiles\desktop`）
- 侧栏偏好（右侧/底部、高度）——存在浏览器 localStorage，换机后重新设置

## 前置条件

- Windows + DSH Desktop（已验证 **0.2.2-rc.5**；`engines.dsh` 要求 `>=0.2.1-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0`）
- Node.js **>=22**（只用于 `npm test` / `npm run check`；插件 Host 半由 DSH 自带运行时执行）
- 源码放在任意固定路径，路径避免特殊字符；本文以 `D:\dshplugin\dsh-workbench-plus` 为例

## 安装到新电脑的 DSH

推荐直接用 `plugin_manager`（它会替你写 profile，不要手改）：

```
plugin_manager  action: install_bundle  target: link:D:\dshplugin\dsh-workbench-plus
```

`link:` 安装的额外好处是：改 `lib/client.js` 只需刷新页面，不用重新打包安装。

手工安装等价步骤（仅在 `plugin_manager` 不可用时）：

1. 打开 profile 清单 `%USERPROFILE%\.dsh\profiles\desktop\package.json`：
   - `dependencies` 增加（路径改成你的源码路径）：
     ```json
     "dsh-workbench-plus": "link:D:\\dshplugin\\dsh-workbench-plus"
     ```
   - `dsh.profile.bundles` 数组增加 `"dsh-workbench-plus"`。
2. **完全退出并重新打开 DSH**（或在 Plugins 页关闭再开启该插件）。
3. 到 Plugins 页确认 `dsh-workbench-plus` 为启用状态。

> 注意：profile 的 `cordis.patch.yml` 属于本机配置（其他插件、模型等），**不要**把旧电脑的整个 profile 目录拷过来覆盖。

## 从 dsh-sidebar-plus 0.1.0 迁移

本包由 `dsh-sidebar-plus` 改名而来，**两者不能同时装**（都会插入终端菜单与停靠菜单，行为会重复）。迁移步骤：

1. 在 Plugins 页禁用（或卸载）`dsh-sidebar-plus`。
2. 按上面装 `dsh-workbench-plus`。
3. 侧栏偏好键从 `dsh.sidebar-plus.v1` 改为 `dsh.workbench-plus.v1`，位置/高度需要重新设置一次。

## 开发循环

```powershell
cd D:\dshplugin\dsh-workbench-plus
git log --oneline          # 基线 → 改名 → 链接功能，可随时回滚
npm test                   # 55 条 node:test 用例
npm run check              # 三个 lib 文件的语法检查
```

- 改 `lib/client.js`：DSH client-hmr 自动重载，无需重启；不生效时完全退出重开 DSH（Ctrl+R 不重载插件）。
- 改 `lib/index.js` / `lib/shells.js`：在 Plugins 页关闭再开启插件，或重启 DSH。
- 更多约定见根目录 `AGENTS.md`。

## 兼容边界（摘要）

- 不替换第一方终端/侧栏视图；只依赖第一方稳定 DOM 属性与 service，缺失时 fail-open。完整契约见 `docs/compat-dsh-0.2.2-rc.1.md`。
- 侧栏目前只有「右侧 / 底部」两种停靠，没有独立 OS 窗口（DSH 桌面端单窗口且拒绝 `window.open`）。
- `file://` 链接靠 Host opener 打开（DSH 0.3.x 为 `remote.desktopFiles.open({ path })`，0.2.x 为 `session.openWorkspacePath`），因此在纯 Web 部署（Host 无桌面）下不生效；自定义协议（`vscode:` 等）不支持。
