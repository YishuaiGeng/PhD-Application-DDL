import { RiFlaskLine } from '@remixicon/react';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';

/** 校徽原图多为白底，深色模式下也保留白色衬底 */
export function SchoolLogo({ slug, institute = false, className }: { slug: string; institute?: boolean; className?: string }) {
  // 机构的官方标志多为横排文字，缩小后无法辨认，统一用图标
  if (institute) {
    return (
      <span aria-hidden className={cx('flex size-9 shrink-0 items-center justify-center rounded-lg bg-background-tertiary-default text-foreground-icon-secondary', className)}>
        <RiFlaskLine className="size-5" />
      </span>
    );
  }
  return (
    <img
      src={withBase(`/logos/${slug}.webp`)}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      className={cx('size-9 shrink-0 rounded-lg bg-white object-contain p-0.5', className)}
    />
  );
}
