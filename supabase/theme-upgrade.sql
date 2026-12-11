-- QR Menu Manager V2.1: selectable public menu designs.
-- Run this once in Supabase SQL Editor before deploying the matching source code.
-- It does not modify menu items, prices, categories, users, or restaurant profile details.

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
