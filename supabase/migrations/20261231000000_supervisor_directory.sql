begin;

-- 保留旧版公开查询，便于静态网页和数据库分别更新。每次只返回一页完整投稿。
create index supervisor_posts_recent on supervisor_moderation.posts (reviewed_at desc, id)
  where status = 'approved';

create function public.search_supervisor_posts(
  p_query text, p_field text, p_year integer, p_within integer,
  p_sort text, p_page integer, p_saved uuid[]
)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with params as (
    select (now() at time zone 'Asia/Shanghai')::date as today,
      regexp_split_to_array(lower(btrim(left(coalesce(p_query, ''), 120))), '[[:space:]]+') as words
  ), active as (
    select id, admission_year, field, deadline, quota, reviewed_at
    from supervisor_moderation.posts, params
    where status = 'approved' and deadline >= params.today
  ), matches as (
    select a.*
    from active a cross join params
    where (p_field is null or a.field = p_field)
      and (p_year is null or a.admission_year = p_year)
      and (p_within is null or a.deadline - params.today <= p_within)
      and (p_saved is null or a.id = any(p_saved))
      and (coalesce(btrim(p_query), '') = '' or exists (
        select 1 from supervisor_moderation.posts p
        where p.id = a.id and not exists (
          select 1 from unnest(params.words) as term(word)
          where strpos(lower(concat_ws(' ', p.advisor_name, p.affiliation, p.field, p.description, p.admission_year)), term.word) = 0
        )
      ))
  ), totals as (
    select count(*) as total, coalesce(sum(quota), 0) as quota,
      least(greatest(1, p_page), greatest(1, (count(*) + 11) / 12)) as page
    from matches
  ), selected as (
    select id, row_number() over (
      order by case when p_sort = 'deadline' then deadline end,
        case when p_sort = 'quota' then quota end desc, reviewed_at desc, id
    ) as position
    from matches
    order by position
    limit 12 offset (select (page - 1) * 12 from totals)
  )
  select jsonb_build_object(
    'page', page, 'total', total, 'quota', quota,
    'years', array(select distinct admission_year from active order by admission_year desc),
    'fields', array(select distinct field from active order by field),
    'items', coalesce((
      select jsonb_agg(to_jsonb(d) order by s.position)
      from selected s join supervisor_moderation.post_details d using (id)
    ), '[]'::jsonb)
  ) from totals;
$$;

revoke execute on function public.search_supervisor_posts(text, text, integer, integer, text, integer, uuid[]) from public;
grant execute on function public.search_supervisor_posts(text, text, integer, integer, text, integer, uuid[]) to anon, authenticated;
commit;
