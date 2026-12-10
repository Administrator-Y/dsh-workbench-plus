# DSH 插件发布手册

从零把 DSH Desktop 插件发布到 **GitHub → npm → 插件市场**。写给在这台机器上工作的 AI agent。

本文不假设插件做什么，只讲发布流程。所有命令和检查点都来自一次真实的完整发布，包括踩过的坑。

**读取顺序**：先看「一、安装契约」——它是其他一切的前提。契约不对，后面全白做。

---

## 一、安装契约（最先做，最容易错）

DSH 通过 `dsh plugin add` 安装一个包，要求 `package.json` 声明 `dsh.bundle`：

```jsonc
{
  "name": "my-plugin",                          // ← ①
  "version": "0.1.0",
  "type": "module",
  "main": "./lib/index.js",
  "exports": {
    ".": "./lib/index.js",
    "./client": "./lib/client.js",              // 有浏览器半才需要
    "./package.json": "./package.json",
    "./cordis.patch.yml": "./cordis.patch.yml",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg"
  },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },  // ← ② 必需
    "client": { "platform": "web" }               // 仅当有浏览器 UI
  },
  "engines": { "dsh": ">=0.2.1-rc.1 <0.3.0-0" },
  "files": ["lib", "cordis.patch.yml", "locale/*.json", "icon.svg", "docs/*.md"]
}
```

仓库根放 `cordis.patch.yml`：

```yaml
- insert:
    - id: my-plugin            # ← ③
      name: my-plugin          # ← ①
```

### 三处 id 必须完全一致

| 位置 | 字段 |
|---|---|
| ① `package.json` | `name` |
| ② `cordis.patch.yml` | 插入行的 `name` |
| ③ `lib/client.js` | `window.__ModuleLoader__.load({ id: "..." })` |

**任何一处不一致，浏览器半就找不到宿主行，插件显示「运行中」但界面无反应。**

> **市场打回的首要原因**是只声明了 `dsh.client` 而没有 `dsh.bundle`。那样 `dsh plugin add` 装不上。两者都要。

### 验证契约

```powershell
node -e "const j=require('./package.json');console.log(j.name, j.dsh&&j.dsh.bundle&&j.dsh.bundle.patch, j.dsh&&j.dsh.client&&j.dsh.client.platform)"
Get-Content cordis.patch.yml
```

---

## 二、发布前必备的六个文件

| 文件 | 作用 | 缺失后果 |
|---|---|---|
| `LICENSE` | 许可证 | 市场不收 |
| `README.md` + `README.zh.md` | 双语说明 | 体验差，非硬性 |
| `icon.svg` | DSH 插件页图标 | 用默认图 |
| `assets/icon-180.png` | **市场卡片图标** | 市场退回头像 |
| `screenshots.json` | 市场详情页截图 | 市场从 README 抽图 |
| `marketplace-entry.yml` | 提交给市场的条目内容 | — |

### 市场图标必须是位图

市场明确拒绝 SVG：

> SVG 与第三方图床会被拒绝——列表不会让访客去不可担保的主机取图。

需要一张 **180×180 的 PNG（透明背景）**。如果只有 SVG，用浏览器渲染成 PNG：

```powershell
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$html = '<html><body style="margin:0"><img src="file:///C:/path/icon.svg" width="180" height="180"></body></html>'
Set-Content -Path "$env:TEMP\icon.html" -Value $html -Encoding UTF8
& $chrome --headless --disable-gpu --hide-scrollbars --default-background-color=00000000 `
  --screenshot="C:\path\assets\icon-180.png" --window-size=180,180 "file:///$env:TEMP/icon.html"
```

**验证像素而不是肉眼看缩略图**：

```powershell
# 用 Python 检查底部状态条是否实心、四角是否透明
python -c "from PIL import Image; im=Image.open('assets/icon-180.png'); print(im.size, im.mode, im.getpixel((0,0)))"
```

### screenshots.json

```json
[
  "assets/screenshot-1.png",
  "assets/screenshot-2.png"
]
```

规则：

- **1-8 张**
- 路径**相对该文件**，不能以 `/` 开头，不能含 `..`
- 图片必须已在仓库里
- 换截图**只需推自己仓库**，不用重提 PR

**截图必须是真实界面**。不要用 HTML 伪造产品截图——那是在用假图宣传。

---

## 三、GitHub

```powershell
git init
git add -A
git commit -m "feat: initial release"
git branch -M main                 # 或保持 master，但要与 icon URL 一致
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

### 必须加 `dsh-plugin` topic

