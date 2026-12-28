# 插件市场截图的隔离演示复刻手册

这份文档记录 **2026-12-28 用真实 DSH 0.4.0-rc.1 + dsh-workbench-plus 0.9.29 重拍 8 张市场截图** 的完整方法。后续升级 DSH 或插件后，照此重建演示环境，不要把当前 `desktop` profile 当作截图环境。

## 0. 最终结果（本次基线）

| 图 | 文件 | 尺寸 | 内容/状态 |
|---|---|---|---|
| 1 | `assets/screenshot-1-statusbar-light.png` | 280×132 | 浅色；filled / native / pill，示例数据 2/2/1/5，含“更多”行 |
| 2 | `assets/screenshot-2-statusbar-popover.png` | 370×338 | 浅色；glyph 样式，点开“今日”，5 条示例会话，TEST / dsh-workbench-plus 分组 |
| 3 | `assets/screenshot-3-local-links.png` | 1294×1000 | 真实对话 + README.zh.md 侧栏预览 + 原生右键文件菜单 |
| 4 | `assets/screenshot-4-shell-detection.png` | 471×508 | 右栏“开始”页的“新建终端” Shell 菜单 |
| 5 | `assets/screenshot-5-dock-side.png` | 708×520 | 右栏只留 README.md 预览，展示顶栏 Dock side 控件 |
| 6 | `assets/screenshot-6-settings.png` | 600×760 | 设置 → 工作台增强 → 会话状态条，全部开关打开、预览关闭 |
| 7 | `assets/screenshot-7-local-files.png` | 600×755 | 设置 → 工作台增强 → 本地文件链接（默认状态） |
| 8 | `assets/screenshot-8-right-sidebar.png` | 600×300 | 设置 → 工作台增强 → 右侧边栏，两开关开启 |

原则：

- **界面必须是真实 DSH 0.4.0-rc.1 Web/Desktop UI**，不是测试夹具、不是合成 DOM、不是 PS。
- 所有演示数据、工作区名称、路径、插件偏好、系统时间都在隔离环境里控制。
- 最终图片不含账号、头像、昵称、余额、费用、API Key、真实工作区/会话或个人用户名路径。
- `screenshots.json` 路径数量仍为 8，不新增第 9 张；同文件名替换即可。

> 本次环境：Windows，DSH Desktop 0.4.0-rc.1，Node 24.22.x，Chrome 159，无头 Chrome + CDP；临时 DSH_HOME 是 `%TEMP%\wbp-shots-home`。不同版本/机器的字体、控件宽度、系统 Shell 列表可能略有差异，以真实截图为准，坐标只是参考。

## 1. 目录与端口约定

| 用途 | 路径/端口 | 说明 |
|---|---|---|
| 临时 DSH_HOME | `%TEMP%\wbp-shots-home` | 不碰 `%USERPROFILE%\.dsh` |
| 临时 profile | `%TEMP%\wbp-shots-home\profiles\shots` | 只含 base、web-app、插件 |
| 无头 Chrome profile | `%TEMP%\wbp-shots-chrome` | 独立 user-data-dir |
| 演示工作区 | `C:\dsh-demo\TEST`、`C:\dsh-demo\dsh-workbench-plus` | 中性路径，不含用户名 |
| DSH Web 端口 | `127.0.0.1:8901` | 先确认端口空闲 |
| CDP 端口 | `127.0.0.1:9223` | 默认 Chrome 远程调试端口 |

不要在文档/截图中使用含用户名的路径（例如 `C:\Users\<name>\...`），也不建议用 `subst` 映射 D:——DSH 会把工作区路径 canonicalize 到真实盘符路径，最终仍可能露出非预期路径。

## 2. 创建隔离 profile 与演示工作区

### 2.1 临时 profile

