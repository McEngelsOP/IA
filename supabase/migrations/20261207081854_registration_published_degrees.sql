create or replace function public.registration_universities()
returns table(id text, name text, careers text[])
language sql stable security definer set search_path = ''
as $$
  select u.id, u.name,
    array(
      select c.career_name
      from public.custom_curricula c
      where c.institution_id = u.id and c.status = 'approved'
      union
      select latest.name from (
        select distinct on (v.career_key) v.catalog->>'nombre' as name
        from public.curriculum_versions v
        where v.institution_id=u.id and v.catalog is not null and v.published_at is not null
        order by v.career_key,v.published_at desc,v.version
      ) latest
      order by 1
    ) as careers
  from public.universities u
  where u.status = 'approved'
  order by u.name;
$$;

revoke all on function public.registration_universities() from public;
grant execute on function public.registration_universities() to anon, authenticated;

notify pgrst,'reload schema';