GitHub 仓库页 → 右侧 **About** → 齿轮 → **Topics** 填 `dsh-plugin` → **按 Enter 变成标签** → Save。

**不按 Enter 不会生效。** 用 API 验证：

```powershell
Invoke-RestMethod "https://api.github.com/repos/<owner>/<repo>/topics" -Headers @{'User-Agent'='x'}
```

`names` 里必须有 `dsh-plugin`。CI 会检查这一项。

### 仓库必须满 1 天

CI 自动检查创建时间。刚建的仓库会被挡，等一天即可。

---

## 四、npm 发布（含两个政策坑）

### 前置配置

```jsonc
{
  "private": false,                      // 否则 npm publish 直接拒绝
  "publishConfig": { "access": "public" },
  "repository": {                        // 必须指回市场收录的那个仓库
    "type": "git",
    "url": "git+https://github.com/<owner>/<repo>.git"
  },
  "keywords": ["dsh", "dsh-plugin"]
}
```

### 坑 1：npm 强制 2FA（2025-12 起）

```
403 Forbidden - Two-factor authentication or granular access token
with bypass 2fa enabled is required to publish packages.
```

**解决办法**：<https://www.npmjs.com/settings/~/tokens> 创建 **Granular Access Token**：

| 字段 | 值 |
|---|---|
| Permissions | `Read and write (publish and stage)` |
| Select packages | `All packages` |
| **Bypass two-factor authentication (2FA)** | ☑ **必须勾选** |
| Organizations → Permissions | **`No access`**（选了组织权限却没选组织会报错） |

```powershell
npm config set //registry.npmjs.org/:_authToken "npm_xxxxx"
npm publish
```

> ⚠️ 这个 bypass token **2027 年 1 月会被 npm 强制撤销**。届时要开账号 2FA 用 `npm publish --otp=123456`。

### 坑 2：新包名首发的 staged publishing

`npm publish` 打印 `+ name@version` **不等于装得上**。首次发布会先落一个 `0.0.0-stage` 占位包（几百字节的空壳），真版本进待审队列。

**判断标准看产物不看提示**：

```powershell
$r = Invoke-RestMethod 'https://registry.npmjs.org/<name>'
$r.'dist-tags'.latest          # 必须等于你的版本
$r.versions.'<version>'.dist.tarball   # 必须能下载
```

**如果查到的是 `0.0.0-stage`，等几分钟再查**，不要立刻重试——registry 有缓存延迟。必要时再发一次同一版本会把真版本挂上。

### 真正装一遍验证

```powershell
$t = Join-Path $env:TEMP "verify-$(Get-Random)"
New-Item -ItemType Directory $t | Out-Null
Push-Location $t
'{"name":"t","version":"1.0.0"}' | Set-Content package.json
npm install <name>
Get-Content node_modules\<name>\package.json -Raw | ConvertFrom-Json | Select name,version
Pop-Location
Remove-Item $t -Recurse -Force
```

发布 npm 的收益：市场卡片显示版本与下载量；**用户安装不需要本机装 git**。

---

## 五、提交插件市场

参考：<https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md>

### 只提交一个文件

`data/plugins/<owner>__<repo>.yml` —— 文件名由 `url` 推出，**用双下划线**连接 owner 和 repo。

```yaml
url: https://github.com/<owner>/<repo>
name: <owner>/<repo>
category: ui
description:
  en: 'One line ending with a period.'
  zh: '一句话描述，以句号结尾。'
icon: https://raw.githubusercontent.com/<owner>/<repo>/main/assets/icon-180.png
```

**不要**手工编辑 README——它们由 `data/plugins/*.yml` 生成。
**不要**在 YAML 里写注释——注释会变成数据。
**描述含 `: ` 必须加引号**，否则解析失败。

### 完整提交步骤

1. Fork <https://github.com/awesome-dsh-plugin/awesome-dsh-plugin>
2. 在 fork 里进 `data/plugins/` → **Add file** → **Create new file**
3. 文件名与内容如上
4. **提交时必须选 `Create a new branch for this commit and start a pull request`**

   ⚠️ 选 `Commit directly to the main branch` 会把改动留在自己 fork，**不会产生给上游的 PR**。

5. 打开跨 fork 对比页：

   ```
   https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/compare/main...<owner>:<branch>
   ```

6. 勾选模板里的 checkbox（`- [ ]` → `- [x]`），点 **Create pull request**

### 判据：PR 是否指向上游

