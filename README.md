# QR Menu Manager V2

A focused, single-restaurant QR menu website. Customers scan one QR code and browse the live menu. An approved administrator can add/edit/hide/delete menu items, update prices, upload food photos, manage categories, maintain restaurant branding, and print a table-ready QR sign.

## V2 features

- Public, mobile-friendly QR menu at `/`
- Admin login at `/admin/login` using Supabase Auth
- Add, edit, delete, hide/show menu items and update prices
- Philippine peso price formatting
- Upload food photos directly to Supabase Storage (JPG, PNG, WEBP, GIF; maximum 5 MB)
- Keep using a public image URL if preferred
- Category management: add, rename, reorder, and delete categories
- Category rename automatically updates menu items using the old category name
- Restaurant profile: logo, restaurant name, tagline, address, and contact number
- Download the menu QR as SVG
- Print a ready-to-use A5 table QR sign
- Supabase Row Level Security: visitors can read public menu data; only allowlisted administrators can manage it
- Vercel deployment-ready

This is intentionally **not** an ordering, cashier/POS, payment, kitchen display, or multi-restaurant SaaS system.

## 1. Requirements

- Node.js 22 or a supported newer LTS release
- npm
- A Supabase project
- A GitHub account for source control
- A Vercel account for hosting

## 2. Upgrade an existing V1 deployment (recommended)

This V2 is designed to upgrade the live V1 QR Menu Manager without deleting existing menu items or prices.

1. Download/extract the V2 project and replace the source files in your local project folder. Keep your existing `.env.local` file.
2. In Supabase Dashboard, open **SQL Editor**.
3. Open `supabase/schema.sql` from this V2 package and run the entire script.
4. The script is idempotent: it creates the V2 tables, backfills categories from the category names already used by menu items, seeds the single restaurant settings row, and creates the public `menu-images` Storage bucket and access policies. It does not delete menu data or remove your existing administrator allowlist records.
5. Confirm your current Auth user UUID is still present in `public.admin_users`. You do not need to add it again if it is already there.
6. Continue with the GitHub and Vercel update instructions below.

**Important:** The project keeps `menu_items.category` as text for compatibility with the existing live menu. A separate `menu_categories` table now manages category names and ordering. Existing items and their prices remain in `menu_items`.

## 3. New installation from scratch

```bash
npm install
cp .env.example .env.local
```

Open `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
NEXT_PUBLIC_RESTAURANT_NAME=Your Restaurant
NEXT_PUBLIC_RESTAURANT_TAGLINE=Good food. Great moments.
```

Use the project URL and **publishable** key from the Supabase Project Connect/API Keys page. Do not put a `service_role` or secret key in a `NEXT_PUBLIC_` variable.

Run all of `supabase/schema.sql` in Supabase SQL Editor, then:

1. Open **Authentication → Users** and create an admin account with email and password.
2. Copy the new user's UUID.
3. Add the UUID to the administrator allowlist:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE')
on conflict (user_id) do nothing;
```

4. Keep public user registration disabled. Create administrator accounts manually and allowlist their UUIDs.
5. Start the app:

```bash
npm run dev
```

Open http://localhost:3000 and sign in at `/admin/login`.

## 4. Push updates to GitHub

If you already cloned or initialized your repository, copy the V2 source files over your current project folder, keep `.env.local` (it is ignored by Git), then run:

```bash
git status
git add .
git commit -m "Upgrade QR menu manager to V2"
git push origin main
```

Do not run `git init` again in an existing repository. Do not add `.env.local`, Supabase secret keys, or service-role keys to GitHub.

## 5. Deploy the update to Vercel

If your Vercel project is already connected to the GitHub repository, pushing to `main` automatically starts a new Production deployment.

Confirm these environment variables exist in Vercel Project Settings → Environment Variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_RESTAURANT_NAME`
- `NEXT_PUBLIC_RESTAURANT_TAGLINE`

After the deployment finishes, open `/admin/login`, sign in, and test image upload, category management, restaurant profile saving, and QR printing.

## 6. Using V2

### Upload a food photo

1. Open the admin dashboard and edit or add a menu item.
2. Select **Upload image** and choose a JPG, PNG, WEBP, or GIF file no larger than 5 MB.
3. Wait for the upload confirmation. The image URL is inserted into the form.
4. Save the menu item. The photo appears on the public menu after refresh.

You may also paste a publicly accessible image URL instead. Public images are stored in the Supabase `menu-images` bucket when uploaded through the dashboard.

### Manage categories

Use the Category management panel to add a category, edit its name/order, or delete it. Renaming a category also updates all menu items currently assigned to its old name. A category cannot be deleted while menu items still use it; move those items to another category first.

### Update restaurant branding

Use Restaurant profile to upload a logo, change the restaurant name/tagline, and add an address and contact number. Save the profile. These details appear on the public menu and printed QR sign. The profile is stored in `public.restaurant_settings`.

### Print a table QR sign

Use **Print table QR sign** in the QR panel. The browser print dialog opens with an A5 portrait sign. Choose a printer or **Save as PDF**. You can also download the QR itself as SVG for use in other print layouts.

## 7. Security and operational notes

- Never expose the Supabase service-role key in browser code or any `NEXT_PUBLIC_` variable.
- The `menu-images` bucket is public-read so customer browsers can display food photos and the restaurant logo. Only authenticated users listed in `public.admin_users` can upload, update, or delete objects in that bucket.
- Public visitors can read available menu items and category/profile data. They cannot edit menu items, categories, or restaurant settings.
- Keep public sign-ups disabled in Supabase Auth.
- Use HTTPS for your deployed site (Vercel provides HTTPS).
- Back up the Supabase database periodically.

## Troubleshooting

- **Public menu is empty:** confirm `menu_items` has rows with `is_available = true`.
- **Admin cannot access the dashboard:** confirm the signed-in Auth user's UUID exists in `public.admin_users`.
- **Admin cannot save:** confirm the administrator UUID is allowlisted and the V2 SQL completed successfully.
- **Image upload says bucket or policy missing:** run the updated `supabase/schema.sql` in the correct Supabase project and retry.
- **Image upload is rejected:** use JPG, PNG, WEBP, or GIF, and keep the file at or below 5 MB.
- **Category management cannot load:** check that `menu_categories` exists and that the V2 SQL completed successfully.
- **Restaurant profile will not save:** check that the single row with `id = 1` exists in `public.restaurant_settings`.
- **Vercel shows old code:** check the latest deployment and confirm the V2 commit was pushed to the connected repository's `main` branch.
- **QR code points to localhost:** open the admin dashboard on the deployed Vercel domain and download the QR again.

## Project structure

```text
app/
  admin/
    login/
    logout/
  globals.css
  layout.tsx
  page.tsx
components/
  admin-dashboard.tsx
  login-form.tsx
  public-menu.tsx
lib/
  supabase/
    client.ts
    config.ts
    server.ts
  types.ts
supabase/
  schema.sql
```


## V2.1: Selectable menu designs

The admin dashboard includes a **Menu design** section with four customer-facing styles: Garden Classic (the original look), Midnight Luxe, Warm Bistro, and Clean Minimal. Select a design and choose **Save menu design**. The selected theme is stored in `restaurant_settings.menu_theme`; menu items, categories, and prices are unchanged.

Before deploying this code to an existing V2 Supabase project, run `supabase/theme-upgrade.sql` in the Supabase SQL Editor. For a fresh database, the full `supabase/schema.sql` already includes the `menu_theme` column.
