export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  image_url: string | null;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type MenuCategory = {
  id: string;
  name: string;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type MenuTheme = "classic" | "midnight" | "terracotta" | "minimal";

export type RestaurantSettings = {
  id: number;
  restaurant_name: string;
  tagline: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  menu_theme: MenuTheme;
  updated_at: string;
};

export const peso = (amount: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));
