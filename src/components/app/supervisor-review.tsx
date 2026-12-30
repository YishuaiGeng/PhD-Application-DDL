import { useState, type FormEvent } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { AlertDialog, ModalTrigger } from '@/components/base/modal/modal';
import {
  signInReviewer, signOutReviewer, sourceLink, SupervisorApiError, supervisorPostsEnabled, supervisorRpc, todayInShanghai,
  type SupervisorPost,
} from '@/lib/supervisor-posts';
import { Providers } from './providers';

const panel = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const fetchQueue = (token: string) => supervisorRpc<SupervisorPost[]>('list_pending_supervisor_posts', {}, token);

export function SupervisorReview() {
  // 登录凭证只留在内存，刷新页面即退出。
  const [token, setToken] = useState<string>();
  const [posts, setPosts] = useState<SupervisorPost[]>([]);
  const [status, setStatus] = useState(supervisorPostsEnabled ? '' : '审核服务尚未开通。');
  const [busy, setBusy] = useState(false);
  const today = todayInShanghai();

  function signOut(message: string) {
    setToken(undefined);
    setPosts([]);
    setStatus(message);
  }

  async function run(pending: string, failure: string, action: () => Promise<string>) {
    setBusy(true);
    setStatus(pending);
    try {
      setStatus(await action());
    } catch (error) {
      const code = error instanceof SupervisorApiError ? error.status : undefined;
      if (code === 403) signOut('当前账号没有审核权限。');
      else if (code === 401) signOut('登录已失效，请重新登录。');
      else setStatus(failure);
    } finally {
      setBusy(false);
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    form.reset();
    void run('正在登录…', '登录失败，请检查管理员账号、密码和网络。', async () => {
      const accessToken = await signInReviewer(String(values.get('email')).trim(), String(values.get('password')));
      setPosts(await fetchQueue(accessToken));
      setToken(accessToken);
      return '';
    });
  }

  const decide = (post: SupervisorPost, approve: boolean) =>
    run('正在保存审核结果…', '暂未确认审核结果，请刷新列表后重试。', async () => {
      const result = await supervisorRpc<'reviewed' | 'expired' | 'unavailable'>('review_supervisor_post', { p_id: post.id, p_approve: approve }, token);
      if (result === 'expired') return '报名已截止，这条投稿无法发布。';
      setPosts((current) => current.filter(({ id }) => id !== post.id));
      if (result === 'unavailable') return '这条投稿已处理。';
      return approve ? '已通过并发布。' : '已拒绝。';
    });

  return (
    <Providers>
      <p role="status" className="text-body-regular text-text-secondary empty:hidden">{status}</p>
      {!token ? (
        <form onSubmit={signIn} className={`${panel} w-full max-w-md`}>
          <fieldset disabled={busy || !supervisorPostsEnabled} className="flex flex-col gap-4 disabled:opacity-60">
            <Input name="email" label="管理员邮箱" type="email" autoComplete="username" isRequired />
            <Input name="password" label="密码" type="password" autoComplete="current-password" isRequired />
            <Button type="submit" disabled={busy || !supervisorPostsEnabled} className="self-start">登录审核</Button>
          </fieldset>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="me-auto text-title-3-semibold text-text-primary">{posts.length ? `待审核投稿（${posts.length}）` : '暂无待审核投稿'}</h2>
            <Button
              variant="secondary"
              size="small"
              disabled={busy}
              onClick={() => void run('正在刷新…', '列表刷新失败，请重试。', async () => { setPosts(await fetchQueue(token)); return ''; })}
            >
              刷新列表
            </Button>
            <Button
              variant="secondary"
              size="small"
              disabled={busy}
              onClick={() => { signOut('已退出审核。'); void signOutReviewer(token).catch(() => undefined); }}
            >
              退出审核
            </Button>
          </div>
          <ul className="flex flex-col gap-4">
            {posts.map((post) => {
              const href = sourceLink(post.source_url);
              const expired = post.deadline < today;
              return (
                <li key={post.id} className={`${panel} flex min-w-0 flex-col gap-3 text-body-regular break-words text-text-primary`}>
                  <div>
                    <h3 className="text-headline-semibold">{post.advisor_name}</h3>
                    <p className="text-text-secondary">{post.affiliation}</p>
                  </div>
                  <p>{post.field} · {post.admission_year} 级 · 招 {post.quota} 名 · {post.deadline} 截止</p>
                  <p className="whitespace-pre-wrap">{post.description}</p>
                  <p className="flex flex-wrap gap-3 text-text-secondary">
                    <span className="break-all">{post.contact_email}</span>
                    {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">核验来源</a> : <span className="text-text-error-primary">来源链接无效</span>}
                    {expired && <span className="text-text-error-primary">已过报名截止日期</span>}
                  </p>
                  <div className="flex gap-2 border-t border-separator-border pt-3">
                    <Button size="small" disabled={busy || expired || !href} onClick={() => void decide(post, true)}>通过并发布</Button>
                    <ModalTrigger>
                      <Button variant="danger" size="small" disabled={busy}>拒绝</Button>
                      <AlertDialog title="拒绝这条投稿？" description={`${post.advisor_name}，${post.affiliation}`} confirmLabel="拒绝" cancelLabel="取消" onConfirm={() => decide(post, false)} />
                    </ModalTrigger>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Providers>
  );
}
