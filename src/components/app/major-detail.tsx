import { useMemo } from 'react';
import { useFollows } from '@/hooks/use-follows';
import { useNow } from '@/hooks/use-now';
import { useSchoolFilters } from '@/hooks/use-school-filters';
import { DEFAULT_FILTERS, type SchoolTagGroup } from '@/lib/deadline';
import type { SearchSchool, Subject } from '@/lib/major';
import type { RankingBoard } from '@/lib/rankings';
import { MajorResults } from './major-results';
import { Providers } from './providers';

interface Props {
  subject: Subject;
  boards: RankingBoard[];
  data: string;
  regions: string[];
  moreTags: SchoolTagGroup[];
  initialNow: number;
}

export function MajorDetail({ subject, boards, data, regions, moreTags, initialNow }: Props) {
  const subjects = useMemo(() => [subject], [subject]);
  const schools = useMemo(() => JSON.parse(data) as SearchSchool[], [data]);
  const { filters, board, tagFilters, set, reset } = useSchoolFilters(DEFAULT_FILTERS, moreTags, boards);
  const { isFollowed } = useFollows();
  const now = useNow(initialNow, 60_000);
  return (
    <Providers>
      <MajorResults
        subjects={subjects}
        boards={boards}
        board={board}
        initialSchools={schools}
        regions={regions}
        filters={filters}
        tagFilters={tagFilters}
        now={now}
        isFollowed={isFollowed}
        onChange={set}
        onReset={reset}
      />
    </Providers>
  );
}
