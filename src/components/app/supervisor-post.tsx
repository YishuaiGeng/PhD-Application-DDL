import {
  RiCalendarLine, RiCheckLine, RiFileCopyLine, RiExternalLinkLine, RiGraduationCapLine,
  RiMailLine, RiStarFill, RiStarLine,
} from '@remixicon/react';
import { useState } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalHeader, ModalTrigger } from '@/components/base/modal/modal';
import { schoolPath } from '@/lib/deadline';
import { withBase } from '@/lib/url';
import { daysRemaining, type SupervisorPost } from '@/lib/supervisor-directory';
import { sourceLink } from '@/lib/supervisor-posts';
import { cx } from '@/utils/cx';
import { SchoolLogo } from './school-logo';
import { panel, quietButton } from './styles';

function AdvisorName({ name, href, compact }: { name: string; href?: string; compact?: boolean }) {
  if (!href) return <span className={compact ? 'block truncate' : 'break-words'}>{name}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={`打开${name}的导师主页或招生公告`}
      className="text-link inline-flex max-w-full items-center gap-1 rounded-md align-middle outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">
      <span className={compact ? 'truncate' : 'min-w-0 break-words'}>{name}</span>
      <RiExternalLinkLine aria-hidden className="size-3.5 shrink-0" />
    </a>
  );
}

function Contact({ post }: { post: SupervisorPost }) {
  const [copied, setCopied] = useState<'done' | 'failed'>();
  const address = post.contact_email;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied('done');
    } catch { setCopied('failed'); }
  }
  return (
    <div className="flex flex-col gap-2 border-t border-separator-border pt-4">
      <p className="text-body-medium text-text-primary">联系邮箱</p>
      <bdi dir="ltr" className="select-all text-body-regular break-all text-text-secondary">{address}</bdi>
      <div className="flex flex-wrap gap-2">
        <ButtonLink leadingIcon={RiMailLine} href={`mailto:${encodeURIComponent(address).replace('%40', '@')}`}>写邮件</ButtonLink>
        <Button variant="secondary" leadingIcon={copied === 'done' ? RiCheckLine : RiFileCopyLine} onClick={copy}>
          {copied === 'done' ? '已复制' : '复制邮箱'}
        </Button>
      </div>
      {copied === 'failed' && <p role="status" className="text-body-2-regular text-text-secondary">请选中上方邮箱手动复制。</p>}
    </div>
  );
}

interface Props {
  post: SupervisorPost;
  school?: { slug: string; institute?: boolean; logoKind?: 'group' | 'publication' };
  list: boolean;
  sample: boolean;
  today: string;
  saved: boolean;
  toggle: () => void;
}

export function SupervisorEntry({ post, school, list, sample, today, saved, toggle }: Props) {
  const days = daysRemaining(post.deadline, today);
  const source = sample ? undefined : sourceLink(post.source_url);
  const initials = (
    <div className="flex min-w-0 items-center gap-3">
      {school ? <SchoolLogo slug={school.slug} logoKind={school.logoKind} className="size-10" /> : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-status-blue-background text-status-blue-text">
          <RiGraduationCapLine aria-hidden className="size-5" />
        </span>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 text-headline-semibold text-text-primary">
            <AdvisorName name={post.advisor_name} href={source} compact />
          </h2>
          {sample && <Chip variant="caption" color="yellow" className="shrink-0">示例</Chip>}
        </div>
        <p className="truncate text-body-2-regular text-text-secondary" title={post.affiliation}>{post.affiliation}</p>
      </div>
    </div>
  );
  return (
    <li className={cx('flex min-w-0 flex-col p-4 sm:p-5', list ? 'gap-3 lg:grid lg:grid-cols-12 lg:items-center' : [panel, 'gap-2'])}>
      <div className={cx('flex min-w-0 items-center justify-between gap-2', list && 'lg:col-span-4')}>
        {initials}
        <Button
          aria-label={`${saved ? '取消收藏' : '收藏'}${post.advisor_name}`} title={saved ? '取消收藏' : '收藏到本机'}
          aria-pressed={saved} iconOnly variant="ghost" size="small" leadingIcon={saved ? RiStarFill : RiStarLine}
          className={cx(quietButton, 'shrink-0', saved && 'text-accent-500 hover:text-accent-500')} onClick={toggle}
        />
      </div>
      <div className={cx('flex min-w-0 flex-wrap items-center gap-1.5', list && 'lg:col-span-3')}>
        <Chip variant="caption" color="blue" className="max-w-full"><span className="truncate" title={post.field}>{post.field}</span></Chip>
        <Chip variant="caption" color="soft">{post.admission_year} 级</Chip>
        <Chip variant="caption" color="lime">招 {post.quota} 名</Chip>
      </div>
      {!list && (
        <div className="flex flex-col gap-1">
          {post.tags?.length && <p className="text-body-medium text-text-primary">{post.tags.join(' · ')}</p>}
          <p className="line-clamp-2 text-body-regular break-words text-text-secondary">{post.description}</p>
        </div>
      )}
      <div className={cx('@container flex items-start gap-1', list ? 'lg:col-span-5' : 'mt-auto border-t border-separator-border pt-2')}>
        <div className="flex flex-wrap items-center gap-1 @2xs:gap-2">
          <span className="inline-flex min-h-8 items-center gap-1 text-caption-1-regular whitespace-nowrap text-text-secondary tabular-nums @2xs:text-body-2-regular">
            <RiCalendarLine aria-hidden className="hidden size-4 @2xs:block" />
            <time dateTime={post.deadline}>{post.deadline}</time>{days !== 0 && '截止'}
          </span>
          {days <= 7 && <Chip variant="caption" color={days <= 3 ? 'rose' : 'orange'}>{days === 0 ? '今天截止' : `剩 ${days} 天`}</Chip>}
        </div>
        <ModalTrigger>
          <Button size="small" variant="secondary" className="ms-auto shrink-0 px-1 @2xs:px-2" aria-label={`查看${post.advisor_name}的招生详情`}>查看详情</Button>
          <Modal size="lg">
            <ModalHeader title={<AdvisorName name={post.advisor_name} href={source} />} closeLabel="关闭" />
            <ModalBody>
              <div className="flex min-w-0 flex-col gap-4 break-words text-body-regular text-text-primary">
                <div className="flex items-center gap-3">
                  {school && <SchoolLogo slug={school.slug} logoKind={school.logoKind} />}
                  <div className="min-w-0">
                    <p>{post.affiliation}</p>
                    {!sample && school && <a href={withBase(schoolPath(school))} className="text-link text-body-2-medium hover:underline">查看{school.institute ? '培养单位' : '院校'}招生安排</a>}
                  </div>
                </div>
                <div className="flex flex-col gap-1 text-text-secondary">
                  <p>{post.admission_year} 级 · 招 {post.quota} 名 · {post.deadline} 截止（北京时间）</p>
                  <p>{[post.field, ...(post.tags ?? [])].join(' · ')}</p>
                </div>
                <p className="whitespace-pre-wrap">{post.description}</p>
                {sample
                  ? <p className="text-body-medium text-status-yellow-text">虚构示例，不接受申请。</p>
                  : <Contact post={post} />}
              </div>
            </ModalBody>
          </Modal>
        </ModalTrigger>
      </div>
    </li>
  );
}
