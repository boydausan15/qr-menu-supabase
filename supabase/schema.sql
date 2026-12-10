-- QR Menu Manager database schema
-- Run this in Supabase Dashboard > SQL Editor.

create extension if not exists pgcrypto;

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

create index if not exists menu_items_public_order_idx
  on public.menu_items (is_available, display_order, name);

alter table public.menu_items enable row level security;
alter table public.admin_users enable row level security;

-- Public visitors can only read items currently marked available.
drop policy if exists "Public can read available menu items" on public.menu_items;
create policy "Public can read available menu items"
  on public.menu_items for select
  to anon, authenticated
  using (is_available = true);

-- Approved administrators can also read hidden items in the admin dashboard.
drop policy if exists "Admins can read all menu items" on public.menu_items;
create policy "Admins can read all menu items"
  on public.menu_items for select
  to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins can insert menu items" on public.menu_items;
create policy "Admins can insert menu items"
  on public.menu_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins can update menu items" on public.menu_items;
create policy "Admins can update menu items"
  on public.menu_items for update
  to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );

drop policy if exists "Admins can delete menu items" on public.menu_items;
create policy "Admins can delete menu items"
  on public.menu_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );

-- An administrator may read their own allowlist record; users cannot add themselves.
drop policy if exists "Users can read own admin record" on public.admin_users;
create policy "Users can read own admin record"
  on public.admin_users for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Explicit grants complement the RLS policies.
grant select on public.menu_items to anon, authenticated;
grant insert, update, delete on public.menu_items to authenticated;
grant select on public.admin_users to authenticated;

-- Optional starter menu. Uncomment, or add/edit items in the admin dashboard.
-- insert into public.menu_items (name, description, category, price, display_order) values
-- ('Chicken Inasal', 'Grilled chicken marinated in our house blend.', 'Main Course', 189.00, 1),
-- ('Pancit Canton', 'Stir-fried noodles with vegetables.', 'Main Course', 145.00, 2),
-- ('Halo-Halo', 'A Filipino iced dessert with assorted toppings.', 'Desserts', 99.00, 3);
