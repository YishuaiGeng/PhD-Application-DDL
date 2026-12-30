import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Input } from '@/components/base/input/input';
import { Textarea } from '@/components/base/textarea/textarea';
import { SITE } from '@/data/site';
import { sourceLink, SupervisorApiError, supervisorPostsEnabled, supervisorRpc, todayInShanghai } from '@/lib/supervisor-posts';
import { Providers } from './providers';

const errorMessage = ({ validationErrors }: { validationErrors: string[] }) => validationErrors.join(' ');
const integerBetween = (min: number, max: number) => (value: string) => {
  const number = Number(value);
  return !value || (Number.isInteger(number) && number >= min && number <= max) ? null : `请填写 ${min} 到 ${max} 之间的整数。`;
};

function failureText(error: unknown) {
  const code = error instanceof SupervisorApiError ? error.code : undefined;
  if (code === '22023') return '报名截止日期已过，请更新后重新提交。';
  if (code === '23514') return '请检查填写内容、联系邮箱和招生来源链接。';
  return '提交暂未确认，请重试。';
}

export function SupervisorSubmit() {
  const [status, setStatus] = useState(supervisorPostsEnabled ? '' : '投稿服务尚未开通。');
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);
  // 内容未改动时重试沿用同一编号，避免重复投稿。
  const submissionId = useRef<string>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (name: string) => String(values.get(name) ?? '').trim();
    submissionId.current ??= crypto.randomUUID();
    setBusy(true);
    setStatus('正在提交…');
    try {
      await supervisorRpc<void>('submit_supervisor_post', {
        p_id: submissionId.current,
        p_advisor_name: value('advisor_name'),
        p_affiliation: value('affiliation'),
        p_field: value('field'),
        p_admission_year: Number(value('admission_year')),
        p_quota: Number(value('quota')),
        p_deadline: value('deadline'),
        p_contact_email: value('contact_email'),
        p_source_url: sourceLink(value('source_url')),
        p_description: value('description'),
      });
      submissionId.current = undefined;
      setFormKey((key) => key + 1);
      setStatus('已提交审核，通过后会公开显示在博导招生列表。');
    } catch (error) {
      setStatus(failureText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Providers>
      <form
        key={formKey}
        onSubmit={submit}
        onInput={() => { submissionId.current = undefined; }}
        className="w-full max-w-3xl rounded-3xl border border-border-button-default bg-background-primary-default p-5"
      >
        <fieldset disabled={busy || !supervisorPostsEnabled} className="grid gap-4 disabled:opacity-60 sm:grid-cols-2">
          <Input name="advisor_name" label="导师姓名" isRequired maxLength={60} errorMessage={errorMessage} />
          <Input name="affiliation" label="院校及学院 / 科研院所" isRequired maxLength={120} errorMessage={errorMessage} />
          <Input name="field" label="研究方向" isRequired maxLength={80} errorMessage={errorMessage} />
          <Input name="admission_year" label="招生年度" type="number" defaultValue={String(SITE.year)} isRequired validate={integerBetween(SITE.year, 2100)} errorMessage={errorMessage} />
          <Input name="quota" label="招生名额" type="number" isRequired validate={integerBetween(1, 99)} errorMessage={errorMessage} />
          <Input
            name="deadline"
            label="报名截止日期（北京时间）"
            type="date"
            isRequired
            validate={(value) => (value && value < todayInShanghai() ? '截止日期不能早于今天。' : null)}
            errorMessage={errorMessage}
          />
          <Input name="contact_email" label="公开联系邮箱" type="email" isRequired maxLength={254} errorMessage={errorMessage} className="sm:col-span-2" />
          <Input
            name="source_url"
            label="导师个人主页"
            hint="推荐填写院校官网上的导师主页。暂无主页时可填官方招生公告，审核通过后点击导师姓名将打开此链接。"
            type="url"
            placeholder="https://"
            isRequired
            maxLength={1000}
            validate={(value) => (value && !sourceLink(value) ? '请填写有效的 HTTP 或 HTTPS 链接。' : null)}
            errorMessage={errorMessage}
            className="sm:col-span-2"
          />
          <Textarea name="description" label="招生说明" placeholder="申请条件、课题方向和联系要求" isRequired maxLength={1500} showCount rows={5} className="sm:col-span-2" />
          <Checkbox isRequired className="sm:col-span-2">我有权发布上述信息，并同意审核通过后公开招生信息和联系邮箱。</Checkbox>
          <Button type="submit" disabled={busy || !supervisorPostsEnabled} className="justify-self-start">提交审核</Button>
        </fieldset>
        <p role="status" className="mt-4 text-body-regular text-text-secondary empty:hidden">{status}</p>
      </form>
    </Providers>
  );
}
