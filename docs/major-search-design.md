# 按专业查报名时间：详细设计

- 日期：2026-12-30
- 配套文档：[需求设计](major-search-requirements.md)
- 前提：沿用当前 Astro + React + BoardUI 的静态站点，不引入后端。

> **实施调整（2026-12-30）**：学信网[版权声明](https://www.chsi.com.cn/about/copyright.shtml)要求，未经同意不得将其内容用于其他用途。因此**没有采集研招网的“学院 × 专业”目录**，第 2.1 节和第 5.1 节的方案暂停，取得许可后才能恢复。
>
> 第一阶段改用院校自己公布的 2027 年招生目录，由 `scripts/parse_catalogs.py` 解析，存入 `college-majors-2027.json`。版式无法确定学院归属的目录整份放弃。没有目录的学校，学院按名称推测并在页面注明；推测不出时只显示学校的报名时间。
>
> 已在使用的 `chsi-departments.json` 和 `chsi-disciplines.json` 同样来自研招网，是否继续使用需要项目负责人决定。

> **联培机构（2026-12-30）**：机构页已上线，收录 24 家机构。与下文的差别：
>
> - 类型增加 `research`（研究院所）和 `university`（新型大学）。`Institute` 的完整字段以 `src/data/institutes.ts` 为准。
> - 新型学院的选拔批次进入首页截止列表。实验室等没有自己的批次，专项写在合作高校名下，由 `match` 关键词从批次名称和招生单位中识别。
> - 批次增加 `subjects`，写明专项只招哪些学科。搜索专业时，专项和机构提示都按它判断。
> - 学院只有专项、没有普通批次时，搜索结果同时显示学校的普通批次。
> - 新型学院的合作高校每所只列一个普通批次；其他机构列出全部未截止的专项。选取规则见 `src/lib/institute.ts`。

## 1. 总体方案

```
研招网目录 ──采集──▶ majors-2026.json ─────┐
学校官网通知 ─人工核验▶ admissions-2027.json ─┤
往年通知 ──人工核验──▶ admissions-2026.json ─┼─▶ 构建时合并 ─▶ 按门类拆分的 JSON ─▶ 浏览器搜索
机构官网 ──人工核验──▶ institutes.json ──────┤
学院改名对照 ────────▶ college-aliases.json ─┘
```

- **合并在构建时完成。** 现有招生原始数据有 12 MB，不能发给浏览器。
- **搜索在浏览器完成。** 只在选中专业后加载对应门类的数据文件。
- **报名状态在浏览器计算。** 复用 `src/lib/deadline.ts`，时间随访问时刻更新。

## 2. 数据来源验证

### 2.1 研招网目录提供“学院 × 专业”

现有脚本 `scripts/collect_chsi.py` 只取了学院名称。同一页面还使用以下接口，已实际请求验证：

| 接口 | 返回 | 用途 |
| --- | --- | --- |
| `/bsmlcx/cx/listYxsAndZyCollected` | 院系代码、院系名、专业代码、专业名、招生人数 | 阶段 1 主数据 |
| `/bsmlcx/cx/listCxZymlCollected` | 研究方向、导师、考试科目 | 阶段 4 的研究方向搜索 |

参数为 `dwdm`（单位代码）和 `start`（起始行），每页 20 行，用返回的 `nextPageAvailable`、`startOfNextPage` 翻页。

规模（随机抽样 24 所推算）：平均每校 36 条，全部 397 所约 1.4–1.5 万条，约 950 次请求。

注意：

- `zsrs` 类人数字段常为 0，表示未公布，不能显示成“招 0 人”。
- 该站没有 `robots.txt`（返回 404），使用条款尚未核对，正式采集前要看一遍。采集沿用现有的限速、重试和本地缓存，每年目录更新时才全量跑一次。
- 招生单位列表的翻页接口 `/bsmlcx/cx/listZsdw` 直接请求会返回 500，因此约 108 个缺失单位的完整名单尚未拿到。补采时改为按省份或名称分批查询。

### 2.2 学院能否对上时间

对两边都有院系记录的 319 所学校做了匹配：

| 匹配情况 | 院系数 | 占比 |
| --- | --- | --- |
| 代码和名称都一致 | 2663 | 71% |
| 仅名称一致 | 718 | 19% |
| 对不上 | 395 | 10% |

“名称一致”忽略括号内的文字和空格。完整跑过四所学校：

| 学校 | 目录院系 | 对上时间记录 |
| --- | --- | --- |
| 中国人民大学 | 37 | 37 |
| 北京交通大学 | 16 | 16 |
| 西安电子科技大学 | 15 | 14（1 个学院改名） |
| 大连海事大学 | 19 | 1（其余只有校级时间） |

## 3. 数据模型

### 3.1 新增数据文件

**`src/data/majors-2026.json`**：由脚本生成，不手工修改。

```jsonc
{
  "catalogYear": 2026,
  "collectedOn": "2026-12-31",
  "schools": {
    "cn-57": {
      "url": "https://yz.chsi.com.cn/bsmlcx/cx/zymlIndex?dwdm=…",
      "colleges": [
        { "code": "003", "name": "计算机科学与技术学院",
          "majors": [["081200", "计算机科学与技术"], ["083500", "软件工程"], ["085400", "电子信息"]] }
      ]
    }
  }
}
```

**`src/data/admissions-2026.json`**：2026 级往年时间，结构与 `admissions-2027.json` 相同，因此读取和校验代码可以共用。

**`src/data/college-aliases.json`**：人工确认的学院对照。

```jsonc
{ "cn-57": { "015": { "to": "028", "reason": "网络与信息安全学院现为网络安全与密码学部", "source": "https://…" } } }
```

**`src/data/institutes.json`**：联培机构。

```ts
interface Institute {
  slug: string;
  name: string;
  /** academy：新型学院，自行遴选；lab：实验室与科研机构，经合作高校招生 */
  type: 'academy' | 'lab';
  city: string;
  officialUrl: string;
  applyUrl?: string;
  /** 用于搜索专业时推荐：专业名称或四位学科代码 */
  subjects: string[];
  /** 学籍与学位归属，引用官方表述 */
  enrollment: { text: string; source: AdmissionSource };
  /** 合作高校。未公布完整名单时 complete 为 false */
  partners: { slugs: string[]; complete: boolean; source: AdmissionSource };
  /** 机构自己的遴选时间，结构与高校批次一致 */
  windows: AdmissionWindow[];
  /** 在高校批次名称中识别本机构的关键词，如“鹏城” */
  match: string[];
  checkedOn: string;
}
```

### 3.2 扩展现有批次结构

在 `AdmissionWindow` 上增加可选字段，旧数据不用改：

```ts
interface AdmissionWindow {
  // …现有字段
  /** 学位类型。名称能识别时不填，识别不了或识别错误时人工填写 */
  degree?: 'academic' | 'professional' | 'both';
  /** 联培、骨干计划等有特殊条件的专项 */
  special?: boolean;
}
```

### 3.3 发给浏览器的数据

```ts
interface MajorShard {
  catalogYear: number;
  schools: Record<string, {
    name: string; region: string; rank?: number;
    /** 批次只存一份，学院用下标引用，避免同校重复 */
    windows: ShardWindow[];
    colleges: CollegeEntry[];
  }>;
}

interface CollegeEntry {
  name: string;
  majors: [code: string, name: string][];
  /** 适用的 2027 级批次 */
  current: number[];
  /** 2026 级批次，只在没有可用的 2027 级时间时展示 */
  previous: number[];
}

interface ShardWindow {
  cycle: 2026 | 2027;
  label: string;
  start?: string;
  end?: string;
  note?: string;
  degree: 'academic' | 'professional' | 'both' | 'unknown';
  routes: Route[];
  /** college：学院通知；school：学校统一通知 */
  scope: 'college' | 'school';
  special: boolean;
  tentative?: boolean;
  source: { title: string; url: string };
}
```

拆分方式：按专业代码前两位的学科门类，共 14 个文件，路径 `/data/majors/08.json`。另有 `/data/major-options.json` 供搜索框使用，内容为专业名称、代码、别名、门类和招生学校数。

体积目标：单个门类文件压缩后不超过 150 KB。工学最大，超出时把工学再按一级学科拆开。

## 4. 核心规则

纯函数放在 `src/lib/major.ts`，构建和浏览器共用，全部要有单元测试。

### 4.1 专业归并

```ts
/** 归并各校名称差异：全半角、空格、括号内的补充说明 */
export const majorKey = (name: string) =>
  name.normalize('NFKC').replace(/\(.*?\)/g, '').replace(/\s/g, '');
```

- 搜索命中依据是**名称或代码**。选择“人工智能”时，匹配所有归并后同名的专业，不管代码。
- 输入四位代码 `0812` 时，匹配该一级学科下的全部专业，包括 `081200`、`0812Z3`、`0812J1`。
- 归并会把“临床医学（专业学位）”与“临床医学”合在一起，所以学位类型必须由代码判断，不能依赖名称。
- 别名表沿用 `src/data/deadlines.ts` 中的 `ALIASES` 并扩充。
- 相近专业由人工维护的小表给出，只作为建议按钮。

### 4.2 学位类型

```ts
/** 四位学科代码的第三位为 5 或 6 时是专业学位，如 0854、1051 */
export const degreeOfMajor = (code: string) =>
  /^\d{2}[56]/.test(code) ? 'professional' : 'academic';

const ACADEMIC = /学术学位|学术型/;
const PROFESSIONAL = /专业学位|专业型|工程博士|工程类|专博/;

export function degreeOfWindow({ degree, label }: AdmissionWindow) {
  if (degree) return degree;
  const academic = ACADEMIC.test(label);
  const professional = PROFESSIONAL.test(label);
  if (academic && professional) return 'both';
  return academic ? 'academic' : professional ? 'professional' : 'unknown';
}
```

现有学科目录中，第三位为 5 或 6 的 36 个学科都是专业学位。

适用判断：

| 批次类型 | 专业为学术学位 | 专业为专业学位 |
| --- | --- | --- |
| academic | 适用 | **不适用** |
| professional | **不适用** | 适用 |
| both | 适用 | 适用 |
| unknown | 适用 | 适用 |

- `unknown` 占大多数：4299 条国内报名日期中有 3940 条没有在名称里注明。全部加提示会很吵，所以只在**同一学校另有按学位分批的批次**时提示“官方未注明学位类型”。目前有 39 所学校存在分批。
- 有 191 条只在备注里提到学位类型。备注可能是在说另一批次，例如西电第一批的备注写着“工程类专业学位博士另列第二批”，所以**不从备注自动识别**，由人工填写 `degree`。

### 4.3 学院匹配

依次尝试，命中即停：

1. `college-aliases.json` 中有人工对照；
2. 代码一致，且归并后名称一致；
3. 归并后名称一致，且在该校唯一；
4. 都不满足：学院使用校级时间，同时写入待核对清单。

**只有代码一致时不自动匹配。** 学院代码可能被重新分配，自动套用会显示别的学院的时间。

2027 级有记录、但 2026 年目录里没有的学院，专业未知，不进入搜索结果。在院校详情页单独列为“新增或更名院系，专业待核对”。

### 4.4 批次选取

```ts
function windowsFor(college, major, school) {
  const own = registrationWindows(college.windows);
  const pool = own.length ? own : registrationWindows(school.windows);
  return pool.filter((window) => degreeApplies(degreeOfWindow(window), degreeOfMajor(major.code)));
}
```

- `registrationWindows` 只取报名类、国内考生的批次。国际生和港澳台沿用现有的 `audienceOf` 识别。
- **没有日期的批次也要保留**，用于显示“时间未定”。现在的首页会丢掉它们：共 129 个批次，涉及 85 所学校，其中 54 个的备注写了大致月份。
- 现有数据把部分校级批次复制到了院系名下。名称和起止时间与校级批次相同的，`scope` 记为 `school`，否则会把学校统一时间误标成学院通知。
- `special` 默认由名称识别（联培、联合培养、专项、骨干、对口支援、实验室等），可人工覆盖。专项不参与主状态计算，只显示“另有 N 个专项”。

### 4.5 状态与排序

```ts
type RowState = 'open' | 'upcoming' | 'undated' | 'closed' | 'previous' | 'none';
```

| 状态 | 条件 |
| --- | --- |
| open、upcoming、closed | 有 2027 级日期，复用 `windowState` |
| undated | 有 2027 级批次，但没有日期 |
| previous | 没有 2027 级批次，有 2026 级时间 |
| none | 都没有 |

- 学院状态取其批次中最靠前的：open → upcoming → undated → closed。没有 2027 级批次时才看 previous。
- 学校状态取其学院中最靠前的，顺序为 open → upcoming → undated → previous → closed → none。
- 学校排序先按状态；open 按截止时间由近到远，upcoming 按开始时间；previous 按往年开始的月日，从今天往后排；其余按排名。

### 4.6 往年时间的隔离

往年批次带 `cycle: 2026`，以下函数遇到它必须跳过，并各有一条测试：

- 倒计时组件；
- 首页“今天、3 天、7 天、30 天”的统计；
- 日历导出；
- 关注提醒。

### 4.7 机构与高校批次关联

- 构建时用机构的 `match` 关键词匹配高校批次的**名称**，命中后挂到机构的“合作高校报名”下。
- 只匹配名称，不匹配备注，避免把顺带提到的机构算进来。
- A 类机构（河套、创智、中关村）没有专门的高校批次，“合作高校报名”显示合作高校的普通批次。
- 创智学院的冬令营通知列出 31 所共建高校，与中关村、河套相同（2026-12-30 核对）。

## 5. 采集与核验流程

### 5.1 专业目录（自动）

新增 `scripts/collect_chsi_majors.py`，复用 `collect_chsi.py` 的 `fetch`、`read_cache` 和 `norm`：

1. 从 `chsi-departments.json` 读取 397 个单位代码；
2. 逐校翻页，按学校写缓存，中断后可以续跑；
3. 校验：实际行数等于 `totalCount`；院系代码都能在院系清单里找到；同校没有重复的“院系 + 专业”；
4. 任一学校校验失败时，不覆盖已有文件，输出失败清单。

### 5.2 往年时间（半自动）

现有脚本的可复用情况：

| 脚本 | 现状 | 需要改动 |
| --- | --- | --- |
| `find_admissions_sources.py`、`probe_admissions.py` | 已支持 `--year` | 用 `--year 2026` 运行 |
| `extract_admissions_evidence.py`、`review_admissions_notices.py` | 写死读取 `admissions-2027.json` | 增加 `--year` 参数 |

顺序：先做没有 2027 级日期的 172 所学校，再按软科排名做其余学校。每条都要有官方链接，并由人确认后才写入。

工作量参考：上一轮 2027 级采集从 12 月 5 日持续到 9 日，提交了 252 次。

### 5.3 机构（人工）

每个机构核对五项：遴选时间、报名入口、学籍归属、合作高校、官方来源。通知为 PDF 或图片时需要人工阅读，例如创智学院的冬令营通知就是 PDF，直接提取文字会丢失中文。

### 5.4 数据检查

新增 `pnpm data:check`，在构建前运行：

| 检查 | 处理 |
| --- | --- |
| 批次缺少来源链接，或截止早于开始 | 构建失败 |
| 机构引用了不存在的学校 | 构建失败 |
| `admissions-2026.json` 的日期晚于 2026 年 12 月 31 日 | 构建失败 |
| 学院对不上目录 | 写入待核对清单，不阻断 |
| 机构核验日期超过 30 天 | 警告 |

## 6. 前端设计

### 6.1 路由

| 路径 | 改动 |
| --- | --- |
| `/` | 顶部改为专业搜索。未选专业时保留现有截止列表 |
| `/schools` | 增加“按院校 / 按专业”切换 |
| `/universities/:uni` | 院系列表显示招生专业和学位类型 |
| `/institutes` | 新增，机构列表 |
| `/institutes/:slug` | 新增，机构详情 |

首页参数：`major`（专业名称或代码，逗号分隔）、`degree`、`route`、`region`、`rank`、`state`。沿用 `useUrlFilters`，截止列表现有的参数继续有效。

### 6.2 组件

| 组件 | 职责 | 使用的 BoardUI 组件 |
| --- | --- | --- |
| `major-search.tsx` | 搜索框、已选专业、相近专业 | ComboBox、Button |
| `major-results.tsx` | 加载数据、筛选、排序、分页 | SegmentedControl、Select、Pagination |
| `major-school-card.tsx` | 一所学校及其学院行 | Chip、Button |
| `registration-time.tsx` | 按第 4.5 节的状态显示时间和说明 | Chip |
| `institute-list.tsx` | 机构列表和筛选 | SearchField、Select、Chip |
| `institute-timeline.tsx` | 机构遴选和合作高校两条时间线 | Accordion（需重新安装） |

批次详情复用 `deadline-details.tsx` 的弹窗。实现时遵守 `AGENTS.md`：只用语义色和组合字号，用 `cx()` 合并样式。界面不使用侧边栏和侧滑面板。

### 6.3 加载与异常

| 情况 | 处理 |
| --- | --- |
| 选中专业，数据加载中 | 保留搜索框和筛选栏，列表区显示加载状态 |
| 数据加载失败 | 提示失败并提供重试按钮，不显示为“没有结果” |
| 选了多个门类的专业 | 并行加载多个文件，合并后再显示 |
| 没有学校招该专业 | 说明是按 2026 年目录查询，给出相近专业和研招网链接 |
| 网址中的专业不存在 | 忽略该项并提示，不影响其他条件 |

### 6.4 构建

- `src/data/major-index.ts`：读取各数据文件，执行匹配，生成门类数据。
- `src/pages/data/majors/[group].json.ts`、`src/pages/data/major-options.json.ts`：输出静态 JSON，写法与现有的 `school-index.json.ts` 相同。
- 匹配结果同时输出一份报告，记录各校对上和未对上的院系数，便于发现某次更新造成的大面积失配。

## 7. 测试

### 单元测试

| 对象 | 重点 |
| --- | --- |
| 专业归并 | 同名不同码合并；四位代码能匹配 `0812Z3`；括号说明不影响匹配 |
| 学位类型 | `0854`、`1051` 为专业学位；`0812J1` 为学术学位；人工标注优先于名称 |
| 批次选取 | 西电 0812 得到第一批；西电 0854 得到未定的第二批 |
| 学院匹配 | 只有代码一致时不匹配；对照表优先；同名不唯一时不匹配 |
| 状态 | 第一批截止、第二批未定时为“时间未定”；专项不影响主状态 |
| 往年隔离 | 倒计时、统计、日历和提醒都不包含 2026 级 |
| 排序 | 跨年时，往年 3 月开始的学校排在往年 11 月之前（以 12 月 30 日为当前时间） |

### 数据回归

用固定日期构建，检查需求文档中的 A1–A7。A1 的学校数与研招网对照，差异写入报告。

### 浏览器测试

搜索、多选、筛选、分享网址、加载失败重试、日历导出、机构页，桌面、手机和深色模式各跑一遍。

## 8. 实施步骤

| 步骤 | 产出 | 完成标志 |
| --- | --- | --- |
| 1.1 | `collect_chsi_majors.py` 和 `majors-2026.json` | 397 所全部通过行数校验，失败的有清单 |
| 1.2 | `src/lib/major.ts` 和单元测试 | 西电、人大、北交大、大连海事四校用例通过 |
| 1.3 | 构建时合并和匹配报告 | 未对上的院系有清单，体积达标 |
| 1.4 | 首页专业搜索和结果 | A1–A5、A8–A10 通过 |
| 1.5 | 院校详情显示专业 | 每个学院能看到专业和学位类型 |
| 2.1 | `institutes.json` 首批机构 | 每条都有官方来源和核验日期 |
| 2.2 | 机构列表、详情和首页推荐 | A7 通过 |
| 3.1 | 脚本支持 `--year`，采集 172 所学校 | 每条日期经人工确认 |
| 3.2 | 往年时间展示 | A6 通过，隔离测试通过 |
| 4 | 按专业浏览、补齐招生单位、研究方向搜索 | 另行细化 |

步骤 1.1 与 1.2 互不依赖，可以同时进行。阶段 2 的数据核实也可以提前开始，不必等阶段 1 完成。

## 9. 待确认

| 问题 | 建议 |
| --- | --- |
| 往年时间先做多少学校 | 先做没有 2027 级日期的 172 所 |
| “博导招生”怎么处理 | 先从导航移除。研招网目录含导师和研究方向，阶段 4 可用真实数据替代现在的虚构示例 |
| 是否收录港澳高校的联培 | 第一版不收录。河套学院另有 6 所港澳合作高校，报名体系不同 |