```powershell
$shotsHome = Join-Path $env:TEMP 'wbp-shots-home'
$shotsProfile = Join-Path $shotsHome 'profiles\shots'
New-Item -ItemType Directory -Path $shotsProfile -Force | Out-Null

# 复制已安装的插件包（或从本地 tgz 解包）到临时 profile 的 node_modules
$srcPlugin = Join-Path $env:USERPROFILE '.dsh\profiles\desktop\node_modules\dsh-workbench-plus'
Copy-Item -LiteralPath $srcPlugin -Destination (Join-Path $shotsProfile 'node_modules\dsh-workbench-plus') -Recurse -Force
```

`$shotsProfile\package.json`：

```json
{
  "name": "dsh-profile-shots",
  "private": true,
  "dependencies": { "dsh-workbench-plus": "0.9.29" },
  "dsh": {
    "profile": {
      "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-workbench-plus"],
      "patchReload": "live"
    }
  }
}
```

再创建同目录的 `cordis.yml`（内容 `[]`）、`cordis.patch.yml`（内容 `[]`）与：

```yaml
packages:
  - .
nodeLinker: hoisted
autoInstallPeers: false
```

不要复制你的真实 `cordis.patch.yml`、sessions、storages 或真实工作区列表；这个包没有运行时依赖，复制整个插件目录到 profile 的 `node_modules` 即可启动验证。若以后新增了运行时依赖，再改用 pnpm 在临时 profile 里安装。

### 2.2 中性演示工作区

```powershell
New-Item -ItemType Directory -Path 'C:\dsh-demo\TEST','C:\dsh-demo\dsh-workbench-plus' -Force | Out-Null
$repo = 'C:\Users\<你>\Documents\dshplugin\dsh-workbench-plus'  # 换成实际仓库根目录
foreach ($f in 'README.md','README.zh.md','package.json','AGENTS.md') {
  Copy-Item -LiteralPath (Join-Path $repo $f) -Destination (Join-Path 'C:\dsh-demo\dsh-workbench-plus' $f) -Force
}
```

