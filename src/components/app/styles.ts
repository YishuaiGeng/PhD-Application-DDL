/** 白底细边输入框，用于筛选栏 */
export const outlinedField =
  '[&_[role=group]]:border [&_[role=group]]:border-border-button-default [&_[role=group]]:bg-background-primary-default [&_[role=group]]:shadow-xs';

/** 无底色按钮：列表里的次要操作不抢视线 */
export const quietButton =
  'bg-transparent text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary active:bg-background-tertiary-default';

export const panel = 'overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default';

/** 窄屏导航占两行，定位结果时为它留出空间。 */
export const resultTarget = 'scroll-mt-32 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:scroll-mt-20';
