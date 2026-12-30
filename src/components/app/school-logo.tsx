import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';

/** 校徽原图多为白底，深色模式下也保留白色衬底 */
export function SchoolLogo({ slug, className }: { slug: string; className?: string }) {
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
