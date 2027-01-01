-- Hidden Creek gazebo ordering. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Guests never reach the database themselves: the website's server calls the guest functions.
-- Staff sign in, and only people listed in the staff table can see or change anything.

create table public.gazebos (
  id int primary key,
  name text not null,
  code text not null unique          -- the secret part of the QR link
);
create table public.staff (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null
);
create table public.visits (         -- one group at one gazebo, from first order to paid bill
  id bigint generated always as identity primary key,
  gazebo_id int not null references public.gazebos,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by text
);
create unique index one_open_visit on public.visits (gazebo_id) where closed_at is null;
create table public.orders (
  id bigint generated always as identity primary key,
  ref uuid not null unique,          -- made by the guest's phone, so a retry never orders twice
  visit_id bigint not null references public.visits,
  gazebo_id int not null references public.gazebos,
  items jsonb not null,
  note text not null default '',
  total int not null check (total > 0),
  status text not null default 'new' check (status in ('new','accepted','on_the_way','delivered','cancelled')),
  staff_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_visit on public.orders (visit_id);
create table public.calls (
  id bigint generated always as identity primary key,
  gazebo_id int not null references public.gazebos,
  kind text not null check (kind in ('waiter','bill')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  done_by text
);
create unique index one_open_call on public.calls (gazebo_id, kind) where done_at is null;
create table public.sold_out (item_key text primary key);

insert into public.gazebos (id, name, code)
select id, name, id || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
from (values
  (1, 'Pu''ngu''nguet'),
  (2, 'Sunset Pavilion'),
  (3, 'Asis'),
  (4, 'Savanah Life'),
  (5, 'Waterfalls'),
  (6, 'River Rock'),
  (7, 'Aqua Vista'),
  (8, 'Hideaway'),
  (9, 'Serenity Point'),
  (10, 'Chinchila'),
  (11, 'Lamayat')
) as g (id, name);

-- ---------- who is staff ----------
create function public.staff_name() returns text
language sql stable security definer set search_path = '' as
$$ select name from public.staff where user_id = (select auth.uid()) $$;

-- ---------- guest functions (server only) ----------
create function public.guest_state(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'gazebo', g.name,
    'soldOut', (select coalesce(jsonb_agg(item_key), '[]') from public.sold_out),
    'calls', (select coalesce(jsonb_agg(kind), '[]') from public.calls where gazebo_id = g.id and done_at is null),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'ref', o.ref, 'items', o.items, 'note', o.note, 'total', o.total,
        'status', o.status, 'staff', o.staff_name, 'at', o.created_at) order by o.id), '[]')
      from public.orders o join public.visits v on v.id = o.visit_id
      where v.gazebo_id = g.id and v.closed_at is null))
  from public.gazebos g where g.code = p_code
$$;

create function public.place_order(p_code text, p_ref uuid, p_items jsonb, p_note text, p_total int) returns text
language plpgsql security definer set search_path = '' as $$
declare g int; v bigint; gone text;
begin
  -- the lock makes orders and bill closing for one gazebo take turns
  select id into g from public.gazebos where code = p_code for update;
  if g is null then return 'bad_code'; end if;
  if exists (select 1 from public.orders where ref = p_ref) then return 'ok'; end if;
  if (select count(*) from public.orders where gazebo_id = g and status = 'new') >= 5 then return 'too_many'; end if;
  select s.item_key into gone from public.sold_out s
    join jsonb_array_elements(p_items) i on i->>'key' = s.item_key limit 1;
  if gone is not null then return 'sold_out'; end if;
  select id into v from public.visits where gazebo_id = g and closed_at is null;
  if v is null then insert into public.visits (gazebo_id) values (g) returning id into v; end if;
  insert into public.orders (ref, visit_id, gazebo_id, items, note, total)
    values (p_ref, v, g, p_items, p_note, p_total);
  return 'ok';
end $$;

