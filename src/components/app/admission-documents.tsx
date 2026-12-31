import { RiArrowDownSLine, RiExternalLinkLine } from '@remixicon/react';
import { useMemo, useState } from 'react';
import { Providers } from '@/components/app/providers';
import { outlinedField, resultTarget } from '@/components/app/styles';
import { Chip } from '@/components/base/badges/chip';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { useResultList } from '@/hooks/use-result-list';
import { documentHint, publicationLabel, searchDocuments, type AdmissionDocument, type AdmissionReference } from '@/lib/admission-documents';
import { cx } from '@/utils/cx';

const PAGE_SIZE = 8;
const scopes = { school: '校级引用', department: '院系引用', catalog: '专业目录' };
const unitKey = ({ name, code }: AdmissionReference) => JSON.stringify([name, code]);
const referenceKey = (ref: AdmissionReference) => JSON.stringify([ref.name, ref.code, ref.title]);

function DocumentItem({ document }: { document: AdmissionDocument }) {
  const { url, dates, references } = document;
  const title = references[0].title;
  const hint = documentHint(document);
  const labels = [...new Set(references.map(({ scope }) => scopes[scope]))];
  // 院系通知和目录有时引用同一资料。标签都保留，完全相同的院系标题只展示一行。
  const catalogs = new Set(references.filter((ref) => ref.scope === 'catalog').map(referenceKey));
  const details = references.filter((ref) => ref.scope === 'school'
    ? ref.title !== title
    : ref.scope === 'catalog' || !catalogs.has(referenceKey(ref)));
  const colleges = details.filter((ref) => ref.name);
  const units = new Set(colleges.map(unitKey));
  const rows = (
    <ul className="flex flex-col gap-1 text-body-2-regular text-text-secondary">
      {details.map(({ name, code, majors, title: alias }, index) => (
        <li key={index}>
          {name && <span className="me-1.5 text-body-2-medium">{name}{code && <> <bdi dir="ltr">{code}</bdi></>}</span>}
          {alias !== title && <span className="me-1.5">{alias}</span>}
          {majors?.map(([id, major]) => <span key={id} className="me-2 inline-block max-w-full">{major} <bdi dir="ltr">{id}</bdi></span>)}
        </li>
      ))}
    </ul>
  );
  return (
    <li className="flex min-w-0 flex-col gap-1.5 py-3 wrap-anywhere">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption-1-regular text-text-secondary">
        {labels.map((label) => <Chip key={label} color="soft" variant="caption">{label}</Chip>)}
        {hint && <span className="text-status-orange-text">{hint}</span>}
        <span className={cx('tabular-nums', dates.length > 1 && 'text-status-orange-text')}>{publicationLabel(dates)}</span>
        <bdi dir="ltr" className="sm:ms-auto">{new URL(url).hostname}</bdi>
      </div>
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="flex w-fit max-w-full items-start gap-1 rounded-md text-body-medium text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        <span>{title}</span><RiExternalLinkLine aria-hidden className="mt-1 size-3.5 shrink-0" />
      </a>
      {details.length > 1 || (details[0]?.majors?.length ?? 0) > 3 ? (
        <details className="group/references">
          <summary className="flex w-fit max-w-full cursor-pointer items-center gap-1 rounded-md text-body-2-medium text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring group-open/references:mb-2">
            {units.size ? colleges[0].name : '其他引用标题'}
            {units.size > 1 && `等 ${units.size} 个院系`}
            {colleges.some(({ majors }) => majors?.length) && ' · 查看专业'}
            <RiArrowDownSLine aria-hidden className="size-4 shrink-0 group-open/references:rotate-180" />
          </summary>
          {rows}
        </details>
      ) : details.length ? rows : null}
    </li>
  );
}

export function AdmissionDocuments({ data }: { data: string }) {
  const documents = useMemo(() => JSON.parse(data) as AdmissionDocument[], [data]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const { listRef, showResults } = useResultList();
  const results = searchDocuments(documents, query);
  const start = (page - 1) * PAGE_SIZE;
  const pages = Math.ceil(results.length / PAGE_SIZE);
  return (
    <Providers>
      <section ref={listRef} tabIndex={-1} aria-label="招生资料检索" className={cx(resultTarget, 'pb-4')}>
        <div className="flex flex-wrap items-center gap-2">
          <SearchField aria-label="搜索招生资料" placeholder="院系、标题、专业或目录代码" shape="rounded"
            value={query} onSubmit={showResults} onChange={(value) => { setQuery(value); setPage(1); }}
            className={cx(outlinedField, 'min-w-0 sm:flex-1')} />
          <span role="status" className="text-body-2-medium text-text-secondary tabular-nums">{results.length} 个链接</span>
        </div>
        <p className="py-2 text-body-2-regular text-text-secondary">
          校级和院系标注表示本站引用位置。同一链接只列一次，目录仅展示已核实的院系与专业。
        </p>
        {results.length ? (
          <ul className="divide-y divide-separator-border border-t border-separator-border">
            {results.slice(start, start + PAGE_SIZE).map((document) => <DocumentItem key={document.url} document={document} />)}
          </ul>
        ) : <p className="py-6 text-center text-body-regular text-text-secondary">未找到匹配的资料。可换用院系名称或减少关键词。</p>}
        {pages > 1 && <Pagination page={page} totalPages={pages} aria-label="招生资料分页" previousLabel="上一页" nextLabel="下一页"
          onChange={(value) => { setPage(value); showResults(); }} />}
      </section>
    </Providers>
  );
}
