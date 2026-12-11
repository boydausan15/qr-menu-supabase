import { PublicMenu } from "@/components/public-menu";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MenuCategory, MenuItem, RestaurantSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const envRestaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME || "Your Restaurant";
  const envTagline = process.env.NEXT_PUBLIC_RESTAURANT_TAGLINE || "Good food. Great moments.";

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
  const [itemsResult, categoriesResult, settingsResult] = await Promise.all([
    supabase
      .from("menu_items")
      .select("id,name,description,category,price,image_url,is_available,display_order,created_at,updated_at")
      .eq("is_available", true)
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("menu_categories").select("id,name,display_order,created_at,updated_at").order("display_order", { ascending: true }).order("name", { ascending: true }),
    supabase.from("restaurant_settings").select("id,restaurant_name,tagline,logo_url,address,phone,menu_theme,updated_at").eq("id", 1).maybeSingle(),
  ]);

  const items = ((itemsResult.error ? [] : itemsResult.data) ?? []) as MenuItem[];
  const dbCategories = (categoriesResult.error ? [] : categoriesResult.data) as MenuCategory[] | null;
  const categories = dbCategories?.length
    ? dbCategories
    : Array.from(new Set(items.map((item) => item.category))).sort().map((name, index) => ({
        id: name,
        name,
        display_order: index,
        created_at: "",
        updated_at: "",
      }));
  const settings = settingsResult.data as RestaurantSettings | null;

  return (
    <PublicMenu
      restaurantName={settings?.restaurant_name && settings.restaurant_name !== "Your Restaurant" ? settings.restaurant_name : envRestaurantName}
      tagline={settings?.tagline && settings.tagline !== "Good food. Great moments." ? settings.tagline : envTagline}
      logoUrl={settings?.logo_url ?? null}
      address={settings?.address ?? null}
      phone={settings?.phone ?? null}
      theme={settings?.menu_theme ?? "classic"}
      categories={categories}
      items={items}
      loadError={itemsResult.error?.message ?? null}
    />
  );
}
