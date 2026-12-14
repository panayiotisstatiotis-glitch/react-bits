-- Phase 3: paying online. Opening checkout holds the basket's frames; Stripe's answer settles the hold.
-- Run once in the Supabase SQL Editor, after the Phase 1 file. The checkout functions are for the website's
-- server only (it calls them with the secret key); Mark refunded is for staff.

-- The pieces of one basket share a checkout id, which travels on the Stripe session (client_reference_id).
-- oversold: paid after its hold had been let go and the frame sold meanwhile; the shop has to refund or find one.
alter table public.sales add column checkout_id uuid;
alter table public.sales add column oversold boolean not null default false;
create index sales_checkout_idx on public.sales (checkout_id) where checkout_id is not null;

-- Stripe events being handled or handled, so the same event twice changes nothing the second time.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- Puts pieces back into stock, one array entry per piece. Frames are locked in id order, as checkout_hold
-- locks them, so two of these never wait on each other in a circle.
create function public.restock(p_frames uuid[]) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
begin
  for r in select f, count(*)::integer as n from unnest(p_frames) as f group by f order by f loop
    update public.frames set stock = stock + r.n where id = r.f;
  end loop;
  return coalesce(array_length(p_frames, 1), 0);
end
$$;

-- Holds whose checkout is long over go back into stock: Stripe closes a session after 30 minutes, and 5 more
-- allow for its last word to arrive. The server runs this before each checkout, so nothing needs a schedule.
create function public.release_stale_holds() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_frames uuid[];
begin
  with gone as (
    update public.sales set status = 'expired'
    where status = 'pending' and created_at < now() - interval '35 minutes'
    returning frame_id
  )
  select coalesce(array_agg(frame_id), '{}') into v_frames from gone;
  return public.restock(v_frames);
end
$$;

