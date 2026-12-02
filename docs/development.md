# 开发与维护

## 技术边界

alune 是单包 Astro 静态站点。Astro 在构建期读取配置和仓库内容，输出可由任意静态文件服务器托管的 HTML、CSS 与必要 JavaScript。本机容器的应用内容仅为构建后的 `dist/`，由 Nginx 提供静态文件。

当前使用的构建能力包括 Astro Content Collections、MDX、sitemap 和 RSS 生成。它们都不改变当前边界：仓库没有后端 API、SSR、数据库、登录、CMS、队列、定时任务或部署 workflow。

## 单一事实来源

| 事实              | 来源                                                               |
| ----------------- | ------------------------------------------------------------------ |
| Node.js 版本      | `.node-version`                                                    |
| pnpm 版本         | `package.json` 的 `packageManager`                                 |
| 依赖与脚本        | `package.json`、`pnpm-lock.yaml`                                   |
| pnpm 安装策略     | `pnpm-workspace.yaml`                                              |
| 站点资料          | `src/config/site.config.json`                                      |
| 主导航            | `src/config/navigation.ts`                                         |
| 内容集合与 schema | `src/content.config.ts`、`src/lib/content.ts`                      |
| 页面与输出路由    | `src/pages/`、`astro.config.ts`                                    |
| CI 行为           | `.github/workflows/ci.yml`                                         |
| 本机容器预览      | `Dockerfile`、`compose.yaml`、`.dockerignore`、`docker/nginx.conf` |

`pnpm-workspace.yaml` 没有声明子包；它只承载 pnpm 的依赖构建许可、版本覆盖和发布年龄例外。项目仍然是单包，而不是 monorepo。

## 内容与页面数据流

```text
src/content/**/*.md(x)
        ↓
Astro glob loader + strict schema
        ↓
草稿过滤、排序、主题与关联校验
        ↓
layouts + components + pages
        ↓
dist/ 静态输出
```

`src/content/_templates/` 仅用于复制，不会被 loader 发布。作品（`studio`）、文章（`journal`）和固定页面的相对文件路径会生成 entry ID；例如 `journal/notes/hello.md` 的 ID 是 `notes/hello`，详情地址是 `/journal/notes/hello/`。生产构建排除 `draft: true` 的条目，开发环境保留草稿预览。

页面文件是路由事实来源。作品（`studio`）、文章（`journal`）的详情文件分别是 `src/pages/studio/[...id].astro` 和 `src/pages/journal/[...id].astro`；catch-all 参数对应 entry ID，因此支持嵌套路径。完整公开入口见 [README](../README.md)。新增或删除页面时同时更新导航配置、README 和对应测试。

## 本地开发与质量门

安装和开发入口：

```bash
pnpm install
pnpm dev
```

| 命令                 | 作用                                              |
| -------------------- | ------------------------------------------------- |
| `pnpm docs:check`    | 检查文档链接、索引、脚本引用和关键工程事实        |
| `pnpm lint`          | ESLint 与 Astro 静态检查                          |
| `pnpm format:check`  | 检查 Prettier 格式，不写入文件                    |
| `pnpm typecheck`     | Astro 与 TypeScript 类型检查                      |
| `pnpm test`          | 运行 `tests/unit/` 下的 Vitest 单元测试           |
| `pnpm build`         | 生成 `dist/` 静态站点                             |
| `pnpm e2e`           | 构建当前站点并运行基础与隔离内容 Playwright E2E   |
| `pnpm e2e:preview`   | 预览已有 `dist` 并运行当前站点基础 E2E            |
| `pnpm e2e:content`   | 在系统临时目录构建完整内容 fixture 并运行 E2E     |
| `pnpm e2e:ci`        | 顺序运行 preview-only 与隔离内容两套 E2E          |
| `pnpm check`         | 依次运行文档、lint、格式、类型、单元测试和构建    |
| `pnpm check:release` | 先检查正式发布资料和最低内容，再运行 `pnpm check` |

首次执行 E2E 前运行 `pnpm exec playwright install chromium`。CI 使用锁文件安装依赖，运行一次 `pnpm check` 并复用其 `dist`，再安装 Chromium、执行 `pnpm e2e:ci`；隔离内容套件单独构建临时站点。正式仓库仍不把 `check:release` 作为普通 CI 门禁，CI 只验证，不部署。

## 本机容器预览

Docker Compose 使用 `desktop-linux` context，项目名为 `alune-local`，服务名为 `web`，本地镜像为 `alune:local`。服务只绑定 `127.0.0.1:18086`，不会对局域网或公网开放。容器只托管 Astro 生产构建生成的 `dist/`，没有 volume 或后端服务；开发模式显示的作品和文章结构示例不会进入镜像。源码变更后需要重新构建镜像。