```powershell
$pr = Invoke-RestMethod "https://api.github.com/repos/awesome-dsh-plugin/awesome-dsh-plugin/pulls/<n>" -Headers @{'User-Agent'='x'}
$pr.base.repo.full_name    # 必须是 awesome-dsh-plugin/awesome-dsh-plugin
$pr.head.repo.full_name    # 必须是 <owner>/awesome-dsh-plugin
```

两者相同 = PR 建在自己 fork 里，需重做。

### CI 会检查什么

| 检查 | 说明 |
|---|---|
| 文件名 = url 推出的 slug | 双下划线 |
| `dsh.bundle` 存在 | 最常见打回原因 |
| 仓库满 1 天 | 缓存会自动重跑 |
| `awesome-lint` | 格式 |
| READMEs 能否重新生成 | 维护者会处理 |

**CI 耗时不可控**：这个仓库有 1.4 万个条目，`build-site.mjs` 里有两次全量 `git log -p`，实测跑过 **40 分钟**。17 个前置检查都是 `success` 之后才卡在构建。**不是提交的问题**。

---

## 六、收录之后：两个索引的区别

| 索引 | 含什么 | 谁读 |
|---|---|---|
| `plugins.json` | 全部条目 | 完整目录 |
| **`index.json`** | **只含已关联 npm 的条目** | **市场搜索用这个** |

**没发 npm 的插件在 `plugins.json` 里，但搜不到。**

### 为什么会延迟

上游 `build-site.yml`：

| 触发 | 探测 npm 吗 |
|---|---|
| 每日 02:23 定时 | ✅ 全量探测 |
| 手动 dispatch | ✅ |
| **push（合并 PR）** | ❌ 只部署，不探测 |

所以 PR 合并当天，条目进了 `plugins.json` 但没进 `index.json`，要等当晚定时任务跑完 `probe-npm.mjs`。

关联成功后 `install` 字段会从 `github:owner/repo` 变成包名——**后者不需要用户装 git**。

### 验证

```powershell
# 市场能搜到吗
$idx = Invoke-RestMethod 'https://awesome-dsh-plugin.com/index.json'
$idx.plugins | Where-Object { $_.repository.url -match '<repo>' } | Select name,title,@{n='v';e={$_.versions.version}}

# 完整目录记录
$p = Invoke-RestMethod 'https://awesome-dsh-plugin.com/plugins.json'
$p.plugins | Where-Object { $_.url -eq 'https://github.com/<owner>/<repo>' } | Select npm,version,install,icon
```

---

## 七、更新流程

| 改什么 | 要做什么 |
|---|---|
| **代码** | 测试 → 升版本 → `git push` → `npm publish` |
| **截图** | 换 `assets/*.png` + 改 `screenshots.json`，**只推自己仓库** |
| **图标** | 换 `assets/icon-180.png`，**只推自己仓库** |
| **描述 / 分类** | 改 `data/plugins/*.yml`，**需要新提 PR** |

版本号语义化：修 bug 用 patch，加功能用 minor，破坏兼容用 major。

**市场版本号最多延迟一天**（等夜间探测），不要误以为发布失败。

---

## 八、Client 半开发的三个硬性约束

做 DSH 插件容易在这三处翻车。

### 1. 插件级 `inject` 是硬性前置条件

```js
export const inject = []                    // ✅ 保持空

function install(ctx, log) {
  ctx.inject(['skills'], (scope) => {       // ✅ 运行时注入
    const skills = scope.get('skills')
    if (!skills) return
    // ...
  })
}
```

```js
export const inject = ['skills']            // ❌ 整个插件会卡死
```

**插件级 `inject` 里的服务必须在 `apply()` 之前就绪**，否则 fiber 停在 pending，**`apply` 一次都不会被调用**。

表现：Plugins 页显示「运行中」，但所有功能失效，**且没有任何日志**。

排查顺序（不要跳）：

1. `apply` 执行了吗？——在开头写一个文件，看它出不出现
2. 写文件的代码能在 ESM 里跑吗？——**`require` 不存在**，用 `import { writeFile } from 'node:fs/promises'`
3. 服务拿到了吗？——在 `ctx.inject` 回调里打日志
4. 注册被接受了吗？——检查返回结构

### 2. 设置页的 handler 必须在 `inject` 工厂里提供

```js
ctx.slots.register({
  name: "settings.section",
  id: "my-plugin",
  label: () => translate(t, "settingsTitle"),
  inject: () => ({
    t: t,
    getSettings: getSettings,
    onToggle: toggleSetting,
    // ← 面板里调用的每个 handler 都必须在这里，漏一个就是静默失效
  }),
}, MySettingsPanel)
```

