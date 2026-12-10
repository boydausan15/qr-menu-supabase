# QR Menu Manager

A focused, single-restaurant QR menu website. Customers scan one QR code and browse the live menu. An approved administrator signs in to add, edit, hide/show, and delete menu items and update prices.

## Included

- Public, mobile-friendly QR menu at `/`
- Menu categories and item descriptions
- PHP-free full-stack setup: Next.js + TypeScript + Supabase
- Admin login at `/admin/login` using Supabase Auth
- Create, edit, delete, and show/hide menu items
- Philippine peso price formatting
- Optional item image URL
- QR code generator and SVG download in the dashboard
- Supabase Row Level Security: visitors can only read available items; approved administrators can manage the menu
- Vercel deployment-ready configuration

This is intentionally **not** an ordering, cashier/POS, payment, kitchen display, or multi-restaurant SaaS system.

## 1. Requirements

- Node.js 22 (or a supported newer LTS release)
- npm
- A Supabase project
- A GitHub account for source control
- A Vercel account for hosting

## 2. Run locally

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

Use the project URL and **publishable** key from the Supabase project Connect/API Keys page. Do not put a `service_role` or secret key in a `NEXT_PUBLIC_` variable.

Run the database SQL in the next section, then start the app:

```bash
npm run dev
```

Open http://localhost:3000.

## 3. Set up Supabase

1. Create a Supabase project.
2. In the Supabase Dashboard, open **SQL Editor**.
3. Copy and run all of `supabase/schema.sql`.
4. In **Authentication → Users**, create an admin user with an email and password. Do not enable public user registration for this private admin tool.
5. Copy the new user's UUID from the Users screen.
6. In SQL Editor, run this statement using that UUID:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE');
```

7. Visit `/admin/login`, sign in with that email and password, and confirm the dashboard opens.

Only users whose Auth UUID exists in `public.admin_users` can add, edit, hide, or delete menu items. Row Level Security is enforced by Supabase, not just by the user interface.

## 4. Push the project to GitHub

Extract this project folder, open a terminal in the folder, and run:

```bash
git init
git add .
git commit -m "Initial QR menu manager"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Create an empty repository on GitHub first. Do not commit `.env.local`; it is excluded by `.gitignore`.

## 5. Deploy to Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import the GitHub repository you created.
3. Keep the detected Next.js framework and root directory settings.
4. Add these Environment Variables in the Vercel project settings (Production, Preview, and Development as appropriate):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_RESTAURANT_NAME`
   - `NEXT_PUBLIC_RESTAURANT_TAGLINE`
5. Deploy.
6. Open the generated Vercel domain, then sign in at `/admin/login`.
7. The admin dashboard QR code points to the deployed site URL. Download the SVG and print it.

After changing environment variables, redeploy the Vercel project for the new values to take effect.

## 6. Add your menu

In the admin dashboard, select **Add menu item** and enter its name, description, category, price in Philippine pesos, optional image URL, display order, and availability. Use the edit icon to revise details or price. Use the status pill to hide/show an item. Hidden items are not returned to public visitors. Use the delete icon to permanently remove an item.

## 7. Security and operational notes

- Never expose the Supabase service-role key in browser code or in any `NEXT_PUBLIC_` variable.
- Keep public sign-ups disabled in Supabase Auth. Create administrator accounts manually and allowlist their UUIDs in `public.admin_users`.
- Use HTTPS for your deployed site (Vercel provides HTTPS).
- An image URL must be publicly accessible over HTTPS for customer browsers to display it.
- Back up the Supabase database periodically.

## Troubleshooting

- **Public page is empty:** confirm `menu_items` has data and each item has `is_available = true`.
- **Admin can sign in but cannot open dashboard:** confirm the signed-in Auth user's UUID exists in `public.admin_users`.
- **Admin cannot save:** confirm `supabase/schema.sql` ran successfully and the user is allowlisted.
- **QR code points to localhost:** open the admin dashboard on the deployed Vercel URL and download the QR again.
- **Environment variable errors:** confirm the variable names match `.env.example` exactly and redeploy Vercel.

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
