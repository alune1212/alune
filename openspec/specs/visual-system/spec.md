# visual-system Specification

## Purpose

为 alune 的公开页面定义一致的暖色编辑式视觉体验，使访客在浅色、深色、桌面与移动环境中都能辨识品牌、阅读中文内容并操作导航，同时保留现有主题偏好和渐进增强行为。

## Requirements

### Requirement: Coherent warm editorial appearance

所有公开 HTML 页面 SHALL 采用一致的暖色编辑式视觉语言：浅色模式以奶油底色、暖墨文字和陶土强调色为主；深色模式以暖炭色表面和浅暖色文字为主。内容面板、状态页、页脚与导航 SHALL 使用相同的视觉角色和层级。

#### Scenario: Browse across page families

- **WHEN** 访客依次浏览首页、列表、详情、关于、近况、主题或 404 页面
- **THEN** 各页面的标题、链接、控件、背景和内容面板保持同一主题的视觉语言
- **AND** 作品面板和文章列表具有不同但协调的内容层级

#### Scenario: Retain alune identity across entry points

- **WHEN** 访客查看页面品牌字标、浏览器图标或默认分享图
- **THEN** 品牌仍为 alune，原有图形和文字含义保留，配色与新视觉系统协调
- **AND** 不出现 Claude 或 Anthropic 的品牌标记、产品名替换或仿冒身份

### Requirement: Readable Chinese editorial typography

页面与区块标题 SHALL 使用适合中文的衬线字体角色，正文和操作控件 SHALL 使用易读的无衬线字体角色。中文长标题、混排正文、日期和主题标签 MUST 可完整阅读；正文阅读列宽和行距 SHALL 与展示标题分开控制。

#### Scenario: Long Chinese title on a narrow screen

- **WHEN** 内容标题在 320 CSS px 宽度下换行
- **THEN** 完整标题保持可见，不因固定高度、过紧字距或截断而丢失信息
- **AND** 标题、摘要和元数据不互相覆盖

#### Scenario: Preferred font unavailable

- **WHEN** 用户设备未安装首选标题或正文字体
- **THEN** 页面使用本地字体回退正常排版，正文和导航保持可读
- **AND** 页面不依赖新增的远程字体请求才能展示内容

### Requirement: Theme preference continuity

系统 SHALL 保留浅色与深色手动切换、已保存偏好优先、无保存偏好时跟随系统、刷新与页面间保持选择的行为。主题控件的可访问名称和按下状态 SHALL 与当前主题及下一步操作一致。

#### Scenario: Follow system preference without a saved choice

- **WHEN** 访客没有保存偏好并以系统深色模式打开页面
- **THEN** 页面初始化为深色暖炭主题
- **AND** 后续系统主题变化仍被跟随，直到访客手动选择主题

#### Scenario: Persist an explicit choice

- **WHEN** 访客通过鼠标或键盘切换主题，然后刷新或进入其他页面
- **THEN** 页面保留用户选择
- **AND** 切换控件名称和按下状态与实际主题一致

#### Scenario: Storage is unavailable

- **WHEN** 浏览器拒绝本地存储访问
- **THEN** 页面仍能显示主题、阅读内容并执行当前页面的主题切换
- **AND** 存储异常不阻断其他导航和内容

### Requirement: Accessible color and controls

所有主题及局部深色区块中的普通文字 SHALL 达到至少 4.5:1 的对比度，大号文字至少 3:1。必要的控件边界及焦点指示 SHALL 与相邻背景具有至少 3:1 的对比度。非正文内联链接的独立操作目标 SHALL 至少为 44 × 44 CSS px；焦点必须可见，状态不能仅由颜色表达。

#### Scenario: Primary action on the light canvas

- **WHEN** 访客查看首页主操作、标签或次要说明文字
- **THEN** 最终前景与实际背景组合满足对应文字的对比度要求
- **AND** 不直接将低对比度的参考色组合用于小字号文字

#### Scenario: Keyboard focus in dark and light regions

- **WHEN** 访客使用 Tab 浏览导航、主题开关、内容链接、分页和页脚
- **THEN** 焦点轮廓在浅色、深色及局部强调区块上均清楚可见
- **AND** 当前页面和展开状态具有可访问语义

### Requirement: Responsive and progressively enhanced presentation

从 320 CSS px 起，页面 SHALL 在单栏和宽屏布局间自然适配，不产生整页横向溢出。宽代码或表格 SHALL 在自身容器内滚动。禁用 JavaScript 时核心内容和导航仍 SHALL 可用；减少动态效果偏好 SHALL 禁用非必要动画和平滑滚动。

#### Scenario: Reflow around the mobile breakpoint

- **WHEN** 页面宽度为 320、375、414、768 或 1440 CSS px
- **THEN** 内容、导航、分页与页脚没有重叠或被裁切的可操作元素
- **AND** 宽代码与表格不会撑宽页面，横向滚动只发生在需要的内容容器内

#### Scenario: No JavaScript or reduced motion

- **WHEN** 访客禁用 JavaScript，或启用减少动态效果
- **THEN** 页面正文、链接、跳转主内容入口和移动菜单仍可使用
- **AND** 减少动态效果时不播放非必要动画或平滑滚动
