# 提交到 DSH 插件市场

记录本仓库为 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 收录所做的准备，以及你还需要手动完成的步骤。

参考：<https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md>

## 一、已满足的入库硬性条件

| 条件 | 状态 | 位置 |
|---|---|---|
| `package.json` 声明 `dsh.bundle` | ✅ | `dsh.bundle.patch: ./cordis.patch.yml` |
| 仓库根有 `cordis.patch.yml` | ✅ | `- insert: - id: workbench-plus / name: dsh-workbench-plus` |
| 有真实可用代码 | ✅ | 3568 行 Client 半 + Host 半，148 条测试 |
| MIT 许可证 | ✅ | `LICENSE` |
| 描述属实、无营销词 | ✅ 已按实际能力撰写 | `marketplace-entry.yml` |

> **最常见的打回原因**是只声明了 `dsh.client`、没有 `dsh.bundle`——那样无法通过 `dsh plugin add` 安装。本仓库两者都有，这一项不会踩坑。

## 二、你需要手动完成的

### 1. 替换占位符

`package.json` 与 `marketplace-entry.yml` 里所有 `YOUR_GITHUB_USER` / `YOUR_NAME` 必须替换成你的真实 GitHub 用户名。

```powershell
cd D:\dshplugin\dsh-workbench-plus
# 先确认真实用户名，然后全局替换
(Get-Content package.json -Raw).Replace('YOUR_GITHUB_USER','你的用户名').Replace('YOUR_NAME','你的名字') | Set-Content package.json -Encoding UTF8 -NoNewline
(Get-Content marketplace-entry.yml -Raw).Replace('YOUR_GITHUB_USER','你的用户名') | Set-Content marketplace-entry.yml -Encoding UTF8 -NoNewline
```

### 2. 创建 GitHub 仓库并推送

```powershell
cd D:\dshplugin\dsh-workbench-plus
git remote add origin https://github.com/<你的用户名>/dsh-workbench-plus.git
git push -u origin master
```

### 3. 给仓库加 `dsh-plugin` topic

在 GitHub 仓库页面右侧 **About** → 齿轮 → Topics 填 `dsh-plugin`。**这是硬性要求**，CI 会读。

### 4. 仓库满 1 天后才能提交

CI 自动检查仓库创建时间。刚建好的仓库会被挡，等一天即可——不影响后续提交。

### 5. 可选但推荐

| 项目 | 做法 | 收益 |
|---|---|---|
| **截图** | 把截图放到 `assets/`，`screenshots.json` 已按此写好路径 | 市场详情页展示 |
| **图标** | `assets/icon-180.png`（方形位图，非 SVG），条目里加 `icon:` 字段 | 卡片图标，不写则用头像 |
| **发 npm** | 去掉 `private: true` 后 `npm publish` | 免构建授权，可显示下载量 |
| **Release 附 tgz** | 把 `dist/*.tgz` 传到 GitHub Release | 无法源码安装时的兜底 |

> **注意**：`private: true` 不影响市场收录，只阻止 `npm publish`。
>
> **图标必须是位图**（png/jpg/webp），SVG 会被拒绝。

## 三、提交 PR

只需要**一个文件**：`data/plugins/<owner>__<repo>.yml`

文件名由 `url` 推出。例如用户名是 `alice`，则为：

```
data/plugins/alice__dsh-workbench-plus.yml
```

内容就是本仓库 `marketplace-entry.yml` 的内容（等你替换完占位符）。

**不要**编辑 README——它们由 `data/plugins/*.yml` 自动生成。
**不要**在 YAML 里写注释——注释会被当作数据。

## 四、本地自查

提交前可以跑一遍 CI 同款校验：

```powershell
git clone https://github.com/awesome-dsh-plugin/awesome-dsh-plugin.git
cd awesome-dsh-plugin
npm ci
node scripts/generate-readme.mjs   # 会校验条目，出错非零退出并打印原因
```

## 五、一个需要你判断的上游规则

contributing.md 有一节「**Is it already covered**」：

> 两个插件做同一件事时，先来者保留位置——但这只是平局时的排序依据……规则不是先来后到，规则是**谁更好**。

已知同分类（`ui`）下存在功能重叠的插件，尤其是：

- `dsh-workspace-session-filter`（侧栏底部状态筛选 chip，2968 次下载）
- `dsh-session-radar`、`dsh-group-status`

**本插件的差异化**在于四块能力合一（状态条 + 本地链接 + Shell 识别 + 右侧栏停靠），而不是单独的筛选器。描述里已按这个事实写。若维护者认为重复，可能要求拆分或说明差异——这不是拒绝，是评审流程的一部分。

## 六、参考：条目字段速查

```yaml
url: https://github.com/owner/repo          # 必填，仓库地址
name: owner/repo                            # 必填，链接文字
category: ui                                # 必填，见下方取值
description:
  en: 'Single line ending with a period.'   # 必填，单行，以句号结尾
  zh: '一行中文，以句号结尾。'                # 可选，不写维护者会补
# icon: https://raw.githubusercontent.com/.../icon-180.png    # 可选，位图
# tarball: https://github.com/.../releases/download/...tgz    # 可选
```

可用 `category`：`agi` `ui` `usage` `theme` `model` `identity` `session` `memory` `tools` `wsl` `browser` `vision` `voice` `docs` `skill` `workflow` `git` `notify` `dev` `security` `remote` `market` `fun`

> 若你的插件也想被 `dsh-market` 的「主题」Tab 收录，应选 `theme` 而非 `ui`。本插件是 UI 增强，选 `ui` 是正确的。

## 七、描述含冒号时必须加引号

```yaml
# ✅ 加引号
en: 'Toolkit: OCR and diff.'
# ❌ 解析失败
en: Toolkit: OCR and diff.
```

本仓库的 `marketplace-entry.yml` 已加引号。
