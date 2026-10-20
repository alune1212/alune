# editorial-layouts Specification

## Purpose

为 alune 的首页、作品与文章、主题和个人叙事页面定义可持续的编辑式布局，使已有内容在不同页面和屏幕中获得清晰层级，并确保视觉重设计保留原有访问入口、信息真实性和阅读关系。

## Requirements

### Requirement: Personal introduction leads the homepage

首页 SHALL 按个人介绍、精选作品、最新文章、近况的顺序展示内容。首屏 SHALL 以现有个人定位和摘要为主，提供浏览作品与阅读文章的入口；现有作品数、文章数和更新时间 SHALL 保留为辅助信息，避免压过个人介绍。

#### Scenario: Read the homepage in order

- **WHEN** 访客使用视觉浏览、键盘或屏幕阅读器阅读首页
- **THEN** 四个主要区块按相同顺序呈现，个人介绍为唯一一级标题
- **AND** 浏览作品、阅读文章、查看全部内容、完整近况和了解作者的现有入口均可到达原目的地

#### Scenario: Factual metadata with no published entries

- **WHEN** 正式作品或文章数量为零
- **THEN** 数量与实际内容一致，首页保留对应区块和明确的准备中提示
- **AND** 不为填满布局而生成示例作品、成绩、截图或评价

### Requirement: Distinct work panels and journal rows

作品 SHALL 以柔和背景面板突出标题、摘要、类型和状态，文章 SHALL 以清晰阅读列表突出标题、摘要、日期和主题。已有封面、替代文字、元信息和详情入口 MUST 保留；分页页 SHALL 与列表首页采用同一布局，条目顺序和分页结果不变。

#### Scenario: Work entries without covers

- **WHEN** 作品没有封面或只有一个条目
- **THEN** 面板以真实文字内容完整呈现，布局不出现空图片框或虚构缩略图
- **AND** 状态同时通过可读文字表达

#### Scenario: Journal entry with a cover

- **WHEN** 文章具有封面、摘要、日期和主题
- **THEN** 列表保留这些信息和准确的图片替代文字，标题及详情入口保持可操作
- **AND** 窄屏下内容按阅读顺序堆叠而不丢失字段

#### Scenario: Paginated browsing

- **WHEN** 访客打开作品或文章的后续分页
- **THEN** 当前页、前后页入口和条目顺序与改造前一致
- **AND** 分页不会因新的网格列数改变每页条目数或生成地址

### Requirement: Readable detail pages and preserved relationships

作品和文章详情 SHALL 使用清晰的标题区、舒适的正文阅读列及次级元信息区。现有正文、日期、状态、主题、返回入口、相关作品与文章、角色和结果及外部链接 SHALL 完整保留；窄屏时辅助信息 SHALL 自然排在正文之后。

#### Scenario: Read a populated nested entry

- **WHEN** 访客访问带嵌套路径的作品或文章详情
- **THEN** 标题、正文与元信息仍对应原条目，所有关联入口指向原目标
- **AND** 列表符号、引用、正文链接、代码和表格保持可读

#### Scenario: Use an external action

- **WHEN** 访客使用原有作品外部入口
- **THEN** 链接地址、打开方式、新标签页提示与安全属性保持原有行为

### Requirement: Narrative and topic pages share the visual system

关于与近况 SHALL 采用标题、摘要、更新时间、正文和次级继续浏览入口组成的阅读布局。主题索引 SHALL 呈现真实主题及数量；主题详情 SHALL 分别组织作品和文章，并沿用对应条目视觉样式。

#### Scenario: Read authored or fallback narrative content

- **WHEN** 关于或近况有已发布正文，或需要使用现有回退内容
- **THEN** 页面保留原内容选择规则、文字及更新时间
- **AND** 移动端正文优先，继续浏览入口仍可操作

#### Scenario: Browse a populated topic

- **WHEN** 访客从主题索引或条目标签进入主题详情
- **THEN** 作品与文章分组、数量和关联结果保持真实且与既有数据一致
- **AND** 某一分组没有内容时显示明确空状态

### Requirement: Honest empty and missing-page states

空集合、空主题及 404 SHALL 使用同一暖色视觉语言，展示已有说明和恢复入口。开发预览数据 MUST 保持明确的开发标识且不进入正式输出；视觉改造 MUST NOT 将占位内容或未发布能力描述成正式成果。

#### Scenario: Visit the production empty site

- **WHEN** 正式构建没有已发布作品或文章
- **THEN** 首页、列表和主题索引显示对应空状态，空状态仍可被辅助技术理解
- **AND** 开发示例和草稿不会进入页面、主题或订阅输出

#### Scenario: Recover from a missing route

- **WHEN** 访客看到 404 页面
- **THEN** 页面保留未找到说明、返回首页入口和禁止索引状态
- **AND** 页眉、页脚和主题切换保持一致可用

### Requirement: Navigation and public URL continuity

视觉改造 MUST 保留现有公开路径、嵌套内容地址、分页、主题入口及作品、文章、关于三个主导航项目。品牌链接 SHALL 返回首页，当前导航项 SHALL 具有语义标识，移动菜单和跳转主内容入口 SHALL 支持键盘操作。搜索引擎元信息和订阅输出的原有语义 MUST 保留。

#### Scenario: Navigate from desktop or mobile

- **WHEN** 访客打开主导航、移动菜单或页脚导航
- **THEN** 原有链接文案和目的地均保留，当前栏目可识别
- **AND** 键盘可以展开移动菜单、访问各栏目并跳过重复导航

#### Scenario: Existing URL and metadata remain valid

- **WHEN** 改造前已存在的页面在改造后生成
- **THEN** 其路径、正文内容、canonical、robots、结构化数据及 RSS/sitemap 关联保持原有含义
- **AND** 视觉重排不会产生新 slug、移除内容地址或改变草稿过滤与发布状态
