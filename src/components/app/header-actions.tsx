import { RiStarLine } from '@remixicon/react';
import { Counter } from '@/components/base/badges/counter';
import { ButtonLink } from '@/components/base/buttons/button';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { useFollows } from '@/hooks/use-follows';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { ConsultationButton } from './consultation';
import { Providers } from './providers';
import { QuickSearch } from './quick-search';
import { quietButton } from './styles';

export function HeaderActions({ consultation }: { consultation: boolean }) {
  const { count } = useFollows();
  return (
    <Providers>
      <QuickSearch />
      <ButtonLink href={withBase('/?followed=1')} variant="ghost" size="small" leadingIcon={RiStarLine} aria-label={`我的关注，${count} 所`} className={cx(quietButton, 'max-[360px]:size-8 max-[360px]:p-0 max-[360px]:[&>span]:hidden')}>
        <span className="flex items-center gap-1.5"><span className="max-lg:hidden">关注</span><Counter>{count}</Counter></span>
      </ButtonLink>
      <ThemeToggle collapsed />
      {consultation && <ConsultationButton />}
    </Providers>
  );
}
