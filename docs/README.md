# 文档索引

| 文档 | 内容 |
|---|---|
| [publishing-playbook.md](publishing-playbook.md) | **插件发布手册（通用）**：从零把任意 DSH 插件发布到 GitHub → npm → 插件市场。含安装契约的三处 id 一致性、必备文件、npm 2FA 与 staged publishing 两个政策坑、市场 PR 的正确提交方式、两个索引的区别、Client 半开发的三个硬性约束、发布前检查清单，以及这次真实踩过的九个坑。**开发新插件时先读这份。** |
| [release.md](release.md) | **本插件的发布与更新流程**：改代码→测试→升版本→发 npm 的完整步骤、截图与图标怎么换、市场条目何时需要重提 PR、两个有时效的风险（npm token 2027/01 失效、DSH 升 0.3）。 |
| [marketplace-screenshots.md](marketplace-screenshots.md) | **市场截图的隔离演示复刻手册**：用临时 DSH_HOME/profile、中性 `C:\dsh-demo` 工作区、无头 Chrome + CDP 重拍 8 张真实 DSH 0.4.0-rc.1 市场截图；含逐图状态/裁剪坐标、示例预览与日期覆盖、图 3 真实对话、隐私检查、凭据临时复制与恢复、清理步骤及本次踩过的坑。 |
| [marketplace-submission.md](marketplace-submission.md) | **市场提交记录**：已收录（PR #21560，2026-12-07 合并）、入库条件、实际提交步骤、七个踩过的坑、`plugins.json` 与 `index.json` 的区别、为什么是一个包而不是四个。 |
| [compat-dsh-0.2.2-rc.1.md](compat-dsh-0.2.2-rc.1.md) | 第一方接口兼容性审计：8 项契约、DOM 属性、service、locale 与最小修复建议。基线为 0.2.2-rc.1，2026-11-18 已在 0.2.2-rc.3 上复核通过。 |
| [upstream-terminal-first-paint.md](upstream-terminal-first-paint.md) | 「新建终端」首屏延迟的上游 issue 草案：实测数据、假设 H1–H5、埋点建议与修复方案。 |
| [portable-setup.md](portable-setup.md) | 便携包说明：打包内容、在另一台电脑安装/继续开发的步骤、开发循环与迁移注意事项。 |

## 仓库根目录的文档

| 文档 | 内容 |
|---|---|
| [README.zh.md](../README.zh.md) / [README.md](../README.md) | 面向用户的说明：四项能力、安装方式、已知限制 |
| [CHANGELOG.md](../CHANGELOG.md) | 版本变更历史（0.1.0 → 当前） |
| [AGENTS.md](../AGENTS.md) | 开发约定：能力边界、实现要点、关键约束、测试要求 |
| [marketplace-entry.yml](../marketplace-entry.yml) | 提交给市场的条目内容（`data/plugins/` 里那份的本地副本） |
| [screenshots.json](../screenshots.json) | 市场详情页的 8 张截图路径 |
| [icon.svg](../icon.svg) / [assets/icon-180.png](../assets/icon-180.png) | 前者给 DSH 插件页，后者给市场卡片（市场只收位图） |

> 工作目录说明与协作约定见仓库根目录 [AGENTS.md](../AGENTS.md)。
