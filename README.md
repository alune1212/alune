# ALUNE · 一线成山

在月下画一条线，看它经一百次临摹变成山。沿山脚读《两步》，从一段提问走入思考目录，在《风停以后》的水面结束。

## 本地开发

使用 `.node-version` 指定的 Node.js 和 npm，在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

点击「作品」或首页下方的细线抵达画桌。鼠标可直接按住画，手机先点「添上最后一笔」。键盘聚焦画布后按回车可用双峰试画。左下角调天色，右下角查看原笔、重演、清除记录或跳至水面。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 运行单元测试、类型检查、生产构建、资源检查与模拟交互测试 |
| `npm run preview` | 本地查看上一次构建的 `dist/` |
| `npm run e2e` | 对已构建的站点运行 Chromium 桌面与 WebKit 手机视口测试 |
| `npm run release` | 从头构建并完成上述两组验收 |
| `npm run pack:site` | 运行 `check` 后生成离线预览、部署包、源码包与校验值。浏览器验收需另跑 |
| `node scripts/package.mjs` | 直接封装当前构建。用于同一次验收后的交付 |

首次使用 Playwright 请执行 `npx playwright install chromium webkit`。打包需要系统提供 `zip` 和 `unzip`。发布、验收和回滚步骤见[发布清单](docs/release.md)。

## 自动发布

推送到 `main` 后，[ALUNE 工作流](https://github.com/alune1212/alune/actions/workflows/gallery.yml) 会安装锁定依赖、审计、运行测试并构建网站。全部通过且提交仍是 `main` 最新版本时，自动发布到 [GitHub Pages](https://alune1212.github.io/alune/)，随后逐个比对线上文件。无需在本机提交 `dist/` 或推送 `gh-pages`。

拉取请求和 `release/**` 分支只验收。失败排查、手动重发与回滚见[发布清单](docs/release.md)。

## 项目结构

- `src/App.tsx` 管理导航、语言、设置与题记。`src/Artwork.tsx` 提供画桌、进度和键盘操作。
- `src/art/` 将归一化笔迹转成山脊和一百条临摹线，绘制月亮、天空、远山、近山与 PNG。山形和光线独立计算。
- `src/studio.ts` 处理指针、取消、重演、显示原笔及保存画作。`src/layout.ts` 管理画层的位置和章节导航。
- `src/visit.ts` 校验本地笔迹和时刻。`src/clock.ts` 跟随设备时间，或按选定的时刻预演一天。
- `src/reading/articles/` 放置中英文对应的 Markdown。首行使用一级标题，空行分段，首段可用引用标记编写目录摘要，行末反斜线保留换行。支持的语法见 `src/reading/articles.ts`。更新《两步》时同步检查 `index.html` 中的无脚本正文。
- `src/panels/` 提供时钟、示例、调节、导出与清除确认等对话框。`src/assets/` 包含正式素材，无需本地原型和设计稿。

产品约定见[私人美术馆](docs/gallery.md)。站点使用 Vite、React、TypeScript、Canvas 2D 和 Motion。运行时无需账户、数据库、外部字体和联网接口。浏览器只在当前来源保存最近一次有效手绘的坐标和细节参数。
