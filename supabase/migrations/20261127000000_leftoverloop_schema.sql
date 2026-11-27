-- ════════════════════════════════════════════════════════════════════════════
-- LeftoverLoop – database schema
-- Run once in the Supabase SQL editor (or `npx supabase db push`).
--
-- Security model: the website is a static site that talks to Supabase with the
-- public anon key. ALL authorization is enforced here, server-side, by Row
-- Level Security and SECURITY DEFINER functions that check public.is_admin().
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─── Admin users ────────────────────────────────────────────────────────────
-- A Supabase Auth user is an administrator only if a row exists here.
-- Rows can only be inserted from the SQL editor / service role (no policy
-- allows inserts from the website), so there is no public admin registration.
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

drop policy if exists "Admins can read admin list" on public.admin_users;
create policy "Admins can read admin list" on public.admin_users
  for select to authenticated using (public.is_admin());

-- ─── Outlets / campus locations ─────────────────────────────────────────────
create table if not exists public.outlets (
  id              uuid primary key default gen_random_uuid(),
  name            text not null unique check (char_length(btrim(name)) between 2 and 120),
  outlet_type     text not null default 'outlet'
                    check (outlet_type in ('mess', 'cafe', 'outlet', 'event', 'other')),
  campus_location text not null check (char_length(btrim(campus_location)) between 2 and 160),
  description     text check (description is null or char_length(description) <= 500),
  is_demo         boolean not null default false,
  created_at      timestamptz not null default now()
);
alter table public.outlets enable row level security;

drop policy if exists "Anyone can read outlets" on public.outlets;
create policy "Anyone can read outlets" on public.outlets
  for select to anon, authenticated using (true);

drop policy if exists "Admins manage outlets" on public.outlets;
create policy "Admins manage outlets" on public.outlets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ─── Food listings ──────────────────────────────────────────────────────────
create table if not exists public.food_listings (
  id                      uuid primary key default gen_random_uuid(),
  name                    text not null check (char_length(btrim(name)) between 2 and 120),
  description             text not null check (char_length(btrim(description)) between 5 and 2000),
  image_url               text check (image_url is null or image_url ~ '^https?://'),
  image_path              text,
  category                text not null check (category in
                            ('meals', 'snacks', 'bakery', 'beverages', 'desserts', 'fruits', 'other')),
  outlet_id               uuid not null references public.outlets (id) on delete restrict,
  campus_location         text not null check (char_length(btrim(campus_location)) between 2 and 160),
  collection_instructions text not null check (char_length(btrim(collection_instructions)) between 5 and 1000),
  initial_quantity        numeric(10, 2) not null check (initial_quantity > 0 and initial_quantity <= 100000),
  quantity_available      numeric(10, 2) not null check (quantity_available >= 0),
  quantity_unit           text not null check (quantity_unit in
                            ('portions', 'plates', 'pieces', 'boxes', 'packets', 'kg', 'litres')),
  weight_per_unit_kg      numeric(8, 3) check (weight_per_unit_kg is null or (weight_per_unit_kg > 0 and weight_per_unit_kg <= 50)),
  availability_type       text not null check (availability_type in ('free', 'discounted')),
  price                   numeric(10, 2) check (price is null or (price >= 0 and price <= 10000)),
  available_from          timestamptz not null default now(),
  collection_deadline     timestamptz not null,
  prepared_at             timestamptz,
  allergens               text check (allergens is null or char_length(allergens) <= 300),
  storage_instructions    text check (storage_instructions is null or char_length(storage_instructions) <= 500),
  status                  text not null default 'available' check (status in
                            ('available', 'running_low', 'fully_collected', 'expired')),
  is_published            boolean not null default true,
  is_demo                 boolean not null default false,
  created_by              uuid references auth.users (id) on delete set null default auth.uid(),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint price_matches_type check (
    (availability_type = 'free' and coalesce(price, 0) = 0) or
    (availability_type = 'discounted' and price is not null and price > 0)
  ),
  constraint deadline_after_start check (collection_deadline > available_from),
  constraint quantity_within_initial check (quantity_available <= initial_quantity)
);

create index if not exists food_listings_public_idx
  on public.food_listings (is_published, status, collection_deadline);
create index if not exists food_listings_outlet_idx on public.food_listings (outlet_id);

