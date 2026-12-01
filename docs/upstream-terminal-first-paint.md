# 上游 issue 草案：侧栏“新建终端”首屏约 4~5 秒才可见提示符（DSH 0.2.2-rc.1 桌面端）

> 状态：**可提交的 issue 草案 + 修复建议**。本文由 dsh-sidebar-plus 侧整理；插件不替换第一方终端视图，因此结论与建议全部指向 DSH 第一方代码。
> 重要口径：下方“已知实测”来自交接记录，其中部分数据可能测于 0.2.1；**提交 issue 前必须先在 0.2.2-rc.1 同一构建上按第 6 节埋点重测**，再写死因果。
> 源码证据路径均相对 `@deepseek-ai/`（`dsh-client-ui-sidebar-terminal` 记作 ST、`dsh-api-terminal-controller` 记作 TC、`dsh-client-ui-sidebar-right` 记作 SR、`dsh-client-modules` 记作 CM）。

## 1. 摘要

桌面端从点击“新建终端”到提示符真正可见约 **4~5 秒**，期间终端区域空白或显示“正在连接…”。
已排除的方向：Host `environment`（~1ms）、Shell 发现（20~200ms）、Host `create`（42~69ms），以及 687KB xterm chunk 的加载/执行（本机实测 13.3ms 编译 + 51.1ms 物料化）。

源码分析确认了两个容易误判的事实：

1. **“connected”不等于“屏幕已画出提示符”。** 客户端收到首个 snapshot 帧后**先**把状态置为 `connected`，**再**等待 xterm 写入回调的 ack；在 ack 之前不会再消费后续 output 帧。因此“connected 早、提示符晚”是当前状态机的固有形态，测量口径必须分开记录。
2. **Host `create` 不等待 shell 提示符。** `create()` 在 PTY 分配成功后就返回，attach 的首个 snapshot 可能是一块空屏，提示符随后才以 `output` 帧到达。

剩余 ~4 秒最可能落在三处之一（按验证优先级）：同版本同构建的测量口径差异（H1）、ConPTY 内交互式 shell 从 spawn 到首个提示符字节的真实耗时（H2）、浏览器主线程首次挂载/首绘开销（H3）。第 6 节给出一次打开即可产出时间线的埋点方案。

## 2. 环境

| 项 | 值 |
|---|---|
| DSH | 桌面端 0.2.2-rc.1（Electron 44.7.0，Windows x64） |
| 系统 | Windows（中文环境），DSH 桌面端，profile `desktop` |
| 触发方式 | 右侧栏 → “新建终端”卡片 / 其 Shell 菜单；快捷键 Ctrl+Backquote |
| 终端的默认 shell | 由 Host `resolveShell` 决定（Windows 默认 `ComSpec`），也可在菜单里选择记忆的 shell |
| 复现频率 | 每次新建终端（含首个终端）稳定出现 |
| 已知例外 | 已打开过的终端在带 `keepMounted` 的标签页里切换时不再重复挂载 |

## 3. 复现步骤

1. 打开右侧栏，展开终端 guide 区域。
2. 点击“新建终端”（或选择某个 shell 后点击）。
3. 计时：从点击到状态显示“connected”约 0.3~0.6 秒（见第 4 节口径说明）；到提示符真正可见约 4.5 秒。
4. 期间终端正文空白或显示“正在连接…”，`connected` 之后仍可能空白约 4 秒。

## 4. 已记录的分段耗时

