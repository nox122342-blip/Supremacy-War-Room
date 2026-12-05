alter table public.strategies
  add column map_plan_json jsonb;

alter table public.messages
  add column map_plan_json jsonb;

create or replace view public.strategy_feed
with (security_invoker = true)
as
select
  s.id,
  s.user_id,
  s.title,
  s.faction,
  s.theatre,
  s.category,
  s.phase,
  s.summary,
  s.steps_json,
  s.tags_json,
  s.rating,
  s.shares,
  s.created_at,
  u.username as author,
  (select count(*) from public.comments c where c.strategy_id = s.id) as comment_count,
  s.map_plan_json
from public.strategies s
join public.users u on u.id = s.user_id
where u.is_demo = false;
