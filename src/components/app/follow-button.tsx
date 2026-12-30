import { RiStarFill, RiStarLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { toggleFollow, useFollows } from '@/hooks/use-follows';
import { cx } from '@/utils/cx';
import { quietButton } from './styles';

interface Props {
  slug: string;
  name: string;
  noun?: string;
  /** 只显示星标 */
  compact?: boolean;
}

export function FollowButton({ slug, name, noun = '院校', compact = false }: Props) {
  const followed = useFollows().isFollowed(slug);
  const Icon = followed ? RiStarFill : RiStarLine;
  const shared = { 'aria-pressed': followed, onClick: () => toggleFollow(slug) };
  if (compact) {
    return (
      <Button
        {...shared}
        iconOnly
        variant="ghost"
        size="small"
        leadingIcon={Icon}
        aria-label={`关注${name}`}
        title={followed ? '取消关注' : `关注${noun}`}
        className={cx(quietButton, followed && 'text-accent-500 hover:text-accent-500')}
      />
    );
  }
  return (
    <Button {...shared} variant="secondary" leadingIcon={Icon}>{followed ? '已关注' : `关注${noun}`}</Button>
  );
}
