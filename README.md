# 数智申博 · ShenBo DDL

面向中国大陆博士申请者的**招生时间与报考信息查询工具**，汇总高校和科研院所的博士招生通知、各学院各批次时间线、材料清单与在招博导。

> 项目代号 `shenbo-ddl`：申博（申请博士）+ DDL（deadline，截止时间）。
> 界面使用 [BoardUI](https://www.boardui.com/)（React + Tailwind CSS 4），编写约定见 [`AGENTS.md`](AGENTS.md)。`stitch_ddl/` 保留的是上一版设计稿。

## 快速开始

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # 输出静态站点到 dist/
pnpm preview
pnpm check      # 类型检查
pnpm test       # 截止时间、筛选、招生月历和全国进度的单元测试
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

1. 在 Supabase 项目的 SQL Editor 中依次执行 `supabase/migrations/20261210000000_supervisor_moderation.sql` 和 `supabase/migrations/20261231000000_supervisor_directory.sql`。已开通审核功能的项目只需执行第二份，启用每页 12 条的数据库分页查询。
2. 在 Supabase Authentication 中创建启用邮箱密码登录的管理员账号。复制该用户的 UUID，在 SQL Editor 中执行以下语句授予审核权限。

   ```sql
   insert into supervisor_moderation.reviewers (user_id) values ('替换为管理员用户 UUID');
   ```

3. 在 GitHub 仓库的 `Settings → Secrets and variables → Actions → Variables` 中填入 `PUBLIC_SUPABASE_URL`（Project URL）和 `PUBLIC_SUPABASE_PUBLISHABLE_KEY`（以 `sb_publishable_` 开头的可公开密钥）。本地开发时将同名变量填入 `.env`。
4. 重新部署 GitHub Pages。在「博导招生」中点击「发布招生信息」，投稿表单下方有「管理员审核」入口，也可以直接访问[审核页](https://yishuaigeng.github.io/PhD-Application-DDL/supervisors/review/)。配置缺失时，页面提供投稿说明和报名查询入口。虚构数据仅在点击「查看发布示例」后展示。

博导列表可用空格组合关键词，按方向、年度和距截止天数筛选，按发布时间、截止日期或名额排序。筛选、排序、视图和页码保存在网址中，收藏保存在当前浏览器。开启「只看收藏」时，查询仅提交已收藏的投稿编号和筛选条件。若数据库只运行了第一份迁移，页面会在检测到分页函数缺失后使用原有公开接口，在浏览器内分页。

## 页面

| 路径 | 内容 |
| --- | --- |
| `/` | 按倒计时查看招生批次。可按院校简称检索，回车直达结果，展开「筛选」可多选专业。点批次查看时间和通知原文，点日期定位当天安排。「只看在报」排除缺开始日期、暂定或仅有转载的批次 |
| `/?view=calendar` | 招生月历。按北京时间逐日查看报名、材料、考核和缴费节点。支持院校、专业和关注筛选 |
| `/?view=calendar&span=week` | 本周对照。按周一至周日比较各校事项，点单元格查看该校当天安排 |
| `/?view=national` | 全国进度。按院校库条目统计报名状态，点击地区、状态或月度热力图查看明细 |
| `/schools` | 院校库：全部院校，含尚未公布日期的，可按榜单排序和对比 |
| `/majors` | 博士专业库，按名称、代码、简称或研究方向检索，可筛选学科门类、学位类别和报名状态 |
| `/majors/:code` | 专业简介、研究方向、相关院校和各学院的报名时间，可单独查看当年招生目录已确认的院校 |
| `/universities/:uni` | 院校详情：未截止事项、校级安排、考核安排、各院系时间 |
| `/institutes` | 博士培养单位，可按名称、类型、报考渠道、领域和地区查找 |
| `/institutes/labs`、`/institutes/research`、`/institutes/academies` | 实验室、研究院所、高校与学院的分类入口 |
| `/institutes/units` | 院系检索，按所属院校、培养单位或专业代码查找院系，点击名称直达院系招生安排 |
| `/institutes/:slug` | 培养单位详情，列出选拔或申请流程、报考单位、学籍归属与资料来源 |
| `/supervisors` | 博导招生：列表、投稿、审核 |
| `/contact` | 预约辅导，可扫码添加申博助理微信或保存二维码。公共页面和批次详情也可直接打开二维码，关闭后继续查看原页面 |

`/deadlines` 已并入首页，旧地址会自动跳转。

首页、院校库、专业库和培养单位列表共用紧凑布局，一级标题仅供读屏使用。多选条件默认收在「筛选」中，按钮上的数字表示已选条件数，收起后仍然生效。「清空条件」保留搜索关键词和所选专业。

右侧圆形入口与辅导弹窗共用 `src/data/site.ts` 中的 `coachingCopy` 和 `coaching.served`。有可公开的累计服务人数时，用 `students` 填写学生数，`scope` 选择「申博辅导」或「数智升学全平台」。如为已达到的整数下限，设置 `lowerBound: true` 显示加号。默认文案为「一对一辅导 · 全程陪伴」。

### 院校排名

首页、专业查询和院校库共用一套榜单，默认使用软科中国总榜。链接中的 `board` 指定榜单，`ranked=1` 只显示该榜有记录的院校。首页和专业查询可再选排名范围，例如 `?board=qs&rank=100` 筛选 QS 世界前 100。区间按上界判断，软科总榜按主榜参考名次判断，`500+` 等无上界记录只在「不限」和「仅看有排名」中保留。首页仍按时间排列。

院校库按所选榜单排序。点击名次旁的图标可查看该校各榜名次，勾选 2 至 3 所院校可逐榜对比。

榜单为 2026-12-31 整理的静态快照，年份按各发布方标注。软科总榜与 ARWU 在 `src/data/school-ranking-2026.json`，其他榜单在 `src/data/rankings/`，分组和说明在 `src/data/school-rankings.ts`。更新时保留原始名次和并列、区间、参考标记，按站内 slug 匹配。相同名次按校名排序。无法对应到具体学校的记录留空，分校不继承总校排名。

各榜来源链接随数据保存。以下几项在核查时还参考了公开转录或转载资料。

- U.S. News 2026–27 使用[保研经验网转录表](https://baoyanjingyan.com/rankings/usnews)，与[内地高校名单](https://www.maigoo.com/news/751519.html)交叉核对。未明确区分两所中国地质大学、两所中国石油大学的记录暂不分配。
- 校友会 2026 采用[高考直通车刊载的原图](https://app.gaokaozhitongche.com/news/h/jOv3N3Lw)。校友会、ABC 的星号均为参考名次。武书连中国大学榜采用综合实力排序。
- THE 亚洲榜参考[新东方整理表](https://liuxue.xdf.cn/blog/blog_7928146.shtml)。自然指数按学术机构 2025 年论文贡献份额，仅整理 2026 全球前 200，并用[苏州大学图书馆资料](https://library.suda.edu.cn/c2/3c/c34384a705084/pagem.htm)及[转录表](https://superscout.co/rankings/nature-index-research-leaders/2026)交叉核对。

招生月历和本周对照共享招生季数据。按入学年前一年 6 月到入学当年 7 月展示，超出的月份按实际日期扩展。报名、材料和缴费只显示截止节点。跨日考核分列开始和结束，同日合为一项。专业月历只显示匹配院系的普通报名截止，保留目录、院系推测和校级参考标记。

全国进度中，每个院校库条目只计一次。依次判断有批次在报、后续有批次、已过或待核、暂无报名日期。有未截止但时间依据不足的批次时，优先标记待核。单列的培养单位计入倒计时、月历和招生季热力图，院校状态和地区统计只用院校库。数量反映本站收录范围。

`src/pages/calendar/[part].json.ts` 在构建时生成招生季索引和分月通知。进入月历或全国进度后才加载索引，查看当日安排时再请求对应月份的原文链接和备注。索引与通知内容必须同版本。

首页按北京时间计算。报名、缴费和材料显示截止时间，考核优先提醒开始，开始后再提醒已公布的结束时间。只公布日期时按天显示。回看近 14 天包含今天，按日历日计算。院校库在当前批次结束后自动显示下一批，适用院系以对应的通知原文为准。

专业库和首页共用院校匹配规则。标准学科按代码前缀区分同名学术学位和专业学位，自设方向按名称匹配。含 `x` 的编号仅供站内索引。院校详情可反查相关专业。

“相关院校”含往年学科记录。“目录已确认”要求当年院校公开目录列明专业和学院。“报名中”按相关学院或学校的普通批次逐校去重，不计联培专项和时间未定的批次。即使两项都符合，报考时仍需查阅当年通知确认导师名额与申请条件。

## 技术选型

| 层 | 选择 | 说明 |
| --- | --- | --- |
| 框架 | Astro 5（静态生成） | 首屏是完整 HTML，可直接部署到 GitHub Pages |
| 交互 | React 19 | 只有需要交互的区域加载 React（`client:load`） |
| 组件与样式 | BoardUI + Tailwind CSS 4 | 组件源码在 `src/components/base/`，用 `npx @collectui/bdui add <name>` 添加 |
| 数据 | `src/data/` 下的 JSON 与 TypeScript | 构建时合并筛选，浏览器只拿到近期截止项 |

## 目录结构

```
src/
├── data/
│   ├── admissions-2027.json   # 各校、各院系的招生时间窗口与官方来源
│   ├── college-majors-2027.json # 学院与专业的对应，取自院校自己公布的招生目录
│   ├── major-index.ts         # 专业搜索的数据（仅构建时运行）
│   ├── discipline-guides.json # 按站内学科编号维护简介和三个研究方向示例
│   ├── major-catalog.ts       # 将简介、专业与招生批次关联，生成专业库列表和详情
│   ├── degree-units.json      # 补录高校、科研院所及合作办学项目，附可追溯来源
│   ├── discipline-sources.json # 既有院校的学科补录依据
│   ├── training-units.ts      # 从院系记录生成实验室、研究院所和培养单位检索
│   ├── deadlines.ts           # 把逐院系窗口合并成截止项（仅构建时运行）
│   ├── institutes.json        # 联培机构的选拔时间、合作高校和报考须知
│   ├── institute-partners.ts  # 从院校数据提取合作高校的报名批次（仅构建时运行）
│   ├── school-tags.json       # 985、211、双一流等标签与院校类型，取自数智升学院校库
│   ├── school-records.ts      # 院校库列表数据
│   └── university-catalog.json
├── lib/
│   ├── deadline.ts            # 北京时间倒计时、筛选、排序（纯函数，有测试）
│   ├── major.ts               # 专业匹配、学位类型、批次选取（纯函数，有测试）
│   ├── institute.ts           # 合作高校批次的合并与选取（纯函数，有测试）
│   ├── calendar.ts            # 招生季日期、周对照和逐校报名状态
│   ├── calendar-links.ts      # 从倒计时或专业页定位到日历
│   └── major-calendar.ts      # 专业匹配范围内的普通报名日期
├── hooks/                     # 时钟、关注、地址栏筛选同步
├── components/
│   ├── app/                   # 本站的 React 组件
│   └── base/                  # BoardUI 组件源码
├── layouts/BaseLayout.astro
├── pages/
└── styles/app.css             # 样式入口
tests/                         # 单元测试
```

## 关键设计决策

1. **倒计时在浏览器里实时计算。** 首屏先用构建时刻渲染，加载后切换为访问者的当前时间，统一按北京时间计。每日定时构建用来更新近期截止项的范围。
2. **官方没写时刻就不显示时刻。** 只有日期的截止按当天结束计算，并标注“未写明时刻”。数据中的次日 `00:00` 显示为前一天 `24:00`。
3. **同一批次只占一行。** 名称和时间相同的院系窗口合并显示，院系名单在详情中查看。
4. **招生方式和考生类型从官方名称识别。** 按招生方式筛选时，名称未注明方式的批次也会列出，避免漏掉。默认只显示国内考生的批次。
5. **关注保存在浏览器本地。** 键名为 `shenbo:follows`，无需登录，不跨设备同步。

## 更新数据

1. 新增院校：在 `university-catalog.json` 中加一条记录，校徽放入 `public/college-logos/`；
2. 更新招生时间：在 `admissions-2027.json` 对应院校的 `windows` 或 `departments` 中填写，每条都要有官方来源链接；
3. 在 `institutes.json` 中新增培养单位时，确保 `slug` 不与院校重复。标志放入 `public/institute-logos/`，填写 `logoUrl` 和 `logoSource`。缺少可靠来源时留空。合作名单不完整时 `complete` 填 `false`。联培专项写在合作高校的 `admissions-2027.json` 里，批次名称须含单位名，限定专业时用 `subjects` 填四位学科代码。高校目录按院系招生的实验室使用 `enrollmentMode: "department"`。只有历史培养依据时使用 `evidence: "reference"`，当年合作高校和报名窗口均为空。
4. 完成一轮核验后，更新 `docs/admissions-2027-audit.json` 的 `checkedOn`，页面上的“数据核验至”读取该日期；
5. 运行 `pnpm test && pnpm build`。

查找新通知：`python scripts/find_updates.py --since 2026-12-09 --year 2027 --out updates.jsonl`。它从已收录的官方网站出发，列出该日期之后发布的通知，由人阅读原文后再录入。脚本限速运行，中断后用同一个 `--out` 继续。

国防科技大学和空军军医大学不在数智升学院校库中，院校资料、标签和学科由人工按两校官网的 2027 年招生简章与专业目录录入，只收录面向地方考生的全日制专业。

博士培养单位可能由合作院校授予学位。院校库包含单列校区和部分科研院所，两个栏目存在交叉，院系检索也会列出校内单位。各页记录数不能相加作为全国博士学位授予单位数。学位授权名单仅用于关联学科，仍须通过核查的记录标记为 `conditional`，不据此推断报名日期或招生专业。合作办学项目请核对实际授位方。

报名日期优先采用招生单位公开的原文。考试资讯类网站的转载会在页面上标出，应尽快换成官方来源。

## 后续演进路线

- **数据层**：把 `src/data` 换成 Headless CMS（如 Strapi / Directus）或 Supabase，`getStaticPaths` 改为在构建时拉取数据，类型定义保持不变。
- **采集**：增加爬虫和人工审核流程，监测研招网及各学院通知页，比对差异后自动写入“变更记录”。