`README.*` 在展示首屏之前确认不含用户名/个人路径（复制前可 `Select-String` 检查 `C:\Users\` / 用户名）。图 3/5 的右侧预览用**当前版 README**，不再使用旧版文案。

### 2.3 工作区登记（`workspace.json`）

先启动一次临时 DSH Web（见第 3 节）让它初始化 `storages/workspace.json`，然后**停止服务**，把临时 home 的工作区改名/加一个工作区：

```json
{
  "unit": { "name": "workspace", "version": 3 },
  "global": {
    "initialized": true,
    "workspaceIds": ["<id-1>", "<id-2>"],
    "archivedSessionIds": [],
    "pinnedSessionIds": [],
    "defaultWorkspaceId": "<id-1>"
  },
  "tables": {
    "workspaces": {
      "<id-1>": {
        "title": "TEST",
        "defaultEnvironmentId": "<env-1>",
        "sessionIds": [],
        "createdAt": "2026-12-27T17:24:21.094Z",
        "updatedAt": "2026-12-27T17:40:37.759Z"
      },
      "<id-2>": {
        "title": "dsh-workbench-plus",
        "defaultEnvironmentId": "<env-2>",
        "sessionIds": [],
        "createdAt": "2026-12-28T07:30:00.000Z",
        "updatedAt": "2026-12-28T07:30:00.000Z"
      }
    },
    "environments": {
      "<env-1>": {
        "resources": [{ "kind": "dir", "path": "C:\\dsh-demo\\TEST" }],
        "createdAt": "2026-12-27T17:24:21.094Z",
        "updatedAt": "2026-12-27T17:24:21.094Z"
      },
      "<env-2>": {
        "resources": [{ "kind": "dir", "path": "C:\\dsh-demo\\dsh-workbench-plus" }],
        "createdAt": "2026-12-28T07:30:00.000Z",
        "updatedAt": "2026-12-28T07:30:00.000Z"
      }
    }
  }
}
```

要点：

- 首次初始化时 DSH 可能把 default workspace 指到用户 Documents 下的 `deepseek-harness\default-workspace`；在截图前把它改到 `C:\dsh-demo\TEST`。如果该目录是本次初始化才出现的空目录，确认后再清理，别删除用户已有文件。
- 预览状态条的两个分组名取自**前两个真实工作区标题**，所以必须是 `TEST` 和 `dsh-workbench-plus`，才能与旧图内容一致。
- 如果停服务后要重来，可以删除临时 home 的 `sessions`、`storages\session_projcache`、`cache\session-search` 后重启，重新生成干净空白会话。

> 不要手工编造会话日志。本次试过手写 `session.v4.jsonl.zstd`（v4 validator 能通过），但 DSH 启动时的工作区/会话绑定会重建并把非正常会话忽略，最终仍会自动创建一个空白“新会话”。最稳的路径是第 4 节的真实模型会话。

## 3. 启动真实 DSH Web 与无头 Chrome

PowerShell 启动 DSH（注意不要用 `$home` / `$profile` 这类自动变量名）：

```powershell
$log = Join-Path $env:TEMP 'wbp-shots-server.out.log'
$errlog = Join-Path $env:TEMP 'wbp-shots-server.err.log'
$env:ELECTRON_RUN_AS_NODE = '1'
$env:DSH_HOME = $shotsHome
$env:DSH_PROFILE = 'shots'
$env:DSH_PROFILE_DIR = $shotsProfile
$exe = 'C:\Users\<你>\AppData\Local\Programs\DeepSeek Harness\DeepSeek Harness.exe'
$bin = 'C:\Users\<你>\AppData\Local\Programs\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh\lib\bin.js'
$p = Start-Process -FilePath $exe -ArgumentList @("`"$bin`"",'--profile','shots','--no-open','--host','127.0.0.1','--port','8901') -RedirectStandardOutput $log -RedirectStandardError $errlog -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 4
Get-Content $log | Select-Object -Last 1
# 输出类似：dsh web: http://127.0.0.1:8901/?token=xxxx
```

要点：

- 每次重启 token 都会变，必须从最新日志里取 URL，用该 URL 首次访问授权。
- 不要把日志中的 token 写进截图、文档或提交。
- 启动后首次打开会看到「预览版说明」弹窗（按钮“继续”）和「开始使用」登录弹窗（`button[aria-label="关闭"]`）；用页面脚本/截图前先关闭它们。

无头 Chrome（独立 profile + CDP）：

```powershell
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$ud = Join-Path $env:TEMP 'wbp-shots-chrome'
New-Item -ItemType Directory -Path $ud -Force | Out-Null
$url = 'http://127.0.0.1:8901/?token=...'
$args = @('--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--hide-scrollbars','--remote-debugging-port=9223',"--user-data-dir=$ud",'--window-size=1600,1100','--force-device-scale-factor=1',$url)
Start-Process -FilePath $chrome -ArgumentList $args -WindowStyle Hidden
```

本次实际 CSS 视口为 **1574×1000**，右栏默认宽度 708px。以下裁剪坐标均基于这个视口；换机器或 DSH 版本后先用 `getBoundingClientRect()` 量目标元素再决定裁剪，别硬抄数字。

## 4. 让图 3 出现真实对话（唯一需要模型的一步）

1. 把演示工作区副本准备好（2.2）。
2. 图 1/2/4/5/6/7/8 全部可以在**未登录**状态完成（图 1/2 需要底部“更多”行；登录后会变成头像/昵称行）。所以先做完不需要登录的截图，或在登录前拍完状态条。
3. 图 3 需要真实对话。本次临时把 `%USERPROFILE%\.dsh\.credentials.yaml` 复制到临时 home（先备份临时 home 里的 `.credentials.yaml`），刷新页面后账号自动登录，模型选择器显示可用模型。**不要打印凭据内容，不要截图账号区域，不要提交这个临时 home；拍完恢复临时 home 的空凭据并清理。** 更干净的替代方案是使用一个专门的测试 API Key，而不是复制个人凭据。
4. 在临时页面的演示工作区新建空白会话后，用 CDP 聚焦 composer `[contenteditable="true"]`，发送原图提示（路径改成 `C:\dsh-demo\dsh-workbench-plus`）：

   ```text
   请直接用 Markdown 列出这 4 个本地文件的链接，每条一行并附一句话说明，不要调用任何工具，也不要读取文件：
   C:\dsh-demo\dsh-workbench-plus\README.zh.md、
   C:\dsh-demo\dsh-workbench-plus\README.md、
   C:\dsh-demo\dsh-workbench-plus\package.json、
   C:\dsh-demo\dsh-workbench-plus\AGENTS.md。链接目标写成 file:///C:/dsh-demo/dsh-workbench-plus/<文件名>，显示文字用文件名。
   ```

   CDP 发送方式：`Runtime.evaluate` 聚焦 composer → `Input.insertText` → `Input.dispatchKeyEvent`（Enter 的 keyDown/keyUp）→ 轮询页面直到回复出现。模型回答会自然产生与原图略有差异的说明文字/标题，这属于允许的轻微差异，不要手改内容。
5. 回复出现后（本次约 3 秒），点击回复里的 `README.zh.md` 链接（`a[href$="/README.zh.md"].click()`）：插件应把 README.zh.md 打开到右侧栏预览（验证 `data-rightbar-col` 出现文件内容）。
6. 在该链接上派发 `contextmenu` 事件（`MouseEvent('contextmenu', { bubbles:true, cancelable:true, view:window, button:2, buttons:2, clientX, clientY })`），出现 DSH 原生文件菜单；“在侧边栏打开 / 在浮窗中打开 / 在文件夹显示 / 用 MarkText 打开 / 复制文件路径 / 下载 / 添加到对话”。DSH 0.4 Web 环境的菜单可能是“下载”而不是旧图的“另存为…”。
7. 截图前关闭登录后可能显示的头像/账号区域在裁剪外（图 3 的裁剪从 `x=280` 开始，不含左侧栏）。
8. **拍完后**：停止临时服务，恢复临时 home 的 `.credentials.yaml` 备份（空凭据），再重启服务拍图 1/2（或先拍完未登录版图 1/2、4–8 再临时登录）。最终图 6–8 的裁剪只含设置内容，不含账号区。

## 5. 状态条截图的精确配置

插件偏好 localStorage 键：`dsh.workbench-plus.v1`。可以在临时页面用 `Runtime.evaluate` 写 `localStorage` 后 `location.reload()`；**“用示例数据预览”是会话状态，不是持久偏好**，需在 设置 → 工作台增强 → 会话状态条 里用 `[role=switch][aria-label="用示例数据预览"]` 点开。

本次基线偏好（图 1 用）：

```json
{
  "position": "right",
  "height": null,
  "statusBar": {
    "enabled": true, "awaiting": true, "unread": true, "running": true,
    "today": true, "pulse": false,
    "style": "filled", "palette": "native", "radius": "pill", "solid": true
  },
  "openMode": { "enabled": true, "fallback": "smart", "types": {} },
  "dockEnabled": true, "shellEnabled": true
}
```

- **示例数据计数**：插件自带预览数据是 2/2/1/5，但“今日”依赖本地零点；凌晨执行时 3 小时前那条会落到昨天，显示成 4。为了复刻原图 5，在**页面加载后**执行运行时覆盖：

  ```js
  const fixed = new Date(2026, 11, 28, 15, 0, 0).getTime()
  Date.now = () => fixed
  ```

  然后触发一次 React 重渲染（例如打开/关闭状态条 chip，或打开设置切换“预览”再关掉）。不要指望 `Page.addScriptToEvaluateOnNewDocument` 在辅助连接关闭后还保留——重新连接/刷新会失效，直接在当前页覆盖最稳。
- 重新加载页面后预览会重置为关闭；重新点开即可（`today` 开关仍开启）。
- **图 1**：状态条弹层关闭，裁剪 `x=0, y=850, w=280, h=132`。底部应是四颗 pill（待确认 2 / 未读 2 / 运行中 1 / 今日 5）与“更多”。未登录状态才有“更多”行；登录后会变成头像+昵称，绝不能用那个裁剪。
- **图 2**：保持当前会话不刷新（`Date.now` 覆盖仍在），在设置里把样式切到 **仅图标和数字（glyph）**，关闭设置；点击 `.wbp-chip[data-chip="today"]` 打开弹层；`document.activeElement?.blur()` 去掉焦点描边；若弹层下方露出对话输入框的 `+` 按钮（本次 `.GRgSLq_root` 根节点），临时把 composer 根节点 `visibility:hidden` 后截图并恢复（class 名可能随 DSH 构建变化，按 `[data-composer-card]` 祖先定位）。裁剪 `x=0, y=650, w=370, h=338`。分组必须是 TEST / dsh-workbench-plus（来自 2.3 工作区标题）。

预览示例行（固定文案）：

- 正在执行（1 分钟，TEST，running → 转圈）
- 等你确认这一个（2 分钟，TEST，待确认 → 橙点）
- 跑完了但还没看（35 分钟，TEST，未读 → 绿点）
- 还有一个待批准（9 分钟，dsh-workbench-plus，待确认 → 橙点）
- 后台又更新了一次（3 小时，dsh-workbench-plus，未读 → 绿点）

## 6. 其余截图操作与裁剪

打开设置：点 `button[aria-label="账号菜单"]` → 菜单项文本以“设置”开头 → 设置弹窗里点“工作台增强”。未登录/登录后菜单入口位置相近；只截设置内容区（`x=599, y=112, w=600`）不会带入左侧账号。

| 图 | 操作 | 裁剪（CSS px，1574×1000 视口） |
|---|---|---|
| 4 | 右栏打开“开始”页（`[role=tab]` 文本“开始”，或“新标签页”按钮）；点 `button[aria-label="选择 Shell"]`；“工作区文件/新建终端”是目标卡。若要避免菜单下方露出无关卡的残边，可临时隐藏 `button[aria-label="更多工具"]` | `x=980, y=375, w=471, h=508` |
| 5 | 右栏当前会话打开 `README.md` 预览；把多余标签页的关闭按钮点掉，只留 README.md；顶部应看到 Dock side 两态按钮 | `x=866, y=0, w=708, h=520`（右栏默认起点/宽度） |
| 6 | 设置 → 工作台增强 → **会话状态条**；样式选“实心强调”、配色“DSH 原生”、圆角“胶囊”，显示底部状态条/四项开关/呼吸/实心强调全开，预览关闭；滚动到顶部 | `x=599, y=112, w=600, h=760` |
| 7 | 点“本地文件链接”tab；接管开关开，默认“智能判断”，各类型“跟随默认”；滚动顶部 | `x=599, y=112, w=600, h=755` |
| 8 | 点“右侧边栏”tab；“启用底部停靠”和“启用终端自动识别”都开 | `x=599, y=112, w=600, h=300` |

本次设置弹窗实际矩形约 `x=375,y=100,w=824,h=800`，内容滚动列 `x=587,y=154,w=612,h=746`；上述 `x=599,y=112` 的 600 宽裁剪包含“打开配置文件 / 关闭”和 tab 行，与原图版式一致。DSH 更新后请以实际 DOM rect 为准。

### 图 3 裁剪与右键菜单

- 操作见第 4 节：对话在左、右侧 README.zh.md 预览、链接右键菜单打开。
- 裁剪 `x=280, y=0, w=1294, h=1000`（从侧栏右沿开始，不含账号区）。
- 输出 1294×1000（旧图 1637×994，尺寸差异允许；构图和功能内容一致）。
- 当前菜单项可能显示“下载”而不是“另存为…”，属于 DSH 版本差异。

### 图 4/5 环境差异

无头 Web profile 没有 Desktop 专属的部分引导卡（例如“浏览器”），Shell 列表会反映本机实际探测结果（本次多出 `Bash`）；图 5 的 README.md 标签页是当前版本的独立打开结果。这些不影响插件功能展示，属于允许的轻微调整；若要求与 Desktop 截图完全一致，应在真实 DSH Desktop 隔离实例里操作。

## 7. 截图辅助脚本（CDP）

本次在 `%TEMP%\wbp-cdp.mjs` 使用的最小脚本，Node ≥ 22 自带 WebSocket。将它保存到临时目录，按第 3 节启动 Chrome 后使用。

```js
// wbp-cdp.mjs — eval / eval-file / shot；WBP_CDP_PORT 默认 9223
import fs from 'node:fs'
const PORT = Number(process.env.WBP_CDP_PORT || 9223)
async function open() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
  const target = targets.find(t => t.type === 'page')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok, bad) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => bad(new Error('CDP open failed')), { once: true }) })
  let id = 0; const pending = new Map()
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data)
    if (m.id === undefined || !pending.has(m.id)) return
    const { resolve, reject } = pending.get(m.id); pending.delete(m.id)
    m.error ? reject(new Error(`${m.error.message} (${m.error.code})`)) : resolve(m.result)
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })) })
  await send('Runtime.enable'); await send('Page.enable')
  return {
    send,
    async evaluate(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result?.value
    },
    async screenshot(file, clip) {
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, ...(clip ? { clip: { ...clip, scale: clip.scale || 1 } } : {}) })
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'))
    },
    close() { try { ws.close() } catch {} },
  }
}
const [, , cmd, ...args] = process.argv
const cdp = await open()
try {
  if (cmd === 'eval') console.log(await cdp.evaluate(args.join(' ')))
  else if (cmd === 'eval-file') console.log(await cdp.evaluate(fs.readFileSync(args[0], 'utf8')))
  else if (cmd === 'shot') { await cdp.screenshot(args[0], args[1] ? JSON.parse(args[1]) : undefined); console.log('saved', args[0]) }
  else throw new Error('usage: eval <expr> | eval-file <file> | shot <file> [{"x":0,"y":0,"width":600,"height":760}]')
} finally { cdp.close() }
```

本次常用 eval 片段：

```js
// 关闭开始使用/预览版弹窗
[...document.querySelectorAll('[role=dialog] button')].find(b => b.getAttribute('aria-label') === '关闭')?.click()
const go = [...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.trim() === '继续'); if (go) go.click()

// 打开设置 → 工作台增强
[...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === '账号菜单')?.click()
[...document.querySelectorAll('[role=menuitem]')].find(x => x.innerText.trim().startsWith('设置'))?.click()
// 弹窗内点“工作台增强”
[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.trim() === '工作台增强')?.click()
// 开关 / 样式 / 配色 / 圆角按钮：按 aria-label 或 innerText 找 button 后 .click()
// 示例数据预览：[role=dialog] button[role=switch][aria-label="用示例数据预览"]
```

发送消息（图 3）需要额外的 `Input` 调用（`Input.insertText` + `Input.dispatchKeyEvent`），并把 helper 的 `send` 暴露出来；本次用一个临时脚本在同一个 CDP 连接内完成聚焦、输入、Enter、轮询直到出现“插件的中文说明文档/英文说明文档”等回复文本后结束。

## 8. 检查、替换与发布

1. **隐私检查**（逐张打开确认）：没有账号/头像/昵称、没有 `C:\Users\` 或个人目录、没有真实工作区/会话/标题、没有余额/费用/额度条、没有 API Key/token、没有其他插件工具栏内容。
2. **真实性与内容检查**：图 1/2 数字为 2/2/1/5，图 2 是修复后的正圆/转圈；图 3 场景为真实文件链接预览 + 原生右键菜单；图 4 Shell 菜单是真实探测结果（可能多出 Bash）；图 5 顶栏有 Dock side 控件；图 6–8 开关状态与原图对应；仍是 8 张，没有第 9 张。
3. 覆盖 `assets/screenshot-*.png` 同名文件；`screenshots.json` 路径和数量不变（8 张）时不需要改它。替换前可复制旧图到 `%TEMP%` 作为回滚备份。
4. 跑 `npm run verify:pack`（检查 8 张 PNG、数量上限、无未引用截图、打包清单与干净安装）。若改图名/增删数量，必须同步 `screenshots.json` 并保持 ≤8 张。
5. `git diff --stat` 确认只改截图/文档；提交并推送 `master`。
6. **截图更新不需要重新发布 npm**：`assets/` 不在 npm `files` 白名单里；也不需要给 `awesome-dsh-plugin` 提 PR（截图由市场构建从 GitHub raw 读取，按夜间/手动构建更新，最多等一天）。只有改市场条目描述/分类/名称时才需要新 PR。
7. 同步更新 `AGENTS.md` 里的截图版本说明；如需与市场页面对应，等待下一次市场重建后核对页面 `?v=` 缓存值和截图。

## 9. 收尾清理（必须）

- 停止本次启动的 DSH Web 进程（只停监听 8901 且命令行带 `--profile shots` 的进程）。
- 关闭本次无头 Chrome（只杀 user-data-dir 为 `%TEMP%\wbp-shots-chrome` 的进程）。
- 删除临时 DSH_HOME、Chrome profile、`C:\dsh-demo`（确认不再需要重拍后）、临时 helper 脚本、服务器日志、凭据备份。
- 不要删除真实 `%USERPROFILE%\.dsh\profiles\desktop`、真实 sessions/storages 或你的真实仓库。
- 最后检查临时 home 里的 `.credentials.yaml` 已恢复为空或临时目录已删；确认没有 token/密码进入仓库或聊天截图。

## 10. 本次踩过的坑与反直觉结论

- **PowerShell `$home` / `$profile` 是保留/自动变量**：赋值会报错或指向错误目录，甚至可能把临时文件写进 `C:\Users\<你>\...`。统一用 `$shotsHome`、`$shotsProfile`。
- **`subst D:` 不能保住 D 盘路径**：DSH 会把工作区路径解析到真实目标盘符，会话 slug 也按真实路径生成；最终图 3 采用中性的 `C:\dsh-demo\dsh-workbench-plus` 更干净。
- **手写 session JSONL 不可靠**：即使通过 `restoreReleasedV4Artifact` / `validateSessionEventData` 校验，DSH 启动时仍会因会话索引/工作区归属重建而忽略它；用真实 UI + 真实模型回复生成图 3。
- **`Date.now` 覆盖要在页面内运行时做**：`Page.addScriptToEvaluateOnNewDocument` 在 CDP 辅助连接结束后就没了；直接 `Runtime.evaluate` 改 `Date.now` 后触发重渲染，今天计数才会稳定为 5。
- **登录状态影响底部行**：登录后底部 footer-action 显示的是头像/昵称/账号菜单；未登录才显示“更多”。图 1/2 必须在未登录状态拍，图 3 才临时登录（或使用单独测试 Key）。
- **弹层定位是 fixed**：状态条弹层挂在 body，宽度 360，会覆盖到侧栏右侧；图 2 裁剪需包含 `x=0..370`，底部对话输入框的 `+` 按钮可能从 x>280 漏进画面，临时隐藏 composer 根节点。
- **右键菜单是 DSH 原生菜单**：图 3 里出现“下载”而不是“另存为…”是当前 web profile 的菜单项差异；不需要伪造菜单。
- **市场缓存**：截图推 GitHub 后，market 页面可能要等下一次 `build-site` 探测/构建才显示新图和新版本，`?v=` 哈希会随构建更新；不要把“页面暂时仍是旧图/旧版本”误判为推送失败。
- **不要为了截图碰真实 profile**：所有工作区/会话/偏好/登录态都在临时 DSH_HOME 和临时 Chrome profile 中；真实 `desktop` profile 保持原样。
