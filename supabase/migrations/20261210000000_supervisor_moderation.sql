begin;

create schema supervisor_moderation;
revoke all on schema supervisor_moderation from public, anon, authenticated;

create table supervisor_moderation.reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table supervisor_moderation.posts (
  id uuid primary key,
  advisor_name text not null check (char_length(advisor_name) between 1 and 60),
  affiliation text not null check (char_length(affiliation) between 1 and 120),
  field text not null check (char_length(field) between 1 and 80),
  admission_year integer not null check (admission_year between 2000 and 2100),
  quota integer not null check (quota between 1 and 99),
  deadline date not null,
  contact_email text not null check (char_length(contact_email) <= 254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  source_url text not null check (char_length(source_url) <= 1000 and source_url ~ '^https?://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'),
  description text not null check (char_length(description) between 1 and 1500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);

alter table supervisor_moderation.reviewers enable row level security;
alter table supervisor_moderation.posts enable row level security;

create index supervisor_posts_queue on supervisor_moderation.posts (created_at, id) where status = 'pending';
create index supervisor_posts_active on supervisor_moderation.posts (deadline) where status = 'approved';

create view supervisor_moderation.post_details as
select id, advisor_name, affiliation, field, admission_year, quota, deadline,
       contact_email, source_url, description, created_at
from supervisor_moderation.posts;

create function public.submit_supervisor_post(
  p_id uuid, p_advisor_name text, p_affiliation text, p_field text, p_admission_year integer,
  p_quota integer, p_deadline date, p_contact_email text, p_source_url text, p_description text
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_deadline < (now() at time zone 'Asia/Shanghai')::date then
    raise exception 'Deadline has passed' using errcode = '22023';
  end if;

  insert into supervisor_moderation.posts (
    id, advisor_name, affiliation, field, admission_year, quota, deadline, contact_email, source_url, description
  ) values (
    p_id, btrim(p_advisor_name), btrim(p_affiliation), btrim(p_field), p_admission_year, p_quota,
    p_deadline, btrim(p_contact_email), btrim(p_source_url), btrim(p_description)
  ) on conflict (id) do nothing;
end;
$$;

create function public.list_approved_supervisor_posts()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(details) order by post.reviewed_at desc, post.id), '[]'::jsonb)
  from supervisor_moderation.posts as post
  join supervisor_moderation.post_details as details using (id)
  where post.status = 'approved' and post.deadline >= (now() at time zone 'Asia/Shanghai')::date;
$$;

create function public.list_pending_supervisor_posts()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from supervisor_moderation.reviewers where user_id = (select auth.uid())) then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;

  return (
    select coalesce(jsonb_agg(to_jsonb(details) order by details.created_at, details.id), '[]'::jsonb)
    from supervisor_moderation.post_details as details
    join supervisor_moderation.posts as post using (id)
    where post.status = 'pending'
  );
end;
$$;

create function public.review_supervisor_post(p_id uuid, p_approve boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  reviewer_id uuid := auth.uid();
  today date := (now() at time zone 'Asia/Shanghai')::date;
begin
  if not exists (select 1 from supervisor_moderation.reviewers where user_id = reviewer_id) then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;

  update supervisor_moderation.posts
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_by = reviewer_id,
      reviewed_at = now()
  where id = p_id and status = 'pending' and (not p_approve or deadline >= today);

  if found then
    return 'reviewed';
  end if;
  if p_approve and exists (select 1 from supervisor_moderation.posts where id = p_id and status = 'pending' and deadline < today) then
    return 'expired';
  end if;
  return 'unavailable';
end;
$$;

revoke execute on function public.submit_supervisor_post(uuid, text, text, text, integer, integer, date, text, text, text) from public, anon, authenticated;
revoke execute on function public.list_approved_supervisor_posts() from public, anon, authenticated;
revoke execute on function public.list_pending_supervisor_posts() from public, anon, authenticated;
revoke execute on function public.review_supervisor_post(uuid, boolean) from public, anon, authenticated;

grant execute on function public.submit_supervisor_post(uuid, text, text, text, integer, integer, date, text, text, text) to anon, authenticated;
grant execute on function public.list_approved_supervisor_posts() to anon, authenticated;
grant execute on function public.list_pending_supervisor_posts() to authenticated;
grant execute on function public.review_supervisor_post(uuid, boolean) to authenticated;

commit;
