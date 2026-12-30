import { RiExternalLinkLine } from '@remixicon/react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import type { AdmissionWindow } from '@/data/admissions';
import { daysLeft, formatRange, formatStart, isReposted } from '@/lib/deadline';
import { stateOf } from '@/lib/major';

function badge(window: AdmissionWindow, now: number): { text: string; color: ChipColor } {
  const state = stateOf(window, now);
  if (state === 'closed') return { text: '已截止', color: 'neutral' };
  if (state === 'undated') return { text: '时间未定', color: 'yellow' };
  if (state === 'upcoming') return { text: `${formatStart(window.start!).date.slice(5)} 开始`, color: 'cyan' };
  const days = daysLeft(window.end!, now);
  return { text: days ? `剩 ${days} 天` : '今天截止', color: days <= 3 ? 'rose' : days <= 7 ? 'orange' : 'lime' };
}

/** 一个报名批次：状态、起止时间、备注和官方来源。外层需为列表项或容器 */
export function WindowLine({ window, now, remarks = [] }: { window: AdmissionWindow; now: number; remarks?: string[] }) {
  const { text, color } = badge(window, now);
  const range = formatRange(window);
  return (
    <div className="flex items-start gap-2">
      <Chip variant="caption" color={color} className="shrink-0 py-0.5">{text}</Chip>
      <div className="min-w-0 text-body-2-regular text-text-secondary">
        <p className="text-text-primary">
          {window.label}
          {range && <span className="tabular-nums"> · {range}</span>}
          {window.tentative && '（暂定）'}
        </p>
        {window.note && <p>{window.note}</p>}
        <p>
          {remarks.map((remark) => <span key={remark}>{remark} · </span>)}
          <a href={window.source.url} target="_blank" rel="noopener noreferrer" className="text-link">
            {isReposted(window.source.url) ? '第三方转载，请到官网核对' : '官方通知'}<RiExternalLinkLine aria-hidden className="ms-0.5 inline size-3.5" />
          </a>
        </p>
      </div>
    </div>
  );
}
