import type { Advisor, SupervisorSlide } from '@/lib/types';

/** 重点博导轮播（演示数据） */
export const slides: SupervisorSlide[] = [
  {
    name: '张明远 教授 · 博士生导师',
    quota: { text: '尚余 2 个名额', tone: 'success' },
    affiliationHtml:
      '<a href="/universities/uni-a" class="text-on-surface font-medium hover:text-primary underline decoration-outline-strong">示例大学 A</a> · <a href="/universities/uni-a/computer" class="text-on-surface font-medium hover:text-primary underline decoration-outline-strong">计算机学院</a> · 智能计算与系统结构实验室',
    intro:
      '主要研究方向：大语言模型推理加速、异构计算架构与分布式训练系统。课题组算力充足，近三年在 OSDI / SOSP / ASPLOS 发表论文十余篇，欢迎具备扎实的 C++/CUDA 工程基础或顶会一作经历的同学联系。',
    tags: ['大模型系统', '编译优化', '申请考核 / 硕博连读'],
    node: {
      scopeLabel: '关联学院截止节点',
      title: '第一批材料提交截止',
      deadline: '2026-12-10T17:00:00+08:00',
      valueText: '2026-12-10 17:00',
    },
    email: 'myzhang@example-univ-a.edu.cn',
    cta: { href: '/universities/uni-a/computer', text: '查看学院招生安排' },
  },
  {
    name: '李思琪 研究员 · 博士生导师',
    quota: { text: '招收 1–2 名（含联培）', tone: 'primary' },
    affiliationHtml:
      '<a href="/universities/inst-c" class="text-on-surface font-medium hover:text-primary underline decoration-outline-strong">示例研究机构 C</a> · 计算技术研究所 · 具身智能与视觉感知中心',
    intro:
      '主要研究方向：具身智能、三维场景理解与机器人灵巧操作。提供国家级重点实验室平台与高额科研津贴，支持与高校联合培养，支持提前线上视频组会交流。',
    tags: ['具身智能', '多模态感知', '申请考核制'],
    node: {
      scopeLabel: '关联院所截止节点',
      title: '申请考核网上报名截止',
      deadline: '2026-12-18T23:59:00+08:00',
      valueText: '2026-12-18',
    },
    email: 'sqli@example-inst-c.ac.cn',
    cta: { href: '/universities/inst-c', text: '查看院所招生安排' },
  },
  {
    name: '王建国 教授 · 博士生导师',
    quota: { text: '急招 2 名 · 即将截止' },
    affiliationHtml:
      '<a href="/universities/uni-b" class="text-on-surface font-medium hover:text-primary underline decoration-outline-strong">示例大学 B</a> · 信息科学与工程学院 · 光电子集成实验室',
    intro:
      '主要研究方向：硅基光电子芯片、高速光互连与量子光学器件。实验室拥有完备超净间工艺与测试平台，欢迎电子、物理、光学或通信背景考生发送个人简历与代表作。',
    tags: ['硅基光电子', '高速光通信', '校级统一网报'],
    node: {
      scopeLabel: '校级统一截止节点',
      title: '校级统一网报截止',
      deadline: '2026-12-06T17:00:00+08:00',
      valueText: '2026-12-06 17:00',
    },
    email: 'jgwang@example-univ-b.edu.cn',
    cta: { href: '/deadlines', text: '查看院校截止状态' },
  },
];

