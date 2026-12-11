-- QR Menu Manager V2 database setup and safe upgrade.
-- Run the entire script in Supabase Dashboard > SQL Editor.
-- This script keeps the existing menu_items rows, including prices, intact.

create extension if not exists pgcrypto;

-- Existing menu table: retained for backwards compatibility with the live V1 app.
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text check (description is null or char_length(description) <= 500),
  category text not null default 'Main Menu' check (char_length(category) between 1 and 60),
  price numeric(10,2) not null default 0 check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- V2: categories are managed separately while menu_items.category remains text,
-- so existing item rows and the current public menu remain compatible.
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists menu_categories_name_lower_uidx
  on public.menu_categories (lower(name));

-- Backfill category names already in use by the current menu.
insert into public.menu_categories (name, display_order)
select distinct btrim(category), 0
from public.menu_items
where category is not null and btrim(category) <> ''
on conflict do nothing;

-- Ensure a starter category exists for a brand-new project.
insert into public.menu_categories (name, display_order)
select 'Main Menu', 0
where not exists (select 1 from public.menu_categories)
on conflict do nothing;

-- V2: one restaurant profile record. ID 1 is the single-restaurant setting row.
create table if not exists public.restaurant_settings (
  id integer primary key default 1 check (id = 1),
  restaurant_name text not null default 'Your Restaurant' check (char_length(restaurant_name) between 1 and 100),
  tagline text not null default 'Good food. Great moments.' check (char_length(tagline) <= 160),
  logo_url text,
  address text check (address is null or char_length(address) <= 200),
  phone text check (phone is null or char_length(phone) <= 40),
  menu_theme text not null default 'classic',
  updated_at timestamptz not null default now()
);

insert into public.restaurant_settings (id, restaurant_name, tagline)
values (1, 'Your Restaurant', 'Good food. Great moments.')
on conflict (id) do nothing;

-- V2.1: add selectable customer-facing menu themes to an existing V2 database.
-- Safe to rerun; existing restaurant settings and menu data are preserved.
alter table public.restaurant_settings
  add column if not exists menu_theme text not null default 'classic';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.restaurant_settings'::regclass
      and conname = 'restaurant_settings_menu_theme_check'
  ) then
    alter table public.restaurant_settings
      add constraint restaurant_settings_menu_theme_check
      check (menu_theme in ('classic', 'midnight', 'terracotta', 'minimal'));
  end if;
end $$;

create index if not exists menu_items_public_order_idx
  on public.menu_items (is_available, display_order, name);

create index if not exists menu_categories_display_order_idx
  on public.menu_categories (display_order, name);

alter table public.menu_items enable row level security;
alter table public.admin_users enable row level security;
alter table public.menu_categories enable row level security;
alter table public.restaurant_settings enable row level security;

-- Menu items: public visitors can only read available dishes.
drop policy if exists "Public can read available menu items" on public.menu_items;
create policy "Public can read available menu items"
  on public.menu_items for select
  to anon, authenticated
  using (is_available = true);

-- Approved administrators can read hidden items and manage every item.
drop policy if exists "Admins can read all menu items" on public.menu_items;
create policy "Admins can read all menu items"
  on public.menu_items for select
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

drop policy if exists "Admins can insert menu items" on public.menu_items;
create policy "Admins can insert menu items"
  on public.menu_items for insert
  to authenticated
  with check (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

drop policy if exists "Admins can update menu items" on public.menu_items;
create policy "Admins can update menu items"
  on public.menu_items for update
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

drop policy if exists "Admins can delete menu items" on public.menu_items;
create policy "Admins can delete menu items"
  on public.menu_items for delete
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

-- Admin allowlist: users can read their own record, but cannot self-register.
drop policy if exists "Users can read own admin record" on public.admin_users;
create policy "Users can read own admin record"
  on public.admin_users for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Categories are public-readable; only approved administrators may manage them.
drop policy if exists "Public can read menu categories" on public.menu_categories;
create policy "Public can read menu categories"
  on public.menu_categories for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can insert menu categories" on public.menu_categories;
create policy "Admins can insert menu categories"
  on public.menu_categories for insert
  to authenticated
  with check (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

drop policy if exists "Admins can update menu categories" on public.menu_categories;
create policy "Admins can update menu categories"
  on public.menu_categories for update
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

drop policy if exists "Admins can delete menu categories" on public.menu_categories;
create policy "Admins can delete menu categories"
  on public.menu_categories for delete
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

-- Restaurant profile: public-readable so the customer menu can display branding.
drop policy if exists "Public can read restaurant settings" on public.restaurant_settings;
create policy "Public can read restaurant settings"
  on public.restaurant_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can update restaurant settings" on public.restaurant_settings;
create policy "Admins can update restaurant settings"
  on public.restaurant_settings for update
  to authenticated
  using (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid())));

-- Supabase Storage: public reads for menu photos, admin-only writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view menu images" on storage.objects;
create policy "Public can view menu images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'menu-images');

drop policy if exists "Admins can upload menu images" on storage.objects;
create policy "Admins can upload menu images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'menu-images'
    and exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can update menu images" on storage.objects;
create policy "Admins can update menu images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'menu-images'
    and exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid()))
  )
  with check (
    bucket_id = 'menu-images'
    and exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid()))
  );

drop policy if exists "Admins can delete menu images" on storage.objects;
create policy "Admins can delete menu images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'menu-images'
    and exists (select 1 from public.admin_users where admin_users.user_id = (select auth.uid()))
  );

-- Explicit table grants complement row-level security policies.
grant select on public.menu_items to anon, authenticated;
grant insert, update, delete on public.menu_items to authenticated;
grant select on public.admin_users to authenticated;
grant select on public.menu_categories to anon, authenticated;
grant insert, update, delete on public.menu_categories to authenticated;
grant select on public.restaurant_settings to anon, authenticated;
grant update on public.restaurant_settings to authenticated;

-- Optional starter dishes. Uncomment these only if you want sample items.
-- insert into public.menu_items (name, description, category, price, display_order) values
-- ('Chicken Inasal', 'Grilled chicken marinated in our house blend.', 'Main Menu', 189.00, 1),
-- ('Pancit Canton', 'Stir-fried noodles with vegetables.', 'Main Menu', 145.00, 2),
-- ('Halo-Halo', 'A Filipino iced dessert with assorted toppings.', 'Desserts', 99.00, 3);