构建并启动容器，等待健康检查通过：

```bash
docker --context desktop-linux compose up -d --build --wait
```

打开 `http://127.0.0.1:18086/`。查看服务状态和停止当前项目：

```bash
docker --context desktop-linux compose ps
docker --context desktop-linux compose down
```

构建阶段会验证 Node.js 与 `.node-version` 一致，从 `package.json` 的 `packageManager` 安装 pnpm，并使用 `pnpm install --frozen-lockfile` 安装依赖。Dockerfile 固定 Node 镜像的版本标签和 digest；升级 `.node-version` 时必须同步更新这两项，否则版本断言会拒绝构建。Nginx 对响应设置 `Cache-Control: no-cache`，让浏览器重新验证缓存；静态详情路由按输出目录的尾斜线规则解析，XML 使用 `application/xml`。未知路径返回 HTTP 404 并显示 `404.html`；直接访问 `/404.html` 返回 HTTP 200。Compose 配置在进程退出后自动重启服务，并以首页请求作为健康检查。

更新镜像前，如果已有 `alune:local`，先保存当前版本：

```bash
docker --context desktop-linux image tag alune:local alune:rollback
```

如果新镜像未通过健康检查，恢复标签并用原镜像重建容器：

```bash
docker --context desktop-linux image tag alune:rollback alune:local
docker --context desktop-linux compose up -d --no-build --wait
```

首次部署失败时，可运行 `docker --context desktop-linux compose down` 清理本项目创建的容器和网络；无需停止或清理其他容器。

## 内容与依赖维护

新增内容时从 `src/content/_templates/` 复制对应模板，并遵循 [内容指南](content-guide.md)。修改 schema 时同步模板、内容指南和单元测试；修改页面或交互时同步 Playwright 覆盖。

TypeScript 按[官方并存方案](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0)安装：`@typescript/native` 保留 TypeScript 7 编译器，`typescript` 指向 `@typescript/typescript6` 兼容包。`pnpm exec tsc` 使用 7.x；ESLint 和 `astro check` 导入 6.x API，因为当前工具尚不支持 TypeScript 7 的程序接口。版本与解析结果仍以 `package.json` 和锁文件为准。

依赖更新以根 `package.json` 和锁文件为准。Dependabot 每周检查 npm 与 GitHub Actions；合并依赖更新前至少运行：

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm e2e
```

不要为清除告警或假设性扩展引入没有消费者的运行时依赖。

## 发布门禁

`pnpm check:release` 额外要求：

1. `src/config/site.config.json` 的 `placeholder` 为 `false`。
2. 使用非保留域名的 HTTPS 生产地址。
3. 作者姓名和联系邮箱不再是占位值。
4. 作品（`studio`）与文章（`journal`）各至少有一条非草稿内容。
5. 站点名称、描述、首页 hero、首页近况及社交链接不含常见占位标记或现有脚手架文案；没有已发布关于页时，同样检查关于页回退文案。
6. 已发布作品、文章、固定页面的 frontmatter 值和正文通过占位标记检查；固定页面通过 schema 校验且每种 kind 最多有一条非草稿内容。草稿不计入发布内容，也不会阻止对应页面回退文案的检查。

自动检查识别 TODO、TBD、replace-me、待填写、待补充、占位和当前回退文案等明确标记；示例域名与英文 `placeholder` 只检查配置和 frontmatter 值。它不判断文案是否完整、事实是否真实或链接是否属于维护者，发布前仍需人工复核。frontmatter 注释不作为公开文案检查；正文中的 TODO 等标记（包括代码示例）仍会触发保护。

当前仓库尚未满足这些条件，因此该命令应因占位资料和内容未补齐而失败；普通工程验收使用 `pnpm check` 和 `pnpm e2e`。本机 Docker 预览不改变发布状态。确定域名、托管、缓存与回滚方案后，才能新增正式部署配置。

## 常见排查

- 安装失败：核对 `.node-version`、`packageManager` 和锁文件，不要先删除锁文件。
- schema 报错：对照 [内容指南](content-guide.md) 检查字段、日期、entry ID 和关联目标。
- 页面缺失：检查 `src/pages/`、内容 entry ID、草稿状态和生产构建输出。
- Playwright 缺少浏览器：运行 `pnpm exec playwright install chromium`；报告目录不应提交。
- 文档检查失败：根据输出修复断链、孤立文档、无效命令或与主导航不一致的描述。
