# 在其他电脑上继续开发（便携包说明）

本文件是随压缩包分发的迁移说明。压缩包只包含**源码与文档**，不包含本机的 DSH profile 配置、浏览器 localStorage 或任何本机路径。

## 包内容

- `package.json` / `cordis.patch.yml` / `LICENSE` / `README*.md` / `AGENTS.md` / `.gitignore`
- `lib/`（Host + Client 两半）、`locale/`、`test/`、`docs/`

不包含：

- `node_modules/`（本插件没有依赖）
- 本机 DSH profile（`%USERPROFILE%\.dsh\profiles\desktop`）
- 侧栏偏好（右侧/底部、高度）——存在浏览器 localStorage，换机后重新设置

## 前置条件

- Windows + DSH Desktop（已验证 **0.2.2-rc.3**；`engines.dsh` 要求 `>=0.2.1-rc.1 <0.3.0-0`）
- Node.js **>=22**（只用于 `npm test` / `npm run check`；插件 Host 半由 DSH 自带运行时执行）
- 解压到任意固定路径，路径避免特殊字符；下文以 `D:\dshplugin` 为例

## 安装到新电脑的 DSH

1. 把压缩包解压，例如得到 `D:\dshplugin\package.json`。
2. 打开 profile 清单 `%USERPROFILE%\.dsh\profiles\desktop\package.json`：
   - `dependencies` 增加（路径改成你的解压路径）：
     ```json
     "dsh-sidebar-plus": "link:D:\\dshplugin"
     ```
   - `dsh.profile.bundles` 数组增加 `"dsh-sidebar-plus"`。
3. **完全退出并重新打开 DSH**（或在 Plugins 页关闭再开启该插件）。
4. 到 Plugins 页确认 `dsh-sidebar-plus` 为启用状态；插件启停只走 Plugins 页，不要手改 `cordis.yml`。
5. 若 Plugins 页提供「从本地目录安装」，也可用它完成同样的 link + bundles 写入。

> 注意：profile 的 `cordis.patch.yml` 属于本机配置（其他插件、模型等），**不要**把旧电脑的整个 profile 目录拷过来覆盖。

## 开发循环

```powershell
cd D:\dshplugin
npm test          # 45 条 node:test 用例
npm run check     # 三个 lib 文件的语法检查
```

- 改 `lib/client.js`：DSH client-hmr 自动重载，无需重启；不生效时完全退出重开 DSH（Ctrl+R 不重载插件）。
- 改 `lib/index.js` / `lib/shells.js`：在 Plugins 页关闭再开启插件，或重启 DSH。
- 更多约定见根目录 `AGENTS.md`。

## 兼容边界（摘要）

- 不替换第一方终端/侧栏视图；只依赖第一方稳定 DOM 属性与 service，缺失时 fail-open。完整契约见 `docs/compat-dsh-0.2.2-rc.1.md`。
- 侧栏目前只有「右侧 / 底部」两种停靠，没有独立 OS 窗口（DSH 桌面端单窗口且拒绝 `window.open`）。
