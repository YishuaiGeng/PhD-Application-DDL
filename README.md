# 数智申博 · ShenBo DDL

面向中国大陆博士申请者的**招生时间与报考信息查询工具**，汇总高校和科研院所的博士招生通知、各学院各批次时间线、材料清单与在招博导。

> 项目代号 `shenbo-ddl`：申博（申请博士）+ DDL（deadline，截止时间）。
> 视觉规范见 [`stitch_ddl/design_system.md`](stitch_ddl/design_system.md)，原始设计稿保留在 `stitch_ddl/` 目录。

## 快速开始

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # 输出静态站点到 dist/
pnpm preview
```

固定"当前时间"演示（倒计时按该时刻计算）：

```bash
SHENBO_NOW=2026-12-04T14:00:00+08:00 pnpm build
```

## 部署（GitHub Pages）

线上地址：<https://yishuaigeng.github.io/PhD-Application-DDL/>

- 推送到 `main` 即触发 [`deploy.yml`](.github/workflows/deploy.yml) 构建并发布到 GitHub Pages；
- 每天北京时间 00:05 定时重建一次，保证"距截止 N 天"倒计时按当天计算；
- 站点部署在 `/PhD-Application-DDL/` 子路径下，`astro.config.mjs` 中配置了 `base`，所有根相对链接经 `src/lib/url.ts` 的 `withBase()` 统一补前缀——新增页面或数据时请沿用该约定。

## 开通博导投稿与审核

前端继续由 GitHub Pages 托管，Supabase 保存投稿并检查审核权限。导师可免注册投稿。管理员核验招生来源后，可通过并发布或拒绝。公开接口只返回通过审核且仍在报名期内的记录，按北京时间判断截止日期。

1. 在 Supabase 项目的 SQL Editor 中执行 `supabase/migrations/20261210000000_supervisor_moderation.sql`。
2. 在 Supabase Authentication 中创建启用邮箱密码登录的管理员账号。复制该用户的 UUID，在 SQL Editor 中执行以下语句授予审核权限。

   ```sql
   insert into supervisor_moderation.reviewers (user_id) values ('替换为管理员用户 UUID');
   ```

3. 在 GitHub 仓库的 `Settings → Secrets and variables → Actions → Variables` 中填入 `PUBLIC_SUPABASE_URL`（Project URL）和 `PUBLIC_SUPABASE_PUBLISHABLE_KEY`（以 `sb_publishable_` 开头的可公开密钥）。本地开发时将同名变量填入 `.env`。
4. 重新部署 GitHub Pages。在「博导招生」中可进入「发布招生信息」和「管理员审核」。配置缺失时，投稿与审核页面显示服务尚未开通，招生列表保留标注为示例的演示内容。

## 技术选型

| 层 | 选择 | 理由 |
| --- | --- | --- |
| 框架 | **Astro 5（SSG 静态生成）** | 资源聚合站以“读”为主，静态 HTML 首屏快、SEO 友好、可直接部署到任意 CDN / 对象存储 |
| 样式 | Tailwind CSS 3 | 设计稿本身由 Tailwind 写成，design tokens 原样迁入 `tailwind.config.cjs` |
| 交互 | 原生 TypeScript 小脚本 | 只有筛选、标签切换、轮播、关注、弹窗，无需引入前端框架；全站 JS 约 8 KB |
| 数据 | `src/data/*.ts` 类型化数据 | 第一阶段手工维护即可上线；接口与类型已抽好，后续可替换为 CMS / 数据库 |

## 目录结构

```
src/
├── data/                 # 数据层（唯一需要日常维护的地方）
│   ├── site.ts           # 站点名、导航、默认关注
│   ├── universities.ts   # 院校（首页卡片 + 学校详情）
│   ├── chsi-disciplines.json # 研招网博士专业目录的学科筛选索引
│   ├── school-rankings.ts # 榜单名称、官方来源和默认榜单
│   ├── school-ranking-2026.json # 站内院校的榜单名次，保持官方榜单顺序
│   ├── colleges.ts       # 学院（卡片 + 时间线/材料/通知/变更记录）
│   ├── directory.ts      # 截止总表
│   └── supervisors.ts    # 博导轮播 + 博导名录
├── lib/
│   ├── types.ts          # 全部数据模型
│   ├── time.ts           # 北京时间倒计时 / 截止状态推导（核心业务逻辑）
│   └── ui.ts             # 语义色调 → 样式类映射、共享样式常量
├── components/           # 可复用 UI（Pill、卡片、时间线、标签页、搜索框…）
├── layouts/BaseLayout.astro
├── scripts/
│   ├── app.ts            # 全站：关注（localStorage）、北京时间时钟、整卡点击
│   └── dom.ts            # 标签页绑定、表单监听等小工具
├── pages/                # 路由
│   ├── index.astro                        # /                  院校总览
│   ├── deadlines.astro                    # /deadlines         截止总表
│   ├── supervisors.astro                  # /supervisors       博导招生
│   └── universities/[uni]/
│       ├── index.astro                    # /universities/:uni           学校详情
│       └── [college].astro                # /universities/:uni/:college  学院详情
└── styles/global.css
```

## 关键设计决策

1. **截止状态由数据推导，不手写。** 数据里只存截止时刻（ISO + `+08:00`）。“距材料截止 6 天”“已过截止 · 逾期 9 天”这类文案，以及红/橙/蓝/绿的状态色，都在构建时由 `lib/time.ts` 按北京时间日历天计算：≤3 天红色、≤7 天橙色、≤14 天蓝色，更远为绿色，已截止灰色，未公布日期显示描边灰。截止总表的分组、统计和排序也由此得出。
2. **静态站要每天重新构建。** 倒计时在构建时算好，所以需要每天定时构建一次（例如在北京时间 00:05 触发 CI），数字才保持准确。页头时钟和页脚“数据构建于…”会显示当前时间和数据时间。
3. **关注功能不需要后端。** 关注 ID 规则是学校 `u:<slug>`、学院 `c:<uni>/<slug>`，保存在 localStorage，首页的“仅看关注”和导航计数都读它。以后接入账号系统时，只需替换 `scripts/app.ts` 里的 `load/save` 两个函数。
4. **详情数据可以逐步补齐。** 学院的 `detail` 字段是可选的。没有详情的学院会生成降级页面，展示关键节点和材料摘要；没有学院数据的学校会显示“信息整理中”。页面不会出现 404，补齐数据后重新构建即可。

## 新增一所院校

1. 在 `universities.ts` 中加一条记录（`inOverview: true` 时出现在首页）；
2. 如果需要学院页，在 `colleges.ts` 中加学院，`uniSlug` 指向该校；
3. 如果需要出现在截止总表，在 `directory.ts` 中加一行；
4. 运行 `pnpm build`，路由会自动生成。

## 后续演进路线

- **数据层**：把 `src/data` 换成 Headless CMS（如 Strapi / Directus）或 Supabase，`getStaticPaths` 改为在构建时拉取数据，类型定义保持不变。
- **采集**：增加爬虫和人工审核流程，监测研招网及各学院通知页，比对差异后自动写入“变更记录”。
- **提醒**：关注后支持邮件或微信订阅提醒，例如截止前 7 天、3 天、1 天各提醒一次，以及导出日历（ICS）。
- **搜索**：院校数量上百后，接入 Pagefind 做全站静态搜索。
