# 发布与更新流程

本仓库同时存在于三个地方，更新时要分清改哪一份。

| 位置 | 内容 | 谁读它 |
|---|---|---|
| **本仓库** `D:\dshplugin\dsh-workbench-plus` | 源码、测试、文档 | 你 |
| **npm** `dsh-workbench-plus` | 打包产物 | 用户安装、市场读版本号 |
| **awesome-dsh-plugin** 上游 | 一个条目 yml | 市场列表 |

---

## 一、更新分两种情况

### 情况 A：只改代码（修 bug、调样式、加功能）

**不需要动市场条目。** 市场条目的 `data/plugins/*.yml` 里**没有版本号字段**——版本号和下载量由构建时从 npm registry 自动读取。发新版后市场会自己跟上。

### 情况 B：描述里的说法变了

**需要再提一个 PR**，只改你自己的那一条：

```
data/plugins/Administrator-Y__dsh-workbench-plus.yml
```

问自己一句：**这次改动让 README 里的描述变得不准确了吗？**
- 没有 → 走 A
- 有 → 走 A，再走 B

---

## 二、情况 A 的完整步骤

```powershell
cd D:\dshplugin\dsh-workbench-plus

# 1. 改代码（通常是 lib/client.js）

# 2. 测试必须全绿，一条都不能红
npm test          # 期望 161 条以上全过
npm run check     # 三份 lib 文件的语法检查

# 3. 升版本号（语义化）
#    修 bug 用 patch，加功能用 minor，破坏兼容用 major
npm version patch --no-git-tag-version
# 或直接改 package.json 的 version

# 4. 提交推送
git add -A
git commit -m "fix: 说明改了什么"
git push origin master

# 5. 发布到 npm（这一步需要你亲自执行）
npm publish

# 6. 验证（不要跳过）
npm view dsh-workbench-plus version        # 应显示新版本
npm view dsh-workbench-plus dist.tarball   # 确认 tarball 地址可解析
```

### 第 6 步为什么不能跳

`npm publish` 打印 `+ name@version` **不等于装得上**。上游 contributing.md 记录过两种形态：

- 第一次发布会留下 `0.0.0-stage` 占位包，真正版本要再发一次才挂上
- 版本立刻登记成功，但 tarball 在几分钟内返回 404

**判断标准看产物不看提示**：`dist-tags.latest` 等于你的版本，**并且** `dist.tarball` 能下载。

### 真正装一遍验证

```powershell
$t = Join-Path $env:TEMP "verify-$(Get-Random)"
New-Item -ItemType Directory -Path $t | Out-Null
Push-Location $t
'{"name":"t","version":"1.0.0"}' | Set-Content package.json
npm install dsh-workbench-plus
Get-Content node_modules\dsh-workbench-plus\package.json -Raw | ConvertFrom-Json | Select-Object name,version
Pop-Location
Remove-Item $t -Recurse -Force
```

---

## 三、截图和图标：不用提 PR

这两样**只推自己的仓库**，市场夜间构建会自动抓取。

| 内容 | 怎么更新 |
|---|---|
| **截图** | 换 `assets/screenshot-*.png`，必要时改 `screenshots.json` 的路径列表（1-8 张） |
| **图标** | 换 `assets/icon-180.png`（位图，180×180，透明背景） |

`icon:` 字段指向 raw URL，换文件即生效。

> 图标**必须是位图**。市场拒绝 SVG——「列表不会让访客去不可担保的主机取图」。

---

## 四、市场条目的更新

### 原 PR 还没合并

改你 fork 上的那个分支，PR 会自动更新：

```
https://github.com/Administrator-Y/awesome-dsh-plugin
  → data/plugins/Administrator-Y__dsh-workbench-plus.yml
  → 编辑 → 提交到同一分支 Administrator-Y-patch-1
```

### 原 PR 已合并（现在的状态）

**需要新开一个 PR**，流程与首次相同：

1. `git pull` 你 fork 的 main（或点 **Sync fork**）
2. 编辑 `data/plugins/Administrator-Y__dsh-workbench-plus.yml`
3. 提交到新分支 → 向上游 `awesome-dsh-plugin:main` 提 PR

**只改自己那一条**。上游明确要求：更新某个插件的 PR 不该改写别人的条目。

### 不能做的两件事

- ❌ **手工编辑 README** —— 两个 README 由 `data/plugins/*.yml` 生成，合并后 bot 自动重建
- ❌ **在 PR 里动别人的条目** —— 会被追问

---

## 五、两个有时效的风险

### ⚠️ npm token 2027 年 1 月失效