-- Opening checkout: holds every piece of the basket, all or none, at the price in this table.
-- p_items: [{ "brand", "model", "color_code", "quantity" }]. Returns { checkout_id, lines: [{ brand, model,
-- model_name, color_code, quantity, price_eur }] }, or { short: [{ brand, model, color_code, left }] } naming
-- every frame without enough left (no longer sold or not on the list counts as none), with nothing held.
create function public.checkout_hold(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_checkout uuid := gen_random_uuid();
  v_want jsonb;
  v_short jsonb;
  v_lines jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'The basket is empty' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e -> 'quantity') is distinct from 'number'
      or (e ->> 'quantity')::numeric not between 1 and 1000 or (e ->> 'quantity')::numeric % 1 <> 0
  ) then
    raise exception 'Each quantity must be a whole number from 1 up' using errcode = '22023';
  end if;
  -- One line per frame, adding up a frame that appears twice.
  select jsonb_agg(jsonb_build_object('brand', brand, 'model', model, 'color_code', color_code, 'quantity', quantity))
  into v_want
  from (
    select i.brand, i.model, i.color_code, sum(i.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as i (brand text, model text, color_code text, quantity integer)
    group by 1, 2, 3
  ) w;
  -- Lock the frames in id order: a second checkout for the same frames waits here, then counts what is left.
  perform 1 from public.frames f
  join jsonb_to_recordset(v_want) as w (brand text, model text, color_code text, quantity integer)
    on (f.brand, f.model, f.color_code) = (w.brand, w.model, w.color_code)
  order by f.id
  for update of f;
  select jsonb_agg(jsonb_build_object('brand', w.brand, 'model', w.model, 'color_code', w.color_code,
    'left', case when f.active then f.stock else 0 end) order by w.brand, w.model, w.color_code)
  into v_short
  from jsonb_to_recordset(v_want) as w (brand text, model text, color_code text, quantity integer)
  left join public.frames f on (f.brand, f.model, f.color_code) = (w.brand, w.model, w.color_code)
  where f.id is null or not f.active or f.stock < w.quantity;
  if v_short is not null then
    return jsonb_build_object('short', v_short);
  end if;
  update public.frames f set stock = f.stock - w.quantity
  from jsonb_to_recordset(v_want) as w (brand text, model text, color_code text, quantity integer)
  where (f.brand, f.model, f.color_code) = (w.brand, w.model, w.color_code);
  insert into public.sales (frame_id, channel, price_eur, status, checkout_id)
  select f.id, 'online', f.price_eur, 'pending', v_checkout
  from jsonb_to_recordset(v_want) as w (brand text, model text, color_code text, quantity integer)
  join public.frames f on (f.brand, f.model, f.color_code) = (w.brand, w.model, w.color_code)
  cross join generate_series(1, w.quantity);
  select jsonb_agg(jsonb_build_object('brand', f.brand, 'model', f.model, 'model_name', f.model_name,
    'color_code', f.color_code, 'quantity', w.quantity, 'price_eur', f.price_eur) order by f.brand, f.model, f.color_code)
  into v_lines
  from jsonb_to_recordset(v_want) as w (brand text, model text, color_code text, quantity integer)
  join public.frames f on (f.brand, f.model, f.color_code) = (w.brand, w.model, w.color_code);
  return jsonb_build_object('checkout_id', v_checkout, 'lines', v_lines);
end
$$;

-- Stripe closed the session unpaid, or it could not be opened: the held pieces go back into stock, once.
create function public.checkout_expire(p_checkout uuid, p_session text default null) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_frames uuid[];
begin
  with gone as (
    update public.sales set status = 'expired', stripe_session_id = coalesce(p_session, stripe_session_id)
    where checkout_id = p_checkout and status = 'pending'
    returning frame_id
  )
  select coalesce(array_agg(frame_id), '{}') into v_frames from gone;
  return public.restock(v_frames);
end
$$;

-- Stripe says the checkout is paid: its held pieces become paid sales, once. A piece whose hold had already been
-- let go is taken from stock again, or, with none left, is paid and marked oversold. Asked again, it changes
-- nothing and returns the same order: { lines: [{ brand, model, model_name, color_code, quantity, price_eur }],
-- oversold: [{ brand, model, color_code }] }, so a failed order email can be sent on Stripe's retry.
create function public.checkout_paid(p_checkout uuid, p_session text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  v_took boolean;
  v_lines jsonb;
  v_oversold jsonb;
begin
  for r in
    select s.id, s.status, s.frame_id from public.sales s
    where s.checkout_id = p_checkout and s.status in ('pending', 'expired')
    order by s.frame_id, s.id
    for update
  loop
    v_took := true;
    if r.status = 'expired' then
      update public.frames set stock = stock - 1 where id = r.frame_id and stock > 0;
      v_took := found;
    end if;
    update public.sales set status = 'paid', stripe_session_id = p_session, oversold = not v_took where id = r.id;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('brand', brand, 'model', model, 'model_name', model_name,
    'color_code', color_code, 'quantity', n, 'price_eur', price_eur) order by brand, model, color_code), '[]')
  into v_lines
  from (
    select f.brand, f.model, f.model_name, f.color_code, s.price_eur, count(*)::integer as n
    from public.sales s join public.frames f on f.id = s.frame_id
    where s.checkout_id = p_checkout and s.status = 'paid'
    group by f.brand, f.model, f.model_name, f.color_code, s.price_eur
  ) x;
  select coalesce(jsonb_agg(distinct jsonb_build_object('brand', f.brand, 'model', f.model, 'color_code', f.color_code)), '[]')
  into v_oversold
  from public.sales s join public.frames f on f.id = s.frame_id
  where s.checkout_id = p_checkout and s.status = 'paid' and s.oversold;
  return jsonb_build_object('lines', v_lines, 'oversold', v_oversold);
end
$$;

-- The webhook claims an event before handling it; true the first time only. A failure lets it go, so Stripe's
-- retry is handled.
create function public.stripe_event_claim(p_id text, p_type text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.stripe_events (id, type) values (p_id, p_type) on conflict (id) do nothing;
  return found;
end
$$;

create function public.stripe_event_unclaim(p_id text) returns void
language sql security definer set search_path = ''
as $$ delete from public.stripe_events where id = p_id $$;

-- Mark refunded: after refunding a frame in Stripe, staff mark that paid online sale. The frame goes back
-- into stock only with Add stock, when it is back in the shop. A second mark returns false.
create function public.mark_refunded(p_sale uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Not on the staff list' using errcode = '42501';
  end if;
  update public.sales set status = 'refunded' where id = p_sale and channel = 'online' and status = 'paid';
  return found;
end
$$;

revoke execute on function public.restock(uuid[]), public.release_stale_holds(), public.checkout_hold(jsonb),
  public.checkout_expire(uuid, text), public.checkout_paid(uuid, text), public.stripe_event_claim(text, text),
  public.stripe_event_unclaim(text), public.mark_refunded(uuid) from public, anon, authenticated, service_role;
grant execute on function public.release_stale_holds(), public.checkout_hold(jsonb), public.checkout_expire(uuid, text),
  public.checkout_paid(uuid, text), public.stripe_event_claim(text, text), public.stripe_event_unclaim(text) to service_role;
grant execute on function public.mark_refunded(uuid) to authenticated;
