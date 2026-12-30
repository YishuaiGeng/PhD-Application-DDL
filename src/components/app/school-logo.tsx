import { RiFlaskLine } from '@remixicon/react';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';

/** 校徽原图多为白底，深色模式下也保留白色衬底 */
export function SchoolLogo({ slug, noLogo = false, logoKind, className }: {
  slug: string; noLogo?: boolean; logoKind?: 'group' | 'publication'; className?: string;
}) {
  if (noLogo) {
    return (
      <span aria-hidden className={cx('flex size-9 shrink-0 items-center justify-center rounded-lg bg-background-tertiary-default text-foreground-icon-secondary', className)}>
        <RiFlaskLine className="size-5" />
      </span>
    );
  }
  const label = logoKind === 'group' ? '所属集团标志' : logoKind === 'publication' ? '校方供稿中的标志' : undefined;
  return (
    <img
      src={withBase(`/logos/${slug}.webp`)}
      alt={label ?? ''}
      title={label}
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      className={cx('size-9 shrink-0 rounded-lg bg-control-indicator-background object-contain p-0.5', className)}
    />
  );
}
