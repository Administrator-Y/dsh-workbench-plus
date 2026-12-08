# 提交到 DSH 插件市场

本仓库存档：为 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 收录所做的准备、实际提交过程、以及其中踩到的坑。

**结果：已收录。** PR [#21560](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/21560)，2026-12-07 10:36 合并，提交到合并 2 小时 4 分钟，无修改要求。

| 指标 | 值 |
|---|---|
| 提交 | 2026-12-07 08:42 |
| 合并 | 2026-12-07 10:36 |
| CI 耗时 | 40 分 34 秒 |
| 改动 | +7 行，1 个文件 |
| 评审意见 | 无（直接合并） |

参考：<https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md>

---

## 一、入库条件（全部已满足）

| 条件 | 本仓库状态 |
|---|---|
| `package.json` 声明 `dsh.bundle` | ✅ `dsh.bundle.patch: ./cordis.patch.yml` |
| 仓库根有 `cordis.patch.yml` | ✅ `- insert: - id: workbench-plus / name: dsh-workbench-plus` |
| 真实可用代码 | ✅ `lib/client.js` 3700+ 行 + Host 半，161 条测试 |
| MIT 许可证 | ✅ `LICENSE` |
| 仓库满 1 天 | ✅ 2026-12-04 建，提交时 3.4 天 |
| 仓库带 `dsh-plugin` topic | ✅ |
| 图标是 GitHub 托管位图 | ✅ `assets/icon-180.png`，180×180 |
| 截图 1-8 张 | ✅ 6 张，`screenshots.json` 相对路径 |
| npm 包 `repository` 指回本仓库 | ✅ |

> **最常见的打回原因是只声明 `dsh.client`、没有 `dsh.bundle`** —— 那样无法通过 `dsh plugin add` 安装。本仓库两者都有。

---

## 二、提交方式（实际走的流程）

只需要**一个文件**：`data/plugins/Administrator-Y__dsh-workbench-plus.yml`

文件名由 `url` 推出：`owner/repo` 用双下划线连接 → `Administrator-Y__dsh-workbench-plus.yml`。

```yaml
url: https://github.com/Administrator-Y/dsh-workbench-plus
name: Administrator-Y/dsh-workbench-plus
category: ui
description:
  en: '...'
  zh: '...'
icon: https://raw.githubusercontent.com/Administrator-Y/dsh-workbench-plus/master/assets/icon-180.png
```

### 步骤

1. Fork <https://github.com/awesome-dsh-plugin/awesome-dsh-plugin>
2. 在 fork 里进入 `data/plugins/` → **Add file** → **Create new file**
3. 文件名和内容如上
4. 提交时**必须选 `Create a new branch for this commit and start a pull request`**

   ⚠️ 选 `Commit directly to the main branch` 会把改动留在自己的 fork 里，**不会产生给上游的 PR**。

5. 打开跨 fork 对比页：

   ```
   https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/compare/main...Administrator-Y:Administrator-Y-patch-1
   ```

6. 把 checkbox 列表里的 `- [ ]` 改成 `- [x]`，然后 **Create pull request**

### 不要做

- ❌ 手工编辑 README（由 `data/plugins/*.yml` 生成，合并后 bot 自动重建）
- ❌ 在 YAML 里写注释（注释会被当作数据）
- ❌ 在同一个 PR 里动别人的条目

---

## 三、这次踩到的坑

### 坑 1：文件名看错

截图里字体小，把 `Administrator-Y__` 误看成 `Administrator-Y_`。查 API 才知道文件名字符串里有**两个**下划线。

**教训**：文件名必须严格等于 url 推导的 slug，用 API 核对而不是看截图。

### 坑 2：`icon` 用了 SVG

市场明确拒绝 SVG：

> SVG 与第三方图床会被拒绝——列表不会让访客去不可担保的主机取图。

本仓库原本只有 `icon.svg`（DSH 插件页用），市场需要**位图**。补了一张 180×180 透明 PNG 到 `assets/icon-180.png`。

两者的分工：

| 文件 | 用途 |
|---|---|
| `icon.svg` | DSH Plugins 页的图标（`exports["./icon"]`） |
| `assets/icon-180.png` | 市场卡片（条目里的 `icon:` 字段） |

### 坑 3：`icon` URL 写错分支

本仓库默认分支是 **`master`**，不是 `main`。第一次写成 `/main/assets/icon-180.png` 返回 404。

市场会拒绝加载不了的图标，所以提交前必须先验证 URL 返回 200。

### 坑 4：PR 建在了自己的 fork 里

第一次按默认选项提交到了 `Administrator-Y/awesome-dsh-plugin:main`，`base.repo` 和 `head.repo` 是同一个仓库，上游看不到。

**判据**：`base.repo.full_name` 与 `head.repo.full_name` 不同，才是跨 fork 的 PR。

### 坑 5：CI 跑了 40 分钟

历史抽样的 9 次运行平均 1.2 分钟，但那次跑了 **40 分 34 秒**。

原因在这个仓库的规模：14,731 个条目，`build-site.mjs` 里有两次全量 `git log`：

```js
execSync(`git log --reverse --date-order --format=%x01%cI -p -- README.md`)
execSync('git log --diff-merges=first-parent --diff-filter=A ... -- data/plugins/')
```

`git log -p` 要为每个提交计算 README 的完整 diff，而那个 README 有一万多行条目。

**这不是提交者的责任**，17 项前置检查全部 `success`。

---

## 四、npm 发布：两个策略层面的坑

### 坑 6：2FA 强制策略

`npm publish` 返回：

```
403 Forbidden - Two-factor authentication or granular access token
with bypass 2fa enabled is required to publish packages.
```

npm 在 2025 年 12 月起收紧：**发布包必须通过 2FA**，账号没开 2FA 就一律 403。

解决办法是在 <https://www.npmjs.com/settings/administrator-y/tokens> 创建 **Granular Access Token**，配置：

| 字段 | 值 |
|---|---|
| Permissions | `Read and write (publish and stage)` |
| Select packages | `All packages` |
| **Bypass two-factor authentication (2FA)** | ☑ **必须勾选** |
| Organizations → Permissions | `No access`（选了组织权限却没选组织会报错） |
| Expiration | 90 days |

然后：

```powershell
npm config set //registry.npmjs.org/:_authToken "npm_xxxxx"
```

> ⚠️ 这个 token **2027 年 1 月会被 npm 强制撤销**。届时要开账号 2FA，用 `npm publish --otp=123456`。详见 [release.md](release.md)。

### 坑 7：新包名首发的 staged publishing

`npm publish` 打印 `+ dsh-workbench-plus@0.6.3` 之后，`npm view` 查到的却是：

```
versions: ["0.0.0-stage"]
dist-tags: { latest: "0.0.0-stage" }
```

这是 npm 的**分阶段发布**机制：新包名首次发布会先落一个 `0.0.0-stage` 占位包（340 字节的空壳），真正版本进待审队列。

**实际观察到的**：我们的 0.6.3 其实**已经成功了**，只是 registry 缓存有延迟，几分钟后 `dist-tags.latest` 才指向 `0.6.3`。期间我误判为失败，让你反复折腾 token。

**教训**：`npm publish` 成功后如果查到的是占位包，先等几分钟再查，不要立刻重试。判断标准是 `dist-tags.latest` 和 `dist.tarball`，不是 `npm view version` 的首次返回。

---

## 五、市场索引：两个不同的文件

这是收录后最容易困惑的地方。

| 索引 | 条目数 | 含什么 | 谁读 |
|---|---|---|---|
| `plugins.json` | 15,000+ | **全部**收录条目 | 完整目录 |
| **`index.json`** | 7,700+ | **只含已关联 npm 的条目** | **市场搜索用这个** |

**没发 npm 的插件在 `plugins.json` 里，但搜不到**——因为市场读 `index.json`。

### 为什么会延迟一天

上游 `build-site.yml` 的规则：

| 触发 | 探测 npm 吗 |
|---|---|
| 每日 02:23 定时 | ✅ 全量探测（`PROBE_ALL=1`） |
| 手动 dispatch | ✅ |
| **push（合并 PR）** | ❌ 只部署，不探测 |

所以 PR 合并当天，条目进了 `plugins.json` 但**没进 `index.json`**。要等当晚的定时任务跑完 `probe-npm.mjs`，把 npm 关联写进 `npm-map.json`，`index.json` 才会收录。

夜间全量探测很慢（1,400+ 次 API 调用 + 40 分钟的 `build-site`），偶尔因 API 配额耗尽延迟。

### 验证命令

```powershell
# 市场能搜到吗（读 index.json）
$idx = Invoke-RestMethod 'https://awesome-dsh-plugin.com/index.json'
$idx.plugins | Where-Object { $_.repository.url -match 'Administrator-Y/dsh-workbench-plus' } |
  Select-Object name, title, @{n='version';e={$_.versions.version}}

# 完整目录里的记录（读 plugins.json）
$p = Invoke-RestMethod 'https://awesome-dsh-plugin.com/plugins.json'
$p.plugins | Where-Object { $_.url -eq 'https://github.com/Administrator-Y/dsh-workbench-plus' } |
  Select-Object npm, version, install, added, icon
```

关联成功后的 `install` 字段会从

```
dsh plugin --profile web add github:Administrator-Y/dsh-workbench-plus
```

变成

```
dsh plugin --profile web add dsh-workbench-plus
```

后者**不需要用户本机装 git**——这是发 npm 的主要收益。

---

## 六、关于「一个包还是多个」

常见疑问：四项能力要不要拆成四个包？

**不拆。** 理由：

| 理由 | 说明 |
|---|---|
| 共用基础设施 | 四块用同一份 `PREFIX`、词条表、`readPrefs`/`writePrefs`、`installStyles()` |
| 市场规则 | `contributing.md` 拒绝的是「只有依赖清单的聚合包」；一个包做四件事是允许的 |
| 用户成本 | 拆开后装四次、设置页出现多个同名条目 |
| PR 限制 | 一个 PR 最多 3 条，拆成四块要开两个 PR |

**该拆的信号**是「对另一项有硬依赖」或「换了目标用户群」，不是功能数量。

不需要的能力可以在「设置 → 工作台增强」里单独关闭，**无需卸载**。

---

## 七、条目字段速查

```yaml
url: https://github.com/owner/repo          # 必填
name: owner/repo                            # 必填，链接文字
category: ui                                # 必填
description:
  en: 'Single line ending with a period.'   # 必填，单行，句号结尾
  zh: '一行中文，以句号结尾。'                # 可选，不写维护者会补
icon: https://raw.githubusercontent.com/.../icon-180.png    # 可选，位图
tarball: https://github.com/.../releases/download/v1.0.0/x.tgz  # 可选
```

可用 `category`：`agi` `ui` `usage` `theme` `model` `identity` `session` `memory` `tools` `wsl` `browser` `vision` `voice` `docs` `skill` `workflow` `git` `notify` `dev` `security` `remote` `market` `fun`

- 主题/皮肤类必须选 `theme`（会自动进 dsh-market 的主题 Tab），本插件是功能增强，选 `ui` 正确。
- **描述含 `: ` 必须加引号**，否则 YAML 解析失败。

---

## 八、评审会看什么

CI 通过是**前置条件**，不是结论。维护者会实际阅读目标仓库：

1. **代码是否与条目声明一致** —— 包括描述里的数字与 API 名称
2. 分类是否合理（不贴切会被直接改，不会打回）
3. 是否真实可用的代码而非空壳
4. 是否与已有条目重复（规则是「谁更好」，不是先来后到）
5. 源码是否可疑（混淆、凭据外传、异常安装行为）
6. 是否动了无关条目

> **夸大是让一个本来不错的插件被打回的主要原因。**

本次描述每条都对得上代码：

| 描述里的说法 | 代码依据 |
|---|---|
| 状态条汇总待确认/未读/运行中 | `defaultStatusBar()` 有 `awaiting`/`unread`/`running` |
| 侧栏预览 + 其余交给系统程序 | `shouldPreviewInSidebar` 白名单 56 项、排除 23 项 |
| 新建终端菜单补上 Shell | `bashDisplayName` 支持 Git Bash / MSYS2 / Cygwin，另有 PowerShell 7 / Nushell / WSL |
| 右侧栏可停靠到底部 | `POSITION_ATTRIBUTE` 支持 `right` / `bottom` |

---

## 九、后续更新

见 [release.md](release.md)。要点：

- **只改代码** → 发 npm 即可，市场自动跟随（最多延迟一天）
- **改描述** → 需再提 PR
- **换截图/图标** → 只推自己仓库，不用提 PR
