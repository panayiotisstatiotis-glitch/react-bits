-- Phase 1: the frames, the staff list and the sales log.
-- Stock changes only through sell_in_store, cancel_sale and add_stock; reserving and releasing come with checkout in phase 3.

create table public.frames (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  model text not null,
  model_name text,
  color_code text not null,
  color_description text,
  size integer check (size > 0),
  price_eur numeric(10, 2) not null check (price_eur > 0),
  compare_at_price_eur numeric(10, 2) check (compare_at_price_eur > price_eur),
  stock integer not null default 1 check (stock >= 0),
  photo_urls text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (brand, model, color_code)
);

-- Who may use the admin panel. Having an account gives no rights: only a row here does.
create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null
);

-- One row per piece sold, online or at the counter, so two of the same frame are two rows.
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  frame_id uuid not null references public.frames (id) on delete restrict,
  channel text not null check (channel in ('online', 'store')),
  price_eur numeric(10, 2) not null check (price_eur >= 0),
  staff_user_id uuid references auth.users (id) on delete set null,
  customer_user_id uuid references auth.users (id) on delete set null,
  stripe_session_id text,
  status text not null check (status in ('pending', 'paid', 'expired', 'refunded', 'store', 'cancelled')),
  created_at timestamptz not null default now(),
  check ((channel = 'store') = (status in ('store', 'cancelled')))
);

alter table public.frames enable row level security;
alter table public.staff enable row level security;
alter table public.sales enable row level security;

-- Every staff rule asks this one question.
create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = (select auth.uid())) $$;

create policy "The public reads active frames" on public.frames
  for select to anon using (active);
create policy "Signed-in users read active frames, staff read all" on public.frames
  for select to authenticated using (active or (select public.is_staff()));
create policy "Staff read the staff list" on public.staff
  for select to authenticated using ((select public.is_staff()));
create policy "Staff read every sale, customers their own" on public.sales
  for select to authenticated using ((select public.is_staff()) or customer_user_id = (select auth.uid()));

-- Supabase gives the API roles every right on new tables; the policies above only filter rows, so take back the rest.
revoke all on public.frames, public.staff, public.sales from anon, authenticated;
grant select on public.frames to anon, authenticated;
grant select on public.staff, public.sales to authenticated;

-- Sold in store: one less in stock and a sale logged, in one step that only takes a frame that is there.
-- Returns the sale, or null when none is left (and then nothing changes).
create function public.sell_in_store(p_frame uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_price numeric;
  v_sale uuid;
begin
  if not public.is_staff() then
    raise exception 'Not on the staff list' using errcode = '42501';
  end if;
  update public.frames set stock = stock - 1 where id = p_frame and stock > 0 returning price_eur into v_price;
  if not found then
    return null;
  end if;
  insert into public.sales (frame_id, channel, price_eur, staff_user_id, status)
  values (p_frame, 'store', v_price, auth.uid(), 'store')
  returning id into v_sale;
  return v_sale;
end
$$;

-- Cancel sale: a store sale logged by mistake, or a customer who walked away. The frame goes back once:
-- a second cancel, or an online sale, returns false and changes nothing.
create function public.cancel_sale(p_sale uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_frame uuid;
begin
  if not public.is_staff() then
    raise exception 'Not on the staff list' using errcode = '42501';
  end if;
  update public.sales set status = 'cancelled' where id = p_sale and status = 'store' returning frame_id into v_frame;
  if not found then
    return false;
  end if;
  update public.frames set stock = stock + 1 where id = v_frame;
  return true;
end
$$;

-- Add stock: 1 to 100 at a time. Returns the new stock, or null when there is no such frame.
create function public.add_stock(p_frame uuid, p_quantity integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_stock integer;
begin
  if not public.is_staff() then
    raise exception 'Not on the staff list' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity not between 1 and 100 then
    raise exception 'Add 1 to 100 at a time' using errcode = '22023';
  end if;
  update public.frames set stock = stock + p_quantity where id = p_frame returning stock into v_stock;
  return v_stock;
end
$$;

-- The counter's list: every frame the caller may see, with the pieces held in open online checkouts
-- and when the first of those holds ends (Stripe closes a checkout after 30 minutes).
create function public.admin_frames()
returns table (
  id uuid, brand text, model text, model_name text, color_code text, color_description text, size integer,
  price_eur numeric, compare_at_price_eur numeric, stock integer, photo_urls text[], active boolean,
  held integer, held_until timestamptz
)
language sql stable set search_path = ''
as $$
  select f.id, f.brand, f.model, f.model_name, f.color_code, f.color_description, f.size, f.price_eur,
    f.compare_at_price_eur, f.stock, f.photo_urls, f.active, count(s.id)::integer, min(s.created_at) + interval '30 minutes'
  from public.frames f
  left join public.sales s on s.frame_id = f.id and s.status = 'pending'
  group by f.id
  order by f.brand, f.model, f.color_code
$$;

-- The sales log: newest first, all channels or one, with the frame and who logged it.
create function public.admin_sales(p_channel text default null)
returns table (
  id uuid, created_at timestamptz, channel text, status text, price_eur numeric,
  frame_id uuid, brand text, model text, color_code text, staff_name text
)
language sql stable set search_path = ''
as $$
  select s.id, s.created_at, s.channel, s.status, s.price_eur, f.id, f.brand, f.model, f.color_code, st.name
  from public.sales s
  join public.frames f on f.id = s.frame_id
  left join public.staff st on st.user_id = s.staff_user_id
  where p_channel is null or s.channel = p_channel
  order by s.created_at desc
  limit 500 -- shortcut: the newest 500 only; add paging when the log outgrows it
$$;

-- The signed-in user's name on the staff list, or null when they are not on it.
create function public.staff_name() returns text
language sql stable security definer set search_path = ''
as $$ select name from public.staff where user_id = (select auth.uid()) $$;

-- Functions run for anyone by default. These are for signed-in users; the staff check inside each decides the rest.
revoke execute on function public.is_staff(), public.sell_in_store(uuid), public.cancel_sale(uuid),
  public.add_stock(uuid, integer), public.admin_frames(), public.admin_sales(text), public.staff_name() from public, anon;
grant execute on function public.is_staff(), public.sell_in_store(uuid), public.cancel_sale(uuid),
  public.add_stock(uuid, integer), public.admin_frames(), public.admin_sales(text), public.staff_name() to authenticated;
