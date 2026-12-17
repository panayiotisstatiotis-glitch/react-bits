-- Online withdrawals: the "Withdraw from contract here" form that EU and Cyprus law require of online shops since
-- 19 June 2026. Run once in the Supabase SQL Editor, after the earlier files. The website's server records each
-- statement with the time it arrived (the customer's proof); staff can read them (Table Editor → withdrawals).
create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  locale text not null check (locale in ('en', 'el', 'ru')),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 254),
  order_ref text not null check (char_length(order_ref) between 1 and 300),
  frames text not null default '' check (char_length(frames) <= 1000)
);
alter table public.withdrawals enable row level security;
create policy "Staff read withdrawals" on public.withdrawals for select to authenticated using (public.is_staff());
revoke all on public.withdrawals from anon, authenticated;
grant select on public.withdrawals to authenticated;

-- Records one statement and returns its id and time. Refuses ('too_many') a fourth from the same address within a
-- day, or a 21st in all, so the form can't be used to send mass email; customers can still cancel by email, post or
-- at the shop.
create function public.submit_withdrawal(p_locale text, p_name text, p_email text, p_order text, p_frames text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  w public.withdrawals;
begin
  perform pg_advisory_xact_lock(hashtext('public.withdrawals')); -- two at once can't both slip under a cap
  if (select count(*) from public.withdrawals x where lower(x.email) = lower(p_email) and x.created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.withdrawals x where x.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many';
  end if;
  insert into public.withdrawals (locale, name, email, order_ref, frames)
  values (p_locale, p_name, p_email, p_order, coalesce(p_frames, ''))
  returning * into w;
  return jsonb_build_object('id', w.id, 'created_at', w.created_at);
end
$$;

revoke execute on function public.submit_withdrawal(text, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_withdrawal(text, text, text, text, text) to service_role;
