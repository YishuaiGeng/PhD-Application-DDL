import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Spinner } from '@/components/base/spinner/spinner';
import { Button } from '@/components/base/buttons/button';
import type { BoardFilters } from '@/lib/calendar-links';
import type { SchoolTagFilters } from '@/lib/deadline';
import type { SchoolResult } from '@/lib/major';
import { panel } from './styles';
import { cx } from '@/utils/cx';

export interface CalendarProps {
  filters: BoardFilters;
  tagFilters: SchoolTagFilters;
  now: number;
  set: (patch: Partial<BoardFilters>) => void;
  navigate: (patch: Partial<BoardFilters>) => void;
  reset: () => void;
  majors?: SchoolResult[];
}
const Schedule = lazy(() => import('./calendar/schedule'));

class CalendarBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div
          role="alert"
          className={cx(panel, 'flex flex-wrap items-center justify-center gap-4 py-10 text-body-regular')}
        >
          暂时无法显示招生数据，刷新后可重试。
          <Button variant="secondary" onClick={() => location.reload()}>
            刷新页面
          </Button>
        </div>
      );
    return this.props.children;
  }
}
export function CalendarLoader(props: CalendarProps) {
  return (
    <CalendarBoundary>
      <Suspense
        fallback={
          <div className="flex justify-center py-12">
            <Spinner size="lg" aria-label="正在加载招生视图" />
          </div>
        }
      >
        <Schedule {...props} />
      </Suspense>
    </CalendarBoundary>
  );
}
