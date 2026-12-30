import { endInstant, formatEnd, formatStart, hasClock, isStartDue, KIND_LABEL, startInstant, type DeadlineItem } from './deadline.ts';

const encoder = new TextEncoder();
const escapeText = (value: string) => value.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const utc = (instant: number) => new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, '');

/** RFC 5545 要求每行不超过 75 个字节，中文按 UTF-8 计长 */
function fold(line: string) {
  const lines = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (size + width > 74) {
      lines.push(current);
      current = ' ';
      size = 1;
    }
    current += char;
    size += width;
  }
  return [...lines, current].join('\r\n');
}

function event(item: DeadlineItem, schoolName: string, stamp: number) {
  // 与页面的倒计时目标一致，进行中的考核提醒结束时间。
  const begins = isStartDue(item, stamp) ? item.start : undefined;
  const action = begins ? '开始' : item.kind === 'review' ? '结束' : '截止';
  const clock = hasClock(begins ?? item.end);
  const { date, time } = begins ? formatStart(begins) : formatEnd(item.end);
  // 24:00 截止落在当天 23:59，否则日历会把它画到第二天。
  const at = begins ? startInstant(begins) : endInstant(item.end) - (time === '24:00' ? 60_000 : 0);
  // 全天事件从 0 点算起，提前量少 9 小时即为当天 09:00 提醒。
  const triggers = clock ? ['-P7D', '-P3D', '-P1D'] : ['-P6DT15H', '-P2DT15H', '-PT15H'];
  const summary = `${schoolName} · ${item.label}${item.label.endsWith(action) ? '' : action}${item.tentative ? '（暂定）' : ''}`;
  const description = [
    `${KIND_LABEL[item.kind]}${action}：${date} ${time ?? '（官方未写明时刻）'} 北京时间`,
    item.departments.length ? `院系：${item.departments.join('、')}` : '',
    ...item.notes,
    ...item.sources.map(({ title, url }) => `${title} ${url}`),
  ].filter(Boolean).join('\n');
  return [
    'BEGIN:VEVENT',
    `UID:${item.id}@shenbo-ddl`,
    `DTSTAMP:${utc(stamp)}`,
    clock ? `DTSTART:${utc(at)}` : `DTSTART;VALUE=DATE:${date.replaceAll('-', '')}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    ...(item.sources[0] ? [`URL:${item.sources[0].url}`] : []),
    ...triggers.flatMap((trigger) => [
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(summary)}`, `TRIGGER:${trigger}`, 'END:VALARM',
    ]),
    'END:VEVENT',
  ];
}

export function buildIcs(items: DeadlineItem[], schoolName: (slug: string) => string, stamp = Date.now()) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ShenBo DDL//ZH-CN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:博士招生截止日期',
    ...items.flatMap((item) => event(item, schoolName(item.school), stamp)),
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