**漏了会怎样**：面板里 `typeof props.onXxx !== "function"` 直接 return，**控件看起来能点，实际什么都不写**。

写一个结构测试遍历面板用到的每个 key，断言 `inject` 工厂都提供它。

### 3. 持久化字段必须同时出现在 reader 和 writer

```js
function normalizePrefs(raw) {          // 读
  return { position: ..., statusBar: ..., openMode: normalizeOpenMode(source.openMode) };
}

function writePrefs(storage, prefs) {   // 写
  storage.setItem(KEY, JSON.stringify({
    position: prefs.position,
    statusBar: normalizeStatusBar(prefs.statusBar),
    openMode: normalizeOpenMode(prefs.openMode),   // ← 漏了就是静默丢失
  }));
}
```

**漏了会怎样**：设置在内存里生效、界面立刻更新、**刷新后回到默认**。

加一个往返测试：写入非默认值 → 读回 → 断言修改保留 → 且下游逻辑按新值执行。

---

## 九、发布前检查清单

```powershell
cd <插件目录>

# 1. 契约
node -e "const j=require('./package.json');console.log(j.name,j.dsh?.bundle?.patch,j.dsh?.client?.platform)"

# 2. 测试
npm test                    # 必须全绿

# 3. 语法
npm run check               # 或 node --check lib/*.js

# 4. git 干净且已同步
git status --short
git fetch origin; git rev-parse HEAD; git rev-parse origin/main

# 5. 打包内容
npm pack --dry-run          # 确认 files 里该有的都在
```

发布后：

- [ ] `dist-tags.latest` = 新版本
- [ ] `dist.tarball` 能下载
- [ ] 干净目录里 `npm install` 成功
- [ ] 装完 `dsh.bundle.patch` 与图标都在
- [ ] 市场 `index.json` 里能找到（夜间探测后）

---

## 十、这次真实踩过的坑（按代价排序）

| # | 坑 | 代价 | 教训 |
|---|---|---|---|
| 1 | 插件级 `inject: ['skills']` 让整个 fiber 卡死，无任何日志 | 4 个版本 | 服务走 `ctx.inject`，先确认 `apply` 是否执行 |
| 2 | 设置页 `inject` 工厂漏 handler | 3 个版本 | 面板用到的每个 handler 都要注入，写结构测试 |
| 3 | `writePrefs` 漏写新字段 | 2 个版本 | 持久化字段读写真两处，写往返测试 |
| 4 | npm 2FA 政策变更 | 反复试错 | 用带 bypass 的 granular token，注意 2027/01 失效 |
| 5 | staged publishing 占位包误判为失败 | 误报成功 | 看 `dist-tags.latest` 和 `dist.tarball`，不看 `npm view version` |
| 6 | PR 建在自己 fork 里 | 重做一次 | 判 `base.repo` 与 `head.repo` 是否不同 |
| 7 | icon 写 `main` 但默认分支是 `master` | 404 | 提交前验证 icon URL 返回 200 |
| 8 | 文件名双下划线看错 | 差点被 CI 拒 | 用 API 核对文件名字符串，不看截图 |
| 9 | 用 HTML 伪造产品截图 | 返工 | 截图必须是真实界面 |

---

## 十一、命令速查

```powershell
# 测试
npm test

# 打包（含校验）
npm pack --pack-destination dist
tar -xzf dist/<name>-<ver>.tgz -C $env:TEMP\v
# 对比包内文件与源码的 SHA256

# 发布
npm publish
npm view <name> version
npm view <name> dist.tarball

# 市场索引查询
Invoke-RestMethod 'https://awesome-dsh-plugin.com/index.json'
Invoke-RestMethod 'https://awesome-dsh-plugin.com/plugins.json'

# PR 状态
Invoke-RestMethod "https://api.github.com/repos/awesome-dsh-plugin/awesome-dsh-plugin/pulls/<n>" -Headers @{'User-Agent'='x'}
```

---

## 十二、给 agent 的工作方式建议

1. **先读安装契约，再动手**。契约错误会让后面所有工作无效。
2. **改完必须验证产物，不要验证代码意图**。`npm publish` 打印成功不等于装得上；`apply()` 存在不等于执行了。
3. **失败时先缩小范围**：是没执行、没拿到、还是判断错？在真实环境里插日志比读代码更快。
4. **每个修复配一条会变红的测试**。写完测试后把修复删掉，确认测试失败——否则你不知道测试有没有效。
5. **不要用伪造的材料**（假截图、假数据）证明功能。用户一眼能看出来。
6. **提交前把未提交的东西清干净**。多版本累积在本地是真实风险。
