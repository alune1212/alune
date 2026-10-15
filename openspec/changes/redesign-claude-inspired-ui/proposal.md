# Proposal

## Why

alune 当前的冷白、蓝色强调与偏目录式排版，尚未体现新引入的 `DESIGN.md` 所描述的暖色编辑风格。用户已确认全站统一重设计、允许重排布局，以个人介绍开场，随后展示作品、文章与近况，并保留现有内容和路由。

## What Changes

- 建立适用于中文个人站的奶油底色、陶土强调色、衬线标题与暖墨正文，统一浅色和深色主题。
- 重新编排首页首屏与内容区块，作品采用柔和面板，文章采用阅读列表，近况形成收尾区块；所有展示仍来自现有内容与配置。
- 将同一视觉语言覆盖作品与文章列表、分页、详情、主题索引与详情、关于、近况、404 及空状态。
- 保留主导航、原生移动菜单、主题偏好持久化、键盘操作、无 JavaScript 阅读与 reduced-motion；补齐双主题和窄屏验收。
- 将参考稿中不适合中文、低对比度小字及 Claude 专属品牌元素的部分做本地适配，在 `docs/design-direction.md` 记录实际采用的原则。
- 不增加后端、登录、聊天界面、搜索、CMS、UI 框架或运行时依赖；不编造作品、数据或个人经历，不改变发布状态。

## Capabilities

### New Capabilities

- `visual-system`: 全站暖色视觉系统、中文排版、双主题表面与可访问控件的统一呈现约定。
- `editorial-layouts`: 首页、内容列表与详情、主题、叙事页和状态页的编辑式布局，以及重设计期间的内容和入口连续性。

### Modified Capabilities

无。当前 `openspec/specs/` 尚无既有能力规格；本次新增的是视觉行为的规范，不代表引入新的业务模块。

## Impact

- 主要涉及 `src/styles/global.css`、`src/layouts/`、`src/components/` 及现有 `src/pages/` 中的视觉模板。
- `BaseLayout.astro` 的浏览器主题色需与新画布颜色一致；保留 SEO、结构化数据与主题初始化行为。
- `public/favicon.svg` 与 `public/og-default.svg` 同步暖色配色，保留现有图形、文字与文件地址。
- 在现有 Playwright 套件中补充针对性的双主题、窄屏与键盘验收；复用隔离内容 fixture 验证当前正式站点为空时无法覆盖的模板。
- 更新 `docs/design-direction.md`，必要时刷新 README 的开发预览图及说明。根 `DESIGN.md` 保留为参考材料，运行时 tokens 仍以 `global.css` 为唯一来源。
- 用户在实施时另行批准 `.prettierignore` 排除三处生成技能目录及根 `DESIGN.md`，保留这些资料原文，应用代码与项目文档仍接受格式检查。
- `src/content/`、站点配置文案、entry ID、内容 schema、排序与草稿规则、RSS/sitemap/robots 和发布门禁保持原有语义。无 API、数据迁移或新增依赖。

本变更的规划产物为 [设计方案](design.md)、[视觉系统规格](specs/visual-system/spec.md)、[页面布局规格](specs/editorial-layouts/spec.md) 与 [实施任务](tasks.md)。