| 分段 | 数据 | 结论 |
|---|---|---|
| Host `environment` | ~1ms | 可忽略 |
| Shell 发现 `terminalController.shells()` | 20~200ms | 可接受；仅在未指定 `shellPath` 时才走 |
| Host `create`（PTY 分配） | 42~69ms | 可接受；**不等待提示符** |
| Shell 第一段输出 | ~85ms | 可接受（Host 侧首字节口径） |
| 客户端 `click → connected` | ~0.3~0.6s | 与状态机一致；`connected` 在首帧 ack 之前 |
| 客户端 `click → 提示符可见` | ~4.5s | **待解释的剩余成本** |
| 687KB xterm chunk（`client.terminal.js`，686,966B） | 编译 13.3ms + 物料化 51.1ms（本机 Node v24 只读测量） | **不是 4s 来源**，与“预加载该 chunk 无改善”自洽 |
| 非 PTY shell 冷启动（参考） | cmd 160ms / Windows PowerShell 262ms（NoProfile 211ms）/ pwsh 438ms / Git Bash 426ms | 基本排除“shell 自身启动即 4s”；PTY 内交互启动仍需 H2 数据 |

口径警告：`connected` 与“提示符可见”是两个不同事件（见第 5 节）。若其中一条测于 0.2.1，另一条测于 0.2.2-rc.1，差值不能直接归因。

## 5. 已证实的调用链与状态机

完整 14 步链路（含包/文件/行号）见本地分析报告；这里只列与延迟相关的关键点。

1. 点击卡片 → `tab.actions.openTab("terminal", { replaceTab: true })`
   `ST/lib/client.js:93-95`；选 shell 时带 `params.shellPath`，`:125-136`。
2. Tab store commit + 侧栏展开（同步），React 随后挂载 tab body。
   `SR/lib/client.js:1238-1321`（`openContent`，`:1286` 自动展开）；body 挂载受 dockkit 控制（FE `index-BgUyXZcc.js:194` 的 `AZ()`）。
3. 终端正文是懒加载 chunk：
   `ST/lib/client.js:165-179` `react.lazy(async () => ({ default: (await require.async("./client.terminal.js")).TerminalBody }))`，`Suspense fallback: null`。
4. 标题先触发 view 创建（不等 chunk）：`TerminalTitle`（`ST/lib/client.js:224-282`）→ `TC/lib/client.js:1000-1015` `view()` → `refresh()`。
5. `refresh()` 串/并行发出 environment、shells（仅 `shellPath` 未定时）、create：
   `TC/lib/client.js:228-287`；Host 侧 `create` 在 `spawnTerminal` 成功即返回（`TC/lib/index.js:981-1033`，`dsh-subprocess-local/lib/index.js:1618-1682`），**不等待提示符**。
6. `connect()` 先建立 retain hold，再打开 attach 流；首个 yield 是 `snapshot`（可能是空屏）：
   `TC/lib/client.js:306-349`、`TC/lib/types/terminal.js:74-104`。
7. **`connected` 先落地，ack 屏障在后**（关键）：
   `TC/lib/client.js:549-561` 收到首帧即 `patch({ phase: "connected" })`；随后 `:563-584` 把 render 帧交给 React 并 `await` xterm 写入回调的 `acknowledge()`（`TC/lib/client.js:360`）；在 ack 之前，后续 `output` 帧不会被消费。
8. `TerminalScreen` 挂载后才创建 xterm 并 open：
   `CT`（`client.terminal.js`）`13266-13377`（`state.info !== void 0` 才渲染）、`13406-13443`（`new Terminal` / `loadAddon(FitAddon)` / `xterm.open(node)` / `ResizeObserver`，均在 `useLayoutEffect` 中同步执行）。
9. 首帧数据写入并 ack：
   `CT:13460-13472` `xterm.write(data, () => model.acknowledge(revision))`；只有 `visible && writable && 容器有宽高` 时才 fit（`CT:13473-13484`、`13501-13510`）。
10. 客户端渲染链路中**没有**秒级定时器、字体等待或 WebGL/Canvas renderer；侧栏过渡仅 0.3s（`dsh-client-ui-theme/lib/client.js:1464`、`SR/lib/client.js:1451`）。stock terminal 类型**未设** `keepMounted`（`ST/lib/client.js:630-643`）。

## 6. 剩余 ~4s 的候选假设与所需数据

