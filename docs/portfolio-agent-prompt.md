# 作品集文案替换提示词

将下面的提示词发给能访问此仓库的 Agent。如果对方无法直接读取仓库文档，请一并提供 `portfolio-copy.md` 和目标项目。

```text
请在 vue3-blog 项目中更新 Studio 场景里的平板个人资料页。请直接完成修改和验证。

先阅读 docs/portfolio-copy.md、src/studio/tabletContent.js 和 src/studio/TabletProfile.vue。以文档中的展示文案为准，保留工作区已有修改。默认使用英文版，中文作为对照稿。如果项目已有中英文切换，请分别接入对应语言。不要为本次换文案新增语言切换功能。

1. 在 tabletContent.js 的 pages 中按 id 匹配 about、skills、experience。保留 id 和导航顺序，使用文档中的页名、标题和正文。每个自然段对应一个 paragraphs 数组项。不要把章节编号、语言标记、表格字段名或编辑备注渲染出来。
2. 用文档中的五组技能更新 skills。分类对应 name，三项标签对应 tools，点选后的说明对应 detail。保留点选和取消选中的行为，确认每组显示自己的说明。
3. 在 experience 首位新增金智维人工智能股份有限公司（2022–2026），原位更新四格互联（2020–2022），避免重复。公司、时间段、职位、卡片摘要、展开详情分别对应 title、year、role、summary、detail。两种语言均保留中文公司名。保留 Huawei 2012 Labs 和 In-car navigation 的原有内容，最终按时间倒序排列。
4. 沿用文档原文，保留 MobyTang 的拼写、任职时间、职位和项目进度。不要补充业绩数字、英文公司译名或项目归属。屏幕元素探测器仍在开发中。
5. 优先只改数据文件。检查长公司名与加号的间距、五组技能标签、四张卡片展开后的可读性。如出现遮挡或裁切，可在 TabletProfile.vue 内小范围调整换行、间距或滚动。保留现有视觉风格、动画、键盘操作、GitHub 链接和返回入口。不要修改独立的 src/pages/About.vue 或无关的 3D 场景。
6. 运行 npm.cmd run build，在桌面和窄屏下验证三个页签、五组技能点选与取消、四张卡片展开与收起。完成后列出改动文件、验证结果和未能验证的项目。
```
