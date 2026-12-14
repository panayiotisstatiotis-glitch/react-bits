-- The sales log also says which online sales were paid after their hold had been let go, with no frame left
-- (sales.oversold), so the shop sees it there and not only in the order email: refund it, or find one.
-- Its columns change, so the function is made again, with the same rights.

drop function public.admin_sales(text);

create function public.admin_sales(p_channel text default null)
returns table (
  id uuid, created_at timestamptz, channel text, status text, price_eur numeric,
  frame_id uuid, brand text, model text, color_code text, staff_name text, oversold boolean
)
language sql stable set search_path = ''
as $$
  select s.id, s.created_at, s.channel, s.status, s.price_eur, f.id, f.brand, f.model, f.color_code, st.name, s.oversold
  from public.sales s
  join public.frames f on f.id = s.frame_id
  left join public.staff st on st.user_id = s.staff_user_id
  where p_channel is null or s.channel = p_channel
  order by s.created_at desc
  limit 500 -- shortcut: the newest 500 only; add paging when the log outgrows it
$$;

revoke execute on function public.admin_sales(text) from public, anon;
grant execute on function public.admin_sales(text) to authenticated;
