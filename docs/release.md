# ALUNE 发布清单

## 构建和验收

使用与 `.node-version` 一致的 Node.js，在一份干净的检出目录或解压后的源码包中执行。

```sh
npm ci
npm audit --audit-level=high
npx playwright install chromium webkit
npm run release && node scripts/package.mjs
```

Linux 上准备浏览器及系统依赖可使用 `npx playwright install --with-deps chromium webkit`。本地默认从内存路由读取实际的 `dist/` 文件。GitHub Actions 会在运行器的回环地址启动静态预览，在 `/gallery/` 子目录完成两种浏览器验收。可用 `ALUNE_HTTP=1 npm run e2e` 复现，需空出 4173 端口。两种模式均检查页面报错、HTTP 错误及意外请求。验收通过后会将部署包解压，逐字节对比已测试的构建。自动部署会通过 HTTPS 复核公开站点的内容，缓存策略和真机体验仍需单独确认。

### 交付前逐项检查

| 阶段 | 放行条件 |
| --- | --- |
| P0 工程 | 干净安装、依赖审计、类型检查、单元测试和生产构建成功。只依赖源码包中的文件。 |
| P1 月下 | 首页无滚动条遮挡，能看到月亮、署名和入口。选择清晨、午后、深夜和跟随本地时间，有相应变化。 |
| P2 一线成山 | 手绘、六种示例均能成山。可以暂停、逐次查看、回放、看原笔与重画。触摸中断不丢失上次手绘。 |
| P3 阅读 | 能跳过绘画。可从《两步》读到《第一百零一次》，从目录进《地图之外》。水面之后没有附加内容。 |
| P4 重访 | 刷新恢复原笔，试画和预演不会覆盖记录。双语切换和关于页保留所在章节。拒绝存储后仍能绘图。核对下载的 1440 × 3120 和 3200 × 1800 无字 PNG。 |
| P5 发布 | 两个浏览器项目成功。复核首页、成画、清晨、阅读和水面截图。用实际手机检查滚动与落笔切换、横竖屏、安全区域、下载。再检查托管地址和回退版本。 |

`npm run check` 包含模拟 DOM 测试，不能替代浏览器渲染与真机操作。若开启减少动态效果，直接展示成画。可在普通模式验证动画，使用键盘 Tab、回车、方向键和 Esc 检查导航、进度条与对话框。

## 交付文件

本地打包文件在 `output/release/` 下。GitHub Actions 将同一轮验收的文件保存为 `alune-release`，另附静态文件清单 `dist.sha256`。可在交付文件所在目录执行 `shasum -a 256 -c SHA256SUMS` 核对三个交付包。

- `ALUNE.html` 内嵌样式、脚本和图像，供离线体验。不同浏览器对本地文件的持久存储行为可能不同。
- `ALUNE-dist.zip` 解压后内容直接作为静态站点根目录，包含入口、图标和带内容哈希的资源。
- `ALUNE-source.zip` 用于维护和复现，包含源代码、四张网页素材、依赖锁文件、测试和工作流。请勿将其放入公开站点目录。

## 自动部署

[线上站点](https://alune1212.github.io/alune/) 使用仓库 Pages 设置中的 **Deploy from a branch**，来源为 `gh-pages` 分支根目录 `/`。保持当前来源即可。常规发布只需将源码推送到 `main`。

| 触发方式 | 验收与打包 | 发布 |
| --- | --- | --- |
| 推送到 `main`，包括合并拉取请求 | 是 | 验收通过且仍为最新提交时发布 |
| 拉取请求、推送到 `release/**` | 是 | 否 |
| 手动运行 [ALUNE](https://github.com/alune1212/alune/actions/workflows/gallery.yml) | 是 | 仅选中 `main` 并勾选 `publish` 时发布 |

1. `verify` 以只读权限安装锁定依赖，执行 `npm audit --audit-level=high` 和 `npm run release`。验收包含单元测试、类型检查、生产构建、模拟交互以及 Chromium 和 WebKit 测试。解压后逐个比对通过验收的文件。截图与失败追踪可在 `browser-checks` 中查看。
2. `publish` 从本次运行下载 `alune-release`，校验后只解压 `ALUNE-dist.zip`。仅此任务有仓库内容和 Pages 写权限。部署按顺序执行，推送前再次核对 `main`。已过期的构建会跳过。发布分支保留上一版带哈希的资源供旧标签页使用，根目录的 `SHA256SUMS` 只列出本次构建的公开文件。
3. 工作流用仓库临时令牌推送 `gh-pages`，先用 `gh` 检查 Pages 是否已开始构建该提交。约 40 秒后仍无对应记录时，才主动请求一次构建。确认 Pages 报告的提交号与本次发布一致且构建成功后，逐个比对公网首页和静态文件。无需个人访问令牌。

## 发布检查和故障处理

在 [Actions](https://github.com/alune1212/alune/actions) 中查看 `ALUNE` 和 `pages build and deployment`。前者负责验收、发布和线上复核，后者负责 Pages 的实际部署。`verify` 失败时不会更新发布分支。`publish` 失败时先检查最后成功的步骤，若失败发生在推送后，发布分支或线上站点可能已经更新。修正原因后可在 `main` 手动运行并勾选 `publish` 重发最新版本。无需直接修改发布分支。

发布后以新会话访问首页和 `#work`、`#two-steps`、`#map`、`#wind`。核对 JS、CSS、WebP 和 SVG 均正常返回，避免将缺失资源错误地重写成 HTML。检查手绘、刷新、导出与清除。笔迹键为 `alune.yixian.stroke.v1`，更换协议、域名或端口后不会自动迁移。清除只影响该键。

## 回滚

如需回滚，在 `main` 上用 `git revert` 撤销引入问题的提交并推送。新提交会重新触发完整验收和部署。若工作流本身出错，先恢复工作流。回滚后检查首页、旧笔迹恢复、两种下载及文末水面，无需清除访客浏览器中的记录。