-- Status is derived automatically, so it is always consistent with the data:
--   no quantity left        → fully_collected
--   deadline passed         → expired
--   ≤ 25 % of initial left  → running_low
--   otherwise               → available
create or replace function public.food_listings_derive_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.availability_type = 'free' then
    new.price := null;
  end if;

  -- Admin topped up the quantity: raise the baseline instead of failing.
  if new.quantity_available > new.initial_quantity then
    new.initial_quantity := new.quantity_available;
  end if;

  if new.quantity_available <= 0 then
    new.status := 'fully_collected';
  elsif new.collection_deadline <= now() then
    new.status := 'expired';
  elsif new.quantity_available <= new.initial_quantity * 0.25 then
    new.status := 'running_low';
  else
    new.status := 'available';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists food_listings_status on public.food_listings;
create trigger food_listings_status
  before insert or update on public.food_listings
  for each row execute function public.food_listings_derive_status();

alter table public.food_listings enable row level security;

-- Students (anon) only see published listings whose availability has started.
-- Drafts and future listings are invisible to them at the database level.
drop policy if exists "Public can read published listings" on public.food_listings;
create policy "Public can read published listings" on public.food_listings
  for select to anon, authenticated
  using (is_published and available_from <= now());

drop policy if exists "Admins read all listings" on public.food_listings;
create policy "Admins read all listings" on public.food_listings
  for select to authenticated using (public.is_admin());

drop policy if exists "Admins insert listings" on public.food_listings;
create policy "Admins insert listings" on public.food_listings
  for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins update listings" on public.food_listings;
create policy "Admins update listings" on public.food_listings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete listings" on public.food_listings;
create policy "Admins delete listings" on public.food_listings
  for delete to authenticated using (public.is_admin());

-- ─── Food collection records ────────────────────────────────────────────────
-- One row each time food is handed out. Kept even if the listing is deleted
-- so impact statistics remain accurate.
create table if not exists public.collection_records (
  id                  uuid primary key default gen_random_uuid(),
  listing_id          uuid references public.food_listings (id) on delete set null,
  listing_name        text not null,
  outlet_id           uuid references public.outlets (id) on delete set null,
  quantity            numeric(10, 2) not null check (quantity > 0),
  quantity_unit       text not null,
  kg_collected        numeric(10, 3) not null default 0 check (kg_collected >= 0),
  portions_collected  numeric(10, 2) not null default 0 check (portions_collected >= 0),
  is_demo             boolean not null default false,
  note                text check (note is null or char_length(note) <= 300),
  recorded_by         uuid references auth.users (id) on delete set null default auth.uid(),
  collected_at        timestamptz not null default now()
);
create index if not exists collection_records_listing_idx on public.collection_records (listing_id);
alter table public.collection_records enable row level security;

drop policy if exists "Admins read collection records" on public.collection_records;
create policy "Admins read collection records" on public.collection_records
  for select to authenticated using (public.is_admin());
-- No insert/update/delete policies: records are only written through
-- public.log_collection(), which checks is_admin() itself.

-- Records that food was collected and decrements the remaining quantity,
-- atomically (row lock prevents double-counting).
create or replace function public.log_collection(
  p_listing_id uuid,
  p_quantity   numeric,
  p_note       text default null
)
returns public.food_listings
language plpgsql
security definer
set search_path = public
as $$
declare
  l public.food_listings;
  v_kg numeric;
  v_portions numeric;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can record collections' using errcode = '42501';
  end if;

  select * into l from public.food_listings where id = p_listing_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantity collected must be greater than zero' using errcode = '22023';
  end if;
  if p_quantity > l.quantity_available then
    raise exception 'Only % % remaining', l.quantity_available, l.quantity_unit using errcode = '22023';
  end if;

  if l.quantity_unit in ('kg', 'litres') then
    v_kg := p_quantity;              -- litres approximated as 1 kg/L
    v_portions := 0;
  else
    v_kg := p_quantity * coalesce(l.weight_per_unit_kg, 0);
    v_portions := p_quantity;
  end if;

  insert into public.collection_records
    (listing_id, listing_name, outlet_id, quantity, quantity_unit,
     kg_collected, portions_collected, is_demo, note)
  values
    (l.id, l.name, l.outlet_id, p_quantity, l.quantity_unit,
     v_kg, v_portions, l.is_demo, nullif(btrim(p_note), ''));

  update public.food_listings
     set quantity_available = quantity_available - p_quantity
   where id = l.id
  returning * into l;

  return l;
end;
$$;

revoke all on function public.log_collection(uuid, numeric, text) from public, anon;
grant execute on function public.log_collection(uuid, numeric, text) to authenticated;