/** 全部在招博导（演示数据） */
export const advisors: Advisor[] = [
  {
    name: '张明远 教授',
    affiliation: '示例大学 A · 计算机学院',
    quota: { text: '尚余 2 名', tone: 'success' },
    tags: ['大模型系统', '异构计算'],
    requirement: '要求：具备 C++/CUDA 基础或系统顶会科研经历，欢迎附代表作发送邮件沟通。',
    node: { text: '学院材料截止：12 月 10 日 17:00', deadline: '2026-12-10T17:00:00+08:00' },
    email: 'myzhang@example.edu.cn',
    link: { href: '/universities/uni-a/computer', text: '查看学院详情' },
    field: '计算机与信息',
    quotaFilter: '尚有名额',
    searchText: '张明远 示例大学 A 计算机学院 大模型推理 编译优化',
  },
  {
    name: '李思琪 研究员',
    affiliation: '示例研究机构 C · 计算技术研究所',
    quota: { text: '招 1–2 名', tone: 'primary' },
    tags: ['具身智能', '三维视觉'],
    requirement: '要求：熟悉 PyTorch 与机器人仿真环境，提供联培及直招双通道。',
    node: { text: '院所网报截止：12 月 18 日', deadline: '2026-12-18T23:59:00+08:00' },
    email: 'sqli@example-inst.ac.cn',
    link: { href: '/universities/inst-c', text: '查看院所详情' },
    field: '计算机与信息',
    quotaFilter: '尚有名额',
    searchText: '李思琪 示例研究机构 C 计算技术研究所 具身智能 多模态',
  },
  {
    name: '王建国 教授',
    affiliation: '示例大学 B · 信息科学与工程学院',
    quota: { text: '急招 2 名' },
    tags: ['硅基光电子', '高速光通信'],
    requirement: '要求：光学工程、微电子或物理背景，校级统一网报即将截止。',
    node: { text: '校级网报截止：12 月 06 日 17:00', deadline: '2026-12-06T17:00:00+08:00' },
    email: 'jgwang@example-b.edu.cn',
    link: { href: '/deadlines', text: '查看截止状态' },
    field: '电子与自动化',
    quotaFilter: '急招',
    searchText: '王建国 示例大学 B 信息科学与工程学院 硅基光电子 光通信',
  },
  {
    name: '陈志远 教授',
    affiliation: '示例大学 A · 电子信息学院',
    quota: { text: '尚余 1 名', tone: 'success' },
    tags: ['AI 芯片架构', 'EDA 算法'],
    requirement: '要求：第二批申请考核及专项计划尚有 1 个名额，有流片经验者优先。',
    node: { text: '第二批预计：2027 年 3 月开放报名' },
    email: 'zychen@example.edu.cn',
    link: { href: '/universities/uni-a', text: '查看学院详情' },
    field: '电子与自动化',
    quotaFilter: '尚有名额',
    searchText: '陈志远 示例大学 A 电子信息学院 集成电路 EDA 芯片设计',
  },
  {
    name: '周文静 教授',
    affiliation: '示例大学 A · 数学科学学院',
    quota: { text: '招 2 名', tone: 'primary' },
    tags: ['科学计算', 'AI for PDE'],
    requirement: '要求：数学或计算数学专业背景，学院第一批网报将于 12 月 15 日开放。',
    node: { text: '网报开放：12 月 15 日 09:00', deadline: '2026-12-15T09:00:00+08:00' },
    email: 'wjzhou@example.edu.cn',
    link: { href: '/universities/uni-a', text: '查看学院详情' },
    field: '理学与数学',
    quotaFilter: '尚有名额',
    searchText: '周文静 示例大学 A 数学科学学院 科学计算 偏微分方程 机器学习',
  },
  {
    name: '林海涛 教授',
    affiliation: '示例医科大学 E · 基础医学院',
    quota: { text: '尚余 2 名', tone: 'success' },
    tags: ['计算生物学', '单细胞组学'],
    requirement: '要求：欢迎生物信息学、计算机或基础医学跨学科申请，考核日期待学院公布。',
    node: { text: '考核日期：官方日期待公布（报名开放中）' },
    email: 'htlin@example-med.edu.cn',
    link: { href: '/', text: '查看院校概览' },
    field: '生物与医学',
    quotaFilter: '尚有名额',
    searchText: '林海涛 示例医科大学 E 基础医学院 计算生物学 单细胞组学',
  },
];
