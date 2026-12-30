import { useEffect, useMemo, useState } from 'react';
import { beijingDate, localDirectory, type DirectoryFilters, type DirectoryPage, type SupervisorPost } from '@/lib/supervisor-directory';
import { SupervisorApiError, supervisorPostsEnabled, supervisorRpc } from '@/lib/supervisor-posts';
import type { Advisor } from '@/lib/types';

const storageKey = supervisorPostsEnabled ? 'shenbo:saved-posts' : 'shenbo:sample-posts';

export function useSavedPosts() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    function read() {
      try {
        const values: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        if (Array.isArray(values)) setIds(values.filter((id) => typeof id === 'string' &&
          (!supervisorPostsEnabled || /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))));
      } catch { /* 禁用存储时，收藏仅在本次访问内有效。 */ }
    }
    read();
    const sync = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) read(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function toggle(id: string) {
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
    setIds(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* 保留组件内的收藏。 */ }
  }
  return { ids, toggle };
}

export function useSupervisorDirectory(
  filters: DirectoryFilters, saved: string[], samples: Advisor[], year: number, today: string,
) {
  const [remote, setRemote] = useState<DirectoryPage>();
  const [legacy, setLegacy] = useState<{ posts: SupervisorPost[]; date: string }>();
  const [status, setStatus] = useState<'ready' | 'loading' | 'failed'>(supervisorPostsEnabled ? 'loading' : 'ready');
  const [attempt, retry] = useState(0);
  const local = useMemo(() => {
    if (supervisorPostsEnabled) return legacy?.date === today ? legacy.posts : undefined;
    return samples.map((sample): SupervisorPost => ({
      id: sample.name, advisor_name: sample.name, affiliation: sample.affiliation,
      field: sample.field, tags: sample.tags, admission_year: year, quota: sample.quota,
      deadline: beijingDate(Date.parse(today) + sample.deadlineInDays * 86_400_000),
      description: sample.requirement, contact_email: sample.email, source_url: '', created_at: '',
    }));
  }, [legacy, samples, year, today]);

  const savedIds = filters.saved ? saved : null;
  const { q, field, year: selectedYear, within, sort, page } = filters;
  useEffect(() => {
    if (local) return;
    const request = new AbortController();
    const { signal } = request;
    setStatus('loading');
    async function fetchPage() {
      try {
        const result = await supervisorRpc<DirectoryPage>('search_supervisor_posts', {
          p_query: q.trim(), p_field: field || null, p_year: Number(selectedYear) || null,
          p_within: Number(within) || null, p_sort: sort, p_page: Number(page), p_saved: savedIds,
        }, undefined, signal);
        if (!signal.aborted) setRemote(result);
      } catch (error) {
        // 仅在未安装分页函数时兼容旧版数据库，不用示例或旧数据掩盖网络故障。
        if (!(error instanceof SupervisorApiError && error.status === 404 && error.code === 'PGRST202')) throw error;
        const posts = await supervisorRpc<SupervisorPost[]>('list_approved_supervisor_posts', {}, undefined, signal);
        if (!signal.aborted) setLegacy({ posts, date: today });
      }
    }
    const timer = window.setTimeout(() => {
      fetchPage().then(
        () => { if (!signal.aborted) setStatus('ready'); },
        () => { if (!signal.aborted) setStatus('failed'); },
      );
    }, q ? 250 : 0);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [local, today, q, field, selectedYear, within, sort, page, savedIds, attempt]);

  const results = useMemo(() => local ? localDirectory(local, filters, today, saved) : remote,
    [local, filters, today, saved, remote]);
  return { results, status, retry: () => retry((value) => value + 1) };
}
