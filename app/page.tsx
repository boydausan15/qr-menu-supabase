import { PublicMenu } from "@/components/public-menu";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MenuItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const restaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME || "Your Restaurant";
  const tagline = process.env.NEXT_PUBLIC_RESTAURANT_TAGLINE || "Good food. Great moments.";

  if (!isSupabaseConfigured()) {
    return (
      <main className="setup-screen">
        <div className="setup-card">
          <span className="eyebrow">QR MENU SETUP</span>
          <h1>Connect your Supabase project</h1>
          <p>Add your Supabase URL and publishable key to <code>.env.local</code>, then run the SQL in <code>supabase/schema.sql</code>.</p>
          <a className="button button-primary" href="/admin/login">Open admin login</a>
        </div>
      </main>
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("menu_items")
    .select("id,name,description,category,price,image_url,is_available,display_order,created_at,updated_at")
    .eq("is_available", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  return (
    <PublicMenu
      restaurantName={restaurantName}
      tagline={tagline}
      items={(error ? [] : (data as MenuItem[] | null)) ?? []}
      loadError={error?.message ?? null}
    />
  );
}