| # | 假设 | 依据 | 需要的证据 | 证伪方式 |
|---|---|---|---|---|
| H1 | 测量口径/版本差异（首要排除） | `connected` 在 ack 之前（第 5.7 节）；两条实测可能来自不同构建 | 同一构建的一条时间线（第 7 节埋点） | `t_first_write_cb / t_first_paint` 若在 `t_connected` 后 <300ms，则 4s 只能落在“提示符数据晚到” |
| H2 | ConPTY 内交互式 shell 从 spawn 到首个提示符字节很慢 | `create` 不等待提示符；`profile()` 对 pwsh/powershell 只给 `-NoLogo` **没有** `-NoProfile`（`TC/lib/index.js:27-33`），会加载用户 profile；Git Bash 用 `-i`；WSL 有冷启动 | Host 侧 spawn 返回时间、node-pty 首个 data chunk、首帧到达时间、实际 `shellPath`/`args` | PTY 内首字节 <500ms → H2 排除 |
| H3 | 浏览器/E2E 首绘卡顿（xterm.open、DomRenderer 首次布局、字体测量、面板过渡叠加） | `xterm.open` 在 `useLayoutEffect` 同步执行；首次打开还叠加 lazy 落地、0.3s 面板过渡、`TerminalTheme`/`getComputedStyle`、ResizeObserver fit 往返 | Electron/Chrome Performance trace、longtask、`t_xterm.open.done`、`t_first_write.cb`、下一 rAF/首绘时间 | xterm.open 完成距 click <500ms 且首写回调紧邻首绘 → H3 不是主因 |
| H4 | 重复 mount/attach（snapshot 重画导致“又空了/晚出现”） | `connect()` 先 `detach()` 再建流（`TC/lib/client.js:306-315`）；`adopt()` 与 `mount()` 两条路径都可能触发 connect；body 卸载重挂会再次 mount | 每次打开的 connect/attach/snapshot 计数与时间戳；Host attach 计数 | 一次打开只有 1 connect / 1 attach / 1 snapshot |
| H5 | chunk 冷路径异常放大（AV 扫描、缓存未命中、服务端每次重新读文件） | `CM/lib/index.js:1024-1048` 每次请求重新读文件 | Network 面板该 chunk 的 `duration/TTFB/from cache` | chunk 请求+执行 <200ms（本机实测已支持）→ H5 排除 |

## 7. 建议的埋点（仅开发/诊断构建，不面向最终用户）

目标：一次打开产出一条可对齐时间线；请求日志里带 `terminalId`、`revision`、`frame.sequence`（不输出终端内容）。

客户端 `performance.mark`：

1. `t.click`：`TerminalGuide` onClick（`ST/lib/client.js:93-95`）与 `openTab` 入口。
2. `t.tab.commit`：`openContent` 的 `advance` 前后（`SR/lib/client.js:1238-1321`）。
3. `t.body.render`：`TerminalBody` 首行与 `model.mount()` effect（`CT:13266-13271`）。
4. `t.chunk.start/end`：`require.async("./client.terminal.js")` 前后（`ST/lib/client.js:167`）。
5. `t.create.settle`：`await remote.create` 前后（`TC/lib/client.js:265-287`）。
6. `t.connect.start`：`connect()` 入口、retain 完成、`remote.attach` 调用（`TC/lib/client.js:306-337`）。
7. `t.first_frame` / `t.connected_patch`：`consume()` 首帧与 phase patch（`TC/lib/client.js:523-561`）。
8. `t.xterm.open.start/end`：`new Terminal` 前、`xterm.open(node)` 后（`CT:13408-13417`）。
9. `t.first_write.start/cb`：`xterm.write(` 前后（`CT:13469-13471`）。
10. `t.rAF1/t.rAF2`：连续两帧 `requestAnimationFrame`；配合 `PerformanceObserver` 的 longtask。

