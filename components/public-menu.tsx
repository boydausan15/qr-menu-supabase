"use client";

import { useMemo, useState } from "react";
import type { MenuCategory, MenuItem, MenuTheme } from "@/lib/types";
import { peso } from "@/lib/types";

type Props = {
  restaurantName: string;
  tagline: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  theme: MenuTheme;
  categories: MenuCategory[];
  items: MenuItem[];
  loadError: string | null;
};

export function PublicMenu({ restaurantName, tagline, logoUrl, address, phone, theme, categories, items, loadError }: Props) {
  const [activeCategory, setActiveCategory] = useState("All");
  const visibleCategoryNames = useMemo(() => {
    const used = new Set(items.map((item) => item.category));
    return categories
      .filter((category) => used.has(category.name))
      .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
      .map((category) => category.name);
  }, [categories, items]);
  const categoryNames = visibleCategoryNames.length
    ? visibleCategoryNames
    : Array.from(new Set(items.map((item) => item.category))).sort();
  const visibleItems = activeCategory === "All"
    ? items
    : items.filter((item) => item.category === activeCategory);

  return (
    <main className={`public-page theme-${theme}`}>
      <header className="public-header">
        {logoUrl ? (
          // Public restaurant logo is served from the public Supabase Storage bucket.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="brand-logo-image" src={logoUrl} alt={`${restaurantName} logo`} />
        ) : (
          <div className="brand-mark">{restaurantName.trim().charAt(0).toUpperCase() || "R"}</div>
        )}
        <div className="restaurant-heading">
          <span className="eyebrow">OUR DIGITAL MENU</span>
          <h1>{restaurantName}</h1>
          <p>{tagline}</p>
        </div>
        <span className="scan-pill"><span className="live-dot" /> MENU</span>
      </header>

      <section className="menu-intro">
        <span className="eyebrow">MADE FRESH, SERVED WITH CARE</span>
        <h2>What sounds good today?</h2>
        <p>Take a look at our menu and find your next favorite.</p>
      </section>

      {loadError ? (
        <div className="empty-state"><h3>Menu temporarily unavailable</h3><p>Please try again in a moment.</p></div>
      ) : items.length === 0 ? (
        <div className="empty-state"><div className="empty-icon">✳</div><h3>Our menu is being prepared</h3><p>Please check back soon.</p></div>
      ) : (
        <>
          <nav className="category-row" aria-label="Menu categories">
            <button type="button" className={`category-chip ${activeCategory === "All" ? "active" : ""}`} onClick={() => setActiveCategory("All")}>All</button>
            {categoryNames.map((category) => (
              <button
                type="button"
                className={`category-chip ${activeCategory === category ? "active" : ""}`}
                key={category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </nav>
          <section className="menu-grid" aria-live="polite">
            {visibleItems.map((item) => (
              <article className="menu-card" key={item.id}>
                {item.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="menu-card-image" src={item.image_url} alt={item.name} loading="lazy" />
                ) : (
                  <div className="menu-card-placeholder"><span>{item.name.charAt(0).toUpperCase()}</span></div>
                )}
                <div className="menu-card-content">
                  <div className="menu-item-topline">
                    <span className="menu-category-label">{item.category}</span>
                    <span className="menu-price">{peso(item.price)}</span>
                  </div>
                  <h3>{item.name}</h3>
                  {item.description && <p>{item.description}</p>}
                </div>
              </article>
            ))}
          </section>
        </>
      )}

      <footer className="public-footer">
        <div className="footer-rule" />
        <p>Thank you for dining with us.</p>
        {address && <span className="public-contact-line">{address}</span>}
        {phone && <span className="public-contact-line">{phone}</span>}
        <span>MENU PRICES ARE IN PHILIPPINE PESOS (₱)</span>
      </footer>
    </main>
  );
}