create function public.call_staff(p_code text, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare g int;
begin
  select id into g from public.gazebos where code = p_code;
  if g is null then return 'bad_code'; end if;
  insert into public.calls (gazebo_id, kind) values (g, p_kind) on conflict do nothing;
  return 'ok';
end $$;

-- ---------- staff functions ----------
-- Moves an order only if it is still where the waiter saw it, so two waiters cannot both take it.
create function public.move_order(p_id bigint, p_from text, p_to text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me text := public.staff_name();
begin
  if me is null then raise exception 'not staff'; end if;
  if (p_from, p_to) not in (('new','accepted'),('accepted','on_the_way'),('on_the_way','delivered'),
                            ('new','cancelled'),('accepted','cancelled'),('on_the_way','cancelled')) then
    raise exception 'bad step';
  end if;
  update public.orders set status = p_to, updated_at = now(),
    staff_name = case when p_from = 'new' then me else staff_name end
  where id = p_id and status = p_from;
  return found;
end $$;

create function public.finish_call(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me text := public.staff_name();
begin
  if me is null then raise exception 'not staff'; end if;
  update public.calls set done_at = now(), done_by = me where id = p_id and done_at is null;
end $$;

create function public.close_bill(p_gazebo int) returns text
language plpgsql security definer set search_path = '' as $$
declare me text := public.staff_name();
begin
  if me is null then raise exception 'not staff'; end if;
  perform 1 from public.gazebos where id = p_gazebo for update;
  if exists (select 1 from public.orders o join public.visits v on v.id = o.visit_id
             where v.gazebo_id = p_gazebo and v.closed_at is null
               and o.status in ('new','accepted','on_the_way')) then
    return 'open_orders';
  end if;
  update public.visits set closed_at = now(), closed_by = me where gazebo_id = p_gazebo and closed_at is null;
  update public.calls set done_at = now(), done_by = me where gazebo_id = p_gazebo and done_at is null;
  return 'ok';
end $$;

create function public.set_sold_out(p_key text, p_out boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.staff_name() is null then raise exception 'not staff'; end if;
  if p_out then insert into public.sold_out values (p_key) on conflict do nothing;
  else delete from public.sold_out where item_key = p_key; end if;
end $$;

-- ---------- permissions ----------
alter table public.gazebos  enable row level security;
alter table public.staff    enable row level security;
alter table public.visits   enable row level security;
alter table public.orders   enable row level security;
alter table public.calls    enable row level security;
alter table public.sold_out enable row level security;
revoke all on public.gazebos, public.staff, public.visits, public.orders, public.calls, public.sold_out from anon, authenticated;
grant select on public.gazebos, public.visits, public.orders, public.calls, public.sold_out to authenticated;
create policy staff_read on public.gazebos  for select to authenticated using ((select public.staff_name()) is not null);
create policy staff_read on public.visits   for select to authenticated using ((select public.staff_name()) is not null);
create policy staff_read on public.orders   for select to authenticated using ((select public.staff_name()) is not null);
create policy staff_read on public.calls    for select to authenticated using ((select public.staff_name()) is not null);
create policy staff_read on public.sold_out for select to authenticated using ((select public.staff_name()) is not null);

revoke execute on function public.guest_state(text), public.place_order(text,uuid,jsonb,text,int), public.call_staff(text,text),
  public.staff_name(), public.move_order(bigint,text,text), public.finish_call(bigint), public.close_bill(int),
  public.set_sold_out(text,boolean) from public, anon, authenticated;
grant execute on function public.guest_state(text), public.place_order(text,uuid,jsonb,text,int), public.call_staff(text,text) to service_role;
grant execute on function public.staff_name(), public.move_order(bigint,text,text), public.finish_call(bigint),
  public.close_bill(int), public.set_sold_out(text,boolean) to authenticated;

-- ---------- live updates for the staff board ----------
alter publication supabase_realtime add table public.orders, public.calls, public.visits, public.sold_out;