-- ─── Automatic expiry ───────────────────────────────────────────────────────
-- Idempotent: only applies the deadline rule, so it is safe for anyone to
-- call. The website calls it on load, and pg_cron (below) runs it every
-- 5 minutes. Public queries also filter on the deadline, so expired food is
-- never shown as active even between runs.
create or replace function public.expire_listings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  update public.food_listings
     set status = 'expired'
   where status in ('available', 'running_low')
     and collection_deadline <= now();
  get diagnostics n = row_count;
  return n;
end;
$$;
grant execute on function public.expire_listings() to anon, authenticated;

-- ─── Impact statistics ──────────────────────────────────────────────────────
-- Computed live from real records (demo data excluded), never stored, so the
-- numbers on the website cannot drift from the data.
create or replace function public.get_impact_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'total_kg_rescued',       coalesce((select round(sum(kg_collected), 1) from collection_records where not is_demo), 0),
    'portions_redistributed', coalesce((select round(sum(portions_collected)) from collection_records where not is_demo), 0),
    'collection_count',       (select count(*) from collection_records where not is_demo),
    'total_listings',         (select count(*) from food_listings where is_published and not is_demo),
    'participating_outlets',  (select count(distinct x.outlet_id) from (
                                  select outlet_id from food_listings where is_published and not is_demo
                                  union
                                  select outlet_id from collection_records where not is_demo and outlet_id is not null) x),
    'active_listings',        (select count(*) from food_listings
                                where is_published and not is_demo
                                  and status in ('available', 'running_low')
                                  and collection_deadline > now() and available_from <= now()),
    'fully_collected_listings', (select count(*) from food_listings where is_published and not is_demo and status = 'fully_collected'),
    'expired_listings',       (select count(*) from food_listings where is_published and not is_demo
                                and (status = 'expired' or (status in ('available','running_low') and collection_deadline <= now()))),
    'demo_listings',          (select count(*) from food_listings where is_demo)
  );
$$;
grant execute on function public.get_impact_stats() to anon, authenticated;

-- A live view for SQL-editor reporting (admins / service role only).
create or replace view public.impact_statistics
with (security_invoker = true) as
  select o.id as outlet_id,
         o.name as outlet_name,
         count(c.id) as collections,
         coalesce(sum(c.kg_collected), 0) as kg_rescued,
         coalesce(sum(c.portions_collected), 0) as portions_redistributed
    from public.outlets o
    left join public.collection_records c on c.outlet_id = o.id and not c.is_demo
   group by o.id, o.name;

-- ─── Image storage ──────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food-images', 'food-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public bucket = images are readable by URL. Only admins may write.
drop policy if exists "Admins upload food images" on storage.objects;
create policy "Admins upload food images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'food-images' and public.is_admin());

drop policy if exists "Admins update food images" on storage.objects;
create policy "Admins update food images" on storage.objects
  for update to authenticated
  using (bucket_id = 'food-images' and public.is_admin());

drop policy if exists "Admins delete food images" on storage.objects;
create policy "Admins delete food images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'food-images' and public.is_admin());

-- ─── "What will happen if you eat our daily food?" rate limiting ────────────
-- Written only by Edge Functions using the service role. Stores a salted hash
-- of the requester's IP — never photos or raw IPs.
create table if not exists public.meme_usage (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  action     text not null check (action in ('transform', 'email')),
  created_at timestamptz not null default now()
);
create index if not exists meme_usage_lookup_idx on public.meme_usage (ip_hash, action, created_at);
alter table public.meme_usage enable row level security;
-- (no policies: inaccessible to anon/authenticated)

-- ─── Realtime: admin changes appear instantly on open public pages ─────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and tablename = 'food_listings') then
    alter publication supabase_realtime add table public.food_listings;
  end if;
end $$;

-- ─── Scheduled expiry with pg_cron (if available) ──────────────────────────
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'leftoverloop-expire-listings';
    perform cron.schedule('leftoverloop-expire-listings', '*/5 * * * *', 'select public.expire_listings();');
    perform cron.unschedule(jobid) from cron.job where jobname = 'leftoverloop-prune-meme-usage';
    perform cron.schedule('leftoverloop-prune-meme-usage', '17 3 * * *',
      $q$delete from public.meme_usage where created_at < now() - interval '2 days'$q$);
  end if;
exception when others then
  raise notice 'pg_cron not configured (%); expiry still runs on page load.', sqlerrm;
end $$;
