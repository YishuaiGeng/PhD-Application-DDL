import type { ResourceItem } from '@/lib/types';

/** 申博资料库（演示数据） */
export const resources: ResourceItem[] = [
  /* ---- 模板 ---- */
  {
    cat: 'template',
    discipline: '通用',
    searchText: '学术简历 Academic CV 中英文双语模板 LaTeX Word 套磁',
    headerLeft: { text: '简历模板', tone: 'primary' },
    headerRight: 'Word / LaTeX',
    title: '学术简历（Academic CV）双语模板',
    desc: '突出教育背景、已发表论文（含一作/CCF 分区标注）、科研项目与获奖，适合导师套磁及系统上传。',
    noteBox: '包含模块：个人简介 · 教育经历 · 论文与专利 · 科研项目 · 学术服务',
    updatedText: '更新 2026-11-20',
    preview: {
      title: '学术简历（Academic CV）双语模板',
      buttonText: '预览结构',
      body: `【标准学术简历结构】
1. 基本信息与研究兴趣（Research Interests）
2. 教育背景（本硕院校、GPA/排名、导师）
3. 发表论文与在投成果（按发表时间倒序，加粗本人姓名并标注 CCF/SCI 分区）
4. 核心科研项目（项目来源、担任角色、关键技术与量化成果）
5. 荣誉奖励与外语水平（CET-6 / IELTS / TOEFL）`,
    },
  },
  {
    cat: 'template',
    discipline: '通用',
    searchText: '博士研究计划书 Research Proposal 框架 学院补充材料 3000字',
    headerLeft: { text: '研究计划', tone: 'primary' },
    headerRight: 'Word / Markdown',
    title: '研究计划书（Proposal）框架',
    desc: '对照多所高校“不少于 3000 字”的学院补充要求整理，含理工科实验路线与人文社科文献综述双版本。',
    noteBox: '关联要求：示例大学 A 计算机学院必交材料（12-10 截止）',
    updatedText: '更新 2026-11-26',
    preview: {
      title: '博士研究计划书（Research Proposal）框架',
      buttonText: '预览结构',
      body: `【博士研究计划书建议章节（约 3500 字）】
一、选题背景与研究意义（400–600 字）
二、国内外研究现状与现存瓶颈（800–1000 字，附核心参考文献）
三、主要研究内容与拟解决的关键科学问题（1000 字）
四、研究方法、技术路线与可行性分析（800 字）
五、博士期间分阶段研究进度与预期成果（300 字）`,
    },
  },
  {
    cat: 'template',
    discipline: '通用',
    searchText: '套磁信 首次联系博导 中英文邮件模板 跟进话术',
    headerLeft: { text: '导师沟通', tone: 'success' },
    headerRight: '4 种场景',
    title: '套磁信（联系博导）中英文邮件模板',
    desc: '涵盖首次联系询问名额、结合导师近期论文切入、以及 5 天未回复后的礼貌跟进邮件话术。',
    noteBox: '搭配使用：配合“博导招生”页面中公布的课题组邮箱直投',
    updatedText: '更新 2026-12-01',
    preview: {
      title: '套磁信（联系博导）邮件模板',
      buttonText: '预览正文',
      body: `【邮件标题建议】2027 级博士申请咨询 - 姓名 - 本硕院校 - 研究方向

尊敬的 X 老师：
您好！我是 XX 大学 XX 学院 2027 届硕士毕业生 XXX。近期拜读了您课题组发表在 XXX 上的工作，对其中的 XXX 方法非常感兴趣……
附件附上我的个人学术简历（CV）与代表作首页，不知您 2027 年是否还有博士招生名额？期待您的回复，祝工作顺利！`,
    },
  },
  {
    cat: 'template',
    discipline: '通用',
    searchText: '专家推荐信 参考模板 教授 密封签字 系统直传',
    headerLeft: { text: '推荐信', tone: 'primary' },
    headerRight: 'Word',
    title: '专家推荐信参考模板（双版本）',
    desc: '包含硕士生导师推荐信与授课教授推荐信两套参考，附带纸质密封骑缝签字及系统直传注意事项。',
    noteBox: '提醒：部分学院要求使用校级专用表头，请以学院简章附件为准',
    updatedText: '更新 2026-11-18',
    preview: {
      title: '专家推荐信参考模板',
      buttonText: '预览结构',
      body: `【专家推荐信核心要素】
1. 推荐人与被推荐人的认识时间与指导关系
2. 对申请者科研能力、独立思考与学术道德的具体事例评价
3. 推荐结论与推荐人职称、单位、亲笔签名及日期`,
    },
  },
  /* ---- 经验帖 ---- */
  {
    cat: 'experience',
    discipline: '计算机与信息',
    searchText: '示例大学 A 计算机学院 申请考核 复试复盘 算法 系统结构 英文面试',
    headerLeft: { text: '经验复盘', tone: 'primary' },
    views: '1,284 次浏览',
    title: '示例大学 A · 计算机学院“申请-考核”复试全流程复盘',
    desc: '包含专业基础笔试（算法设计与操作系统）题型回忆、20 分钟专家组面试提问节奏，以及 3 分钟英文科研自述结构。',
    updatedText: '整理于 2026-11-28',
    link: { href: '/universities/uni-a/computer', text: '对应学院详情' },
    preview: {
      title: '示例大学 A · 计算机学院复试复盘',
      buttonText: '阅读全文',
      body: `【考核构成】专业笔试（40%）+ 综合面试（60%）
【面试流程】3 分钟英文自我介绍 -> 8 分钟 PPT 科研汇报 -> 9 分钟专家组自由提问（重点追问代表作实验消融与未来博士研究计划的可行性）。`,
    },
  },
  {
    cat: 'experience',
    discipline: '电子与自动化',
    searchText: '示例大学 A 自动化学院 综合考核 PPT 陈述 专家盲审',
    headerLeft: { text: '经验复盘', tone: 'primary' },
    views: '862 次浏览',
    title: '示例大学 A · 自动化学院综合考核与 PPT 汇报要点',
    desc: '第一批考核名单公布后如何快速打磨 15 页科研汇报 PPT，及控制理论/模式识别高频专业问答清单。',
    updatedText: '整理于 2026-11-25',
    link: { href: '/universities/uni-a', text: '对应学校详情' },
    preview: {
      title: '示例大学 A · 自动化学院综合考核要点',
      buttonText: '阅读全文',
      body: `【PPT 建议页数】12–15 页，严格控制在 10 分钟内讲完。
【高频提问】1. 硕士课题与拟报考导师方向的结合点；2. 若实验结果不收敛如何定位问题；3. 英文专业文献现场翻译。`,
    },
  },
  {
    cat: 'experience',
    discipline: '计算机与信息',
    searchText: '示例研究机构 C 计算技术研究所 申请考核 工程落地 代码细节',
    headerLeft: { text: '院所经验', tone: 'success' },
    views: '945 次浏览',
    title: '示例研究机构 C · 计算技术研究所上岸经验与导师组面试风格',
    desc: '研究所考核更关注实际科研产出与代码复现能力，附导师组视频预面试常见问题整理。',
    updatedText: '整理于 2026-11-20',
    link: { href: '/supervisors', text: '查看在招博导' },
    preview: {
      title: '示例研究机构 C · 计算技术研究所经验',
      buttonText: '阅读全文',
      body: '【考核特点】无统一闭卷笔试，重在材料初审与课题组深度技术面。建议提前梳理开源代码仓库与论文实验细节。',
    },
  },
  {
    cat: 'experience',
    discipline: '电子与自动化',
    searchText: '示例大学 B 信息科学与工程学院 英语免试 笔试真题',
    headerLeft: { text: '政策对照', tone: 'warning' },
    views: '710 次浏览',
    title: '示例大学 B · 外语免试条件对照与校级网报避坑提示',
    desc: '汇总 CET-6、IELTS、TOEFL 及一作英文论文免试外语笔试的具体门槛，及网上缴费确认时间节点。',
    updatedText: '整理于 2026-11-16',
    link: { href: '/deadlines', text: '查看截止总表' },
    preview: {
      title: '示例大学 B · 外语免试与网报避坑',
      buttonText: '阅读全文',
      body: `【免试门槛】CET-6 >= 480 或 IELTS >= 6.5 或以第一作者发表 SCI 英文论文一篇。
【网报提醒】提交信息后必须在 12 月 6 日 17:00 前完成线上缴费才算报名成功。`,
    },
  },
];
