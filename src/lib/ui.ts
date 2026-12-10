import type { Urgency } from './time';

/** 语义色调 → 状态标签（pill）类名映射，与设计系统保持一致 */
export type Tone = 'primary' | 'success' | 'warning' | 'error' | 'neutral' | 'outline';

export const pillClass: Record<Tone, string> = {
  primary: 'bg-primary-container text-on-primary-container',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-subtle text-on-surface-subtle',
  outline: 'bg-surface-card border border-outline text-on-surface-subtle',
};

/** 紧急程度 → 色调（设计稿：≤3天红、≤7天橙、≤14天蓝、更远绿、已截止灰、待公布描边灰） */
export function toneOfUrgency(u: Urgency): Tone {
  switch (u) {
    case 'urgent': return 'error';
    case 'warning': return 'warning';
    case 'normal': return 'primary';
    case 'safe': return 'success';
    case 'closed': return 'neutral';
    default: return 'outline';
  }
}

/** 分段标签（批次 / 状态 / 类别切换）的激活与未激活样式 */
export const tabClass = {
  active:
    'px-md py-xs rounded-sm bg-surface-card text-on-surface shadow-sm font-label text-label-md transition-colors duration-state-change',
  inactive:
    'px-md py-xs rounded-sm text-on-surface-subtle hover:text-on-surface font-label text-label-md transition-colors duration-state-change',
};

export const selectClass =
  'min-h-10 w-full px-md py-sm rounded bg-surface-card border border-outline-strong text-on-surface font-body text-body-md hover:border-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none';

export const checkboxClass = 'rounded-sm border-outline-strong text-primary focus:ring-primary';

export const cardClass =
  'bg-surface-card border border-outline rounded-md p-xl shadow-sm hover:border-primary/40 transition-colors duration-state-change flex flex-col justify-between gap-lg h-full';

export const panelClass = 'bg-surface-card border border-outline rounded-md shadow-sm';

/** 学院卡片“关键时间”高亮盒的底色（带 60% 透明容器色） */
export const keyBoxClass: Record<Tone, { box: string; label: string }> = {
  error: { box: 'bg-error-container/60 border border-outline', label: 'text-on-error-container' },
  warning: { box: 'bg-warning-container/60 border border-outline', label: 'text-on-warning-container' },
  success: { box: 'bg-success-container/60 border border-outline', label: 'text-on-success-container' },
  primary: { box: 'bg-primary-container/50 border border-outline', label: 'text-on-primary-container' },
  neutral: { box: 'bg-surface-subtle border border-outline', label: 'text-on-surface-subtle' },
  outline: { box: 'bg-surface-subtle border border-outline', label: 'text-on-surface-subtle' },
};