Host `performance.mark`：

1. `create.enter/exit`（`TC/lib/index.js:824-866`）。
2. `spawn.enter` / `workingDirectory.ensure` 后 / `spawnTerminal` 前后（`TC/lib/index.js:981-1033`）。
3. `first PTY data`：只记时间与字节数（`dsh-subprocess-local` 的 data 事件）。
4. `attach.open`、`serialize.start/end`、首帧 yield（`TC/lib/types/terminal.js:74-104`）。
5. `output.first`：收到/广播时间与 sequence（`TC/lib/types/terminal.js:228-235`）。

## 8. 建议的修复（按证据强度 × 收益排序）

1. **stock terminal 默认 `keepMounted: true`**（`ST/lib/client.js:630-643`；消费点 `SR:1568`、`SR:1765`、FE `AZ()`）。
   收益：切换/再次激活标签不再销毁 xterm + attach 流 + snapshot 重画；**对首次打开无效**。
   风险：每个终端常驻 xterm/DOM 与 attach，需回归恢复/重连语义与内存。
2. **把“启动中/等待 shell 提示符”做成显式首屏状态**（`CT:13272` 当前 `state === undefined` 直接 `null`；状态栏只在 phase 变化时显示文案）。
   收益：纯 UX，不改变延迟，但能消除“卡死”观感，并区分“UI 慢”和“shell 慢”。低成本、低风险，建议优先合入。
3. **真预热 xterm chunk**：在 guide 出现/空闲时执行 `require.async("./client.terminal.js")`（模块作用域已有 require），而不是只做 HTTP 预取。
   收益：省掉本机实测 64ms 级别的解析/物料化，并在慢机/AV 环境兜底；风险：所有用户承担 687KB 执行成本，建议 idle 时执行并 fail-open。
4. **补上第 7 节的可观测性**：先把 H2/H4 从假设变成数据，再决定是否需要改 `create` 语义或 shell 启动参数。
5. **评估 `create` 等待首个提示符（有上限）的语义**（可参考 `dsh-terminal-bash/lib/index.js:971-1020` 的 startup 思路）。
   收益：让 `connected` 与“提示符可见”对齐；风险：改变 create 的快速返回语义、影响幂等/取消/清理，不应作为首选。
6. **减少 `adopt()`/`mount()` 引发的重复 connect**（若 H4 成立）：`TC/lib/client.js:213-226`、`289-315`。
7. **为 pwsh/powershell 提供 `-NoProfile` 选项**（若 H2 表明 profile 是主因）：`TC/lib/index.js:27-33`。
   风险：破坏用户 profile（PSReadLine/别名/主题），需要配置开关与迁移说明。

## 9. 插件侧立场（dsh-sidebar-plus）

- 本插件只补 `keepMounted` 运行时标记，**不替换**第一方终端视图；剩余首屏成本不在插件可安全修复的范围内。
- 不建议在插件侧做“预建隐藏终端/提前 spawn PTY”（占用终端上限、改变生命周期）或“预取 chunk”（拿不到第一方的 `require.async`，只能猜 URL，收益 <100ms 且受 HMR rev 影响）。
- 上游若合入 `keepMounted` 默认值，本插件可删除对应补丁（保持 fail-open，重复设置无害）。

## 10. 提交 issue 前需要补的数据

- [ ] 在 DSH 0.2.2-rc.1 **同一构建**上按第 7 节重测：`click→connected`、`connected→首绘`、`click→提示符可见` 三段分别记录。
- [ ] 记录本次点击使用的 `shellPath` 与启动参数、侧栏初始展开态、是否首个终端。
- [ ] 附 Network 面板中 `client.terminal.js` 的 TTFB/from cache，以及 Performance 面板的 longtask 与两帧 rAF 时间。
- [ ] 附 Host 侧 create/spawn/首 PTY data/首 attach 帧时间线（只含时间与字节数，不含终端内容）。
