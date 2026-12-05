/**
 * 时间工具：全站统一按北京时间（Asia/Shanghai）推导倒计时与截止状态。
 * 站点为静态构建（SSG），所有“剩 N 天 / 逾期 N 天”在构建时计算；
 * 建议通过 CI 每日定时重新构建以保持天数准确（见 README）。
 */

const BJ_TZ = 'Asia/Shanghai';

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: BJ_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 当前时刻（可用环境变量 SHENBO_NOW 固定，便于演示/测试，如 2026-12-04T14:00:00+08:00） */
export function now(): Date {
  const fixed = process.env.SHENBO_NOW;
  if (fixed) {
    const d = new Date(fixed);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/** 北京时间的历法日序号（天数），用于“按日历天”计算倒计时 */
function bjDayNumber(d: Date): number {
  const [y, m, day] = dateFmt.format(d).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

/** 距截止还有多少个日历天（北京时间）。负数 = 已逾期 N 天 */
export function daysUntil(iso: string, from: Date = now()): number {
  return bjDayNumber(new Date(iso)) - bjDayNumber(from);
}

export type Urgency = 'closed' | 'urgent' | 'warning' | 'normal' | 'safe' | 'pending';

/** 由截止时间推导紧急程度：无日期=pending；已过=closed；≤3天=urgent；≤7天=warning；≤14天=normal；其余=safe */
export function urgencyOf(iso: string | undefined, from: Date = now()): Urgency {
  if (!iso) return 'pending';
  const d = daysUntil(iso, from);
  if (d < 0) return 'closed';
  if (d <= 3) return 'urgent';
  if (d <= 7) return 'warning';
  if (d <= 14) return 'normal';
  return 'safe';
}

/** 首页筛选用的招生状态标签 */
export function statusLabelOf(iso: string | undefined, from: Date = now()): string {
  switch (urgencyOf(iso, from)) {
    case 'urgent': return '紧急截止';
    case 'warning': return '临近截止';
    case 'normal':
    case 'safe': return '报名开放';
    case 'closed': return '已过截止';
    default: return '待公布';
  }
}

/** “距XX截止 N 天 / 已逾期 N 天”文案 */
export function countdownText(label: string, iso: string, from: Date = now()): string {
  const d = daysUntil(iso, from);
  if (d < 0) return `${label}已逾期 ${-d} 天`;
  if (d === 0) return `${label}今日截止`;
  return `距${label} ${d} 天`;
}

/** “剩 N 天”短文案 */
export function remainText(iso: string, from: Date = now()): string {
  const d = daysUntil(iso, from);
  if (d < 0) return `逾期 ${-d} 天`;
  if (d === 0) return '今日截止';
  return `剩 ${d} 天`;
}

/** 构建时刻的北京时间文案，如 2026-12-05 14:00（北京时间） */
export function nowText(): string {
  const fmt = new Intl.DateTimeFormat('zh-CN', {
    timeZone: BJ_TZ,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now()).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}（北京时间）`;
}