当前 `.npmrc` 里的 token 是带 `Bypass two-factor authentication` 的 Granular Token，npm 在创建时明确警告：

> This token will be revoked in January 2027 because it allows direct publishing without 2FA.

**过期后 `npm publish` 会重新报 `403 2FA required`。**

到时的解决办法：给 npm 账号开启 2FA（Authenticator App），然后

```powershell
npm publish --otp=123456
```

**建议提前开启**，不要等到发布当天才处理。

### ⚠️ DSH 升到 0.4 时

0.9.28 已按下面的步骤完成 0.4 适配，当前 `engines.dsh` 是：

```json
"engines": { "dsh": ">=0.2.1-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0" }
```

0.9.12 之前只有第一段。`<0.3.0-0` 会连 `0.3.0-rc.1` 一起排除：升到 0.3.x 时整包被判 `incompatible-version`。DSH 的判定是 `semver.satisfies(runtimeVersion, range, { includePrerelease: true })`（见 `dsh-app-boot/plugin-compatibility.ts`），所以每段都必须以带预发布标签的版本开头。0.9.28 的改动：

- 第三段 `>=0.4.0-rc.1 <0.5.0-0` 覆盖 0.4.0-rc.1 起的 0.4.x。
- `workspaceFiles.stat` 改用 0.4 的 `(sessionId, { path }, signal)` 形状，旧的字符串形状只在参数被拒时回退。
- Remote 关联键改为 `remote:desktopFiles` / `remote:session` / `remote:workspaceFiles`，旧点号键并行注册以兼容旧宿主。
- 0.9.28 在 DSH 0.4.0-rc.1 实机确认可安装并加载；0.9.29 修复 DSH 0.4 全局 `corner-shape: superellipse(1.5)` 主题把状态圆点变成圆角方形的问题（264 单测 / 135 UI 断言 / verify:pack 全绿）。

上游 contributing.md 有一条相关警告（虽然我们现在没有 `peerDependencies`，将来若加要留意）：

> 不带显式预发布分支的 peer 范围会**静默排除** harness 的所有预发布构建。看起来宽的范围如 `>=0.0.1-rc.1 <0.2.0` 匹配不到 `0.1.0-rc.6`，因为范围里没有比较符落在 `0.1.0` 这个元组上并带预发布标签。要用显式 `||` 分支。

---

## 六、更新后验证市场是否跟上了

```powershell
# 1. 市场索引里你的条目
$idx = Invoke-RestMethod 'https://awesome-dsh-plugin.com/index.json'
$idx.plugins | Where-Object { $_.repository.url -match 'Administrator-Y/dsh-workbench-plus' } |
  Select-Object name, title, @{n='version';e={$_.versions.version}}

# 2. 完整目录里的 npm 关联与安装命令
$p = Invoke-RestMethod 'https://awesome-dsh-plugin.com/plugins.json'
$p.plugins | Where-Object { $_.url -eq 'https://github.com/Administrator-Y/dsh-workbench-plus' } |
  Select-Object npm, version, install, added
```

**两个索引不是一回事**：

| 索引 | 含什么 | 谁读 |
|---|---|---|
| `plugins.json` | 全部条目（15,000+） | 完整目录 |
| **`index.json`** | **只含已关联 npm 的条目**（7,700+） | **市场搜索用这个** |

所以**没发 npm 的插件搜不到**。这是设计如此，不是故障。

---

## 七、市场版本号的更新节奏

市场不是实时跟随 npm，而是由上游仓库的 `build-site.yml` 驱动：

| 触发 | 会探测 npm 吗 |
|---|---|
| 每日 02:23 定时（`schedule`） | ✅ **全量探测** |
| 手动 dispatch | ✅ |
| push（合并 PR） | ❌ 只部署，不探测 |

**所以发新 npm 版本后，市场最多要等一天才显示新版本号。** 这是正常的，不要误以为发布失败。

夜间全量探测很慢（1,400+ 次 API 调用，历史上有过 40 分钟到数小时），偶尔会因 GitHub API 配额耗尽而延迟一天。

---

## 八、发布前自查清单

```powershell
cd D:\dshplugin\dsh-workbench-plus

# 全部应为期望值
npm test                                    # 全绿
npm run check                               # 无语法错误
git status --short                          # 干净
(Get-Content package.json -Raw | ConvertFrom-Json).version   # 版本号
npm view dsh-workbench-plus version         # npm 上的最新版本
```

发布后：

- [ ] `dist-tags.latest` = 新版本
- [ ] `dist.tarball` 能下载
- [ ] 干净目录里 `npm install` 成功
- [ ] 装完后 `dsh.bundle.patch` 与 `icon.svg` 都在
