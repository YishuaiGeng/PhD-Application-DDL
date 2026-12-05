---
name: "数智申博 学术信息工具设计系统"
description: "面向中国大陆博士申请者的专业、清晰、克制的学术信息工具设计系统，以高可读性卡片网格、明确时间层级与低饱和蓝灰配色为核心。"
---

## Overview

**数智申博** 是一个面向中国大陆博士申请者的学术信息聚合与进度追踪工具，汇总高校和科研院所的博士招生通知、申请时间节点与材料要求。

设计风格采用 **Corporate / Modern（专业、克制、清晰的信息工具风格）**：以高留白、低视觉噪音的浅灰画布衬托纯白信息卡片，通过清晰的排版层级、轻量边框、等宽对齐数字（`tabular-nums`）以及语义化状态标签，帮助申请者在多所院校、多个学院及多批次之间快速对比与决策。

## Colors

界面采用极简中性灰与低饱和学术蓝，确保长时间阅读招生简章与时间线时的视觉舒适度与高对比度。

- **画布背景（Surface Canvas）**：`#F7F8FA` 浅灰底色，作为页面整体容器背景，使白色卡片自然浮现。
- **卡片表面（Surface Card）**：`#FFFFFF` 纯白卡片，承载院校、学院与时间线详情。
- **主色（Primary）**：`#365CD4` 低饱和学术蓝，用于主操作按钮、选中态、链接与当前关键节点。
- **主文字与次要文字**：`#182230` 深炭灰用于标题与正文；`#667085` 中灰用于辅助说明、更新时间与元信息。
- **边框（Outline）**：`#E4E7EC` 轻量细边框，替代重阴影以建立清晰的网格边界。
- **语义状态色**：正常/报名开放使用低饱和蓝色或绿色；临近截止使用低饱和橙色；紧急截止使用适度红色；待公布/信息待补充使用中性浅灰。所有状态均同时配以明确的文字标签，不单纯依赖颜色传递信息。

```yaml
colors:
  surface: "#F7F8FA"
  on-surface: "#182230"
  surface-card: "#FFFFFF"
  on-surface-card: "#182230"
  surface-subtle: "#F1F3F7"
  on-surface-subtle: "#475467"
  on-surface-muted: "#667085"
  outline: "#E4E7EC"
  outline-strong: "#D0D5DD"
  primary: "#365CD4"
  on-primary: "#FFFFFF"
  primary-container: "#EEF2FF"
  on-primary-container: "#1E3A8A"
  success: "#1F7A52"
  on-success: "#FFFFFF"
  success-container: "#ECFDF3"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FFF7ED"
  on-warning-container: "#7C2D12"
  error: "#C0362C"
  on-error: "#FFFFFF"
  error-container: "#FEF2F2"
  on-error-container: "#7F1D1D"
```

## Typography

字体系统在西文、数字与中文混排场景下保持清晰锐利：标题采用 **Schibsted Grotesk**，正文与界面控件采用 **Commissioner**，日期、时间与倒计时数字采用 **Source Code Pro**（配合 `tabular-nums` 等宽数字特性），并自然衔接系统简体中文字体。

- 院校与学院名称卡片标题约 `18px`，保持清晰识别度。
- 正文与列表内容约 `14px`，辅助元信息与来源标签约 `12px`–`13px`。
- 所有日期、倒计时与计数统一使用等宽数字对齐，方便横向比较。

```yaml
typography:
  display-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Schibsted Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
```

## Layout & Spacing

采用固定最大宽度的响应式网格布局：桌面端画板宽度 `1440px`，主内容区最大宽度 `1280px` 居中对齐，左右保留安全留白。

- **卡片网格**：学校卡片与学院卡片在桌面端默认每行 `3` 列，平板端 `2` 列，手机端 `1` 列；卡片间距统一 `20px`（`gap-5`），同排卡片等高对齐（`items-stretch`）。
- **间距基准**：基于 `4px` / `8px` 节奏构建，卡片内部保持 `20px`（`p-5`）内边距，区块之间使用 `24px`–`32px` 垂直间距，避免过度拥挤。

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  section: 40px
```

## Elevation & Depth

界面采用 **Low-contrast outlines（低对比度细边框 + 极轻环境阴影）** 建立层级：

- 页面底色为 `#F7F8FA`，卡片使用 `#FFFFFF` 配合 `1px` `#E4E7EC` 实线边框与极轻投影。
- 卡片悬停时适度加深边框至 `#D0D5DD` 或主色淡描边，并略微增强阴影，不产生剧烈位移。
- 避免使用强渐变、毛玻璃重模糊或粗重彩色左边条。

## Shapes

圆角保持克制统一，体现学术信息工具的严谨感：

- 卡片与主要内容面板使用 `12px`（`rounded-md`）圆角。
- 按钮、输入框、筛选下拉框使用 `8px`（`rounded`）圆角。
- 状态标签与学科徽章使用 `6px`（`rounded-sm`）或胶囊形（`rounded-full`）。

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

动效克制且迅速，仅作用于透明度、颜色与边框状态反馈，绝不触发布局重排：

- 按钮、标签与卡片悬停反馈在 `150ms` 内完成，干脆利落。
- 筛选面板或批次切换使用 `200ms` 平滑过渡，遵循 `prefers-reduced-motion`。

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **语言与语气**：全站使用简体中文，语气客观、准确、克制，直接呈现事实、时间节点与官方来源。
- **时间精度与规范**：所有时间统一注明为北京时间（如 `12 月 10 日 17:00（北京时间）`）；未公布具体时刻时明确标注“具体时刻未公布”；未公布日期时标注“官方日期待公布”或“当年招生信息待补充”。
- **倒计时与适用范围**：每个倒计时必须绑定明确节点与范围（如“距计算机学院第一批材料提交截止还剩 6 天”），学校卡片日期必须标明是校级统一安排还是某学院某批次安排。
- **操作文案**：按钮使用明确动词短语，如“查看学院”“查看时间线与材料”“关注学校”“查看官方通知”。

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
