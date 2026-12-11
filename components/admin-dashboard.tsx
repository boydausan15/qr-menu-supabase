"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { MenuCategory, MenuItem, MenuTheme, RestaurantSettings } from "@/lib/types";
import { peso } from "@/lib/types";

type Props = { email: string };
type ItemForm = {
  name: string;
  description: string;
  category: string;
  price: string;
  image_url: string;
  is_available: boolean;
  display_order: string;
};

const emptyForm: ItemForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  image_url: "",
  is_available: true,
  display_order: "0",
};

const defaultRestaurant: RestaurantSettings = {
  id: 1,
  restaurant_name: process.env.NEXT_PUBLIC_RESTAURANT_NAME || "Your Restaurant",
  tagline: process.env.NEXT_PUBLIC_RESTAURANT_TAGLINE || "Good food. Great moments.",
  logo_url: null,
  address: "",
  phone: "",
  menu_theme: "classic",
  updated_at: "",
};

const IMAGE_BUCKET = "menu-images";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function AdminDashboard({ email }: Props) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [restaurant, setRestaurant] = useState<RestaurantSettings>(defaultRestaurant);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingBranding, setSavingBranding] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<"item" | "logo" | null>(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [modalOpen, setModalOpen] = useState(false);
  const [menuUrl, setMenuUrl] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryOrder, setCategoryOrder] = useState("0");
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const itemImageInput = useRef<HTMLInputElement>(null);
  const logoImageInput = useRef<HTMLInputElement>(null);

  async function loadData() {
    setLoading(true);
    const [itemsResult, categoriesResult, settingsResult] = await Promise.all([
      supabase.from("menu_items").select("*").order("display_order", { ascending: true }).order("name", { ascending: true }),
      supabase.from("menu_categories").select("*").order("display_order", { ascending: true }).order("name", { ascending: true }),
      supabase.from("restaurant_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

    if (itemsResult.error) {
      setNotice(itemsResult.error.message);
    } else {
      const loadedItems = (itemsResult.data as MenuItem[]) ?? [];
      setItems(loadedItems);
      if (categoriesResult.error) {
        setNotice(`Menu loaded, but categories could not be loaded: ${categoriesResult.error.message}`);
        setCategories(Array.from(new Set(loadedItems.map((item) => item.category))).sort().map((name, index) => ({
          id: name,
          name,
          display_order: index,
          created_at: "",
          updated_at: "",
        })));
      } else {
        setCategories((categoriesResult.data as MenuCategory[]) ?? []);
      }
    }

    if (settingsResult.data) {
      const loadedSettings = settingsResult.data as RestaurantSettings;
      setRestaurant({
        ...loadedSettings,
        restaurant_name: loadedSettings.restaurant_name === "Your Restaurant" ? defaultRestaurant.restaurant_name : loadedSettings.restaurant_name,
        tagline: loadedSettings.tagline === "Good food. Great moments." ? defaultRestaurant.tagline : loadedSettings.tagline,
        menu_theme: loadedSettings.menu_theme ?? "classic",
      });
    } else if (settingsResult.error) setNotice(`Menu loaded, but restaurant profile could not be loaded: ${settingsResult.error.message}`);
    setLoading(false);
  }

  useEffect(() => {
    setMenuUrl(window.location.origin);
    void loadData();
    // Load once when the dashboard mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categoryOptions = useMemo(() => categories.map((category) => category.name), [categories]);
  const filterOptions = ["All", ...categoryOptions];
  const filteredItems = useMemo(() => items.filter((item) => {
    const matchesSearch = `${item.name} ${item.description ?? ""} ${item.category}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filter === "All" || item.category === filter;
    return matchesSearch && matchesCategory;
  }), [items, search, filter]);
  const availableCount = items.filter((item) => item.is_available).length;
  const categoryCount = categories.length;

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyForm, category: categories[0]?.name ?? "" });
    setModalOpen(true);
    setNotice("");
  }

  function openEdit(item: MenuItem) {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description ?? "",
      category: item.category,
      price: String(item.price),
      image_url: item.image_url ?? "",
      is_available: item.is_available,
      display_order: String(item.display_order),
    });
    setModalOpen(true);
    setNotice("");
  }

  async function uploadImage(file: File | undefined, target: "item" | "logo") {
    if (!file) return;
    if (!file.type.startsWith("image/") || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setNotice("Choose a JPG, PNG, WEBP, or GIF image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setNotice("Image is too large. Please choose a file up to 5 MB.");
      return;
    }

    setUploadingTarget(target);
    setNotice("");
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const folder = target === "logo" ? "branding" : "items";
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    const { data, error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
    setUploadingTarget(null);

    if (error) {
      setNotice(`Image upload failed: ${error.message}. Check that the V2 Supabase SQL has been run.`);
      return;
    }

    const publicUrl = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(data.path).data.publicUrl;
    if (target === "item") setForm((current) => ({ ...current, image_url: publicUrl }));
    else setRestaurant((current) => ({ ...current, logo_url: publicUrl }));
    setNotice(target === "logo" ? "Logo uploaded. Save the restaurant profile to publish it." : "Food image uploaded. Save the menu item to publish it.");
  }

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) {
      setNotice("Enter a valid price of zero or more.");
      return;
    }
    if (!form.category || !categories.some((category) => category.name === form.category)) {
      setNotice("Choose a category first. You can create categories in Category management below.");
      return;
    }

    setSaving(true);
    setNotice("");
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category,
      price,
      image_url: form.image_url.trim() || null,
      is_available: form.is_available,
      display_order: Number.parseInt(form.display_order, 10) || 0,
      updated_at: new Date().toISOString(),
    };
    const result = editing
      ? await supabase.from("menu_items").update(payload).eq("id", editing.id)
      : await supabase.from("menu_items").insert(payload);
    setSaving(false);
    if (result.error) {
      setNotice(result.error.message);
      return;
    }
    setModalOpen(false);
    setNotice(editing ? "Menu item updated." : "Menu item added.");
    await loadData();
  }

  async function toggleAvailability(item: MenuItem) {
    const { error } = await supabase.from("menu_items").update({ is_available: !item.is_available, updated_at: new Date().toISOString() }).eq("id", item.id);
    if (error) setNotice(error.message);
    else {
      setNotice(`${item.name} ${item.is_available ? "hidden from" : "shown on"} the public menu.`);
      await loadData();
    }
  }

  async function deleteItem(item: MenuItem) {
    if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
    const { error } = await supabase.from("menu_items").delete().eq("id", item.id);
    if (error) setNotice(error.message);
    else {
      setNotice(`${item.name} deleted.`);
      await loadData();
    }
  }

  function startEditCategory(category: MenuCategory) {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryOrder(String(category.display_order));
  }

  function resetCategoryForm() {
    setEditingCategory(null);
    setCategoryName("");
    setCategoryOrder(String(categories.length));
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name || name.length > 60) {
      setNotice("Category name must contain 1 to 60 characters.");
      return;
    }
    if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase() && category.id !== editingCategory?.id)) {
      setNotice("A category with that name already exists.");
      return;
    }

    const displayOrder = Number.parseInt(categoryOrder, 10) || 0;
    setSaving(true);
    setNotice("");
    if (editingCategory) {
      const oldName = editingCategory.name;
      const { error: categoryError } = await supabase
        .from("menu_categories")
        .update({ name, display_order: displayOrder, updated_at: new Date().toISOString() })
        .eq("id", editingCategory.id);
      if (categoryError) {
        setSaving(false);
        setNotice(categoryError.message);
        return;
      }
      if (name !== oldName) {
        const { error: itemError } = await supabase
          .from("menu_items")
          .update({ category: name, updated_at: new Date().toISOString() })
          .eq("category", oldName);
        if (itemError) {
          await supabase.from("menu_categories").update({ name: oldName }).eq("id", editingCategory.id);
          setSaving(false);
          setNotice(`Category rename was rolled back because menu items could not be updated: ${itemError.message}`);
          return;
        }
        if (filter === oldName) setFilter(name);
      }
      setNotice("Category updated.");
    } else {
      const { error } = await supabase.from("menu_categories").insert({ name, display_order: displayOrder });
      if (error) {
        setSaving(false);
        setNotice(error.message);
        return;
      }
      setNotice("Category added.");
    }
    setSaving(false);
    resetCategoryForm();
    await loadData();
  }

  async function deleteCategory(category: MenuCategory) {
    const assignedItems = items.filter((item) => item.category === category.name);
    if (assignedItems.length > 0) {
      setNotice(`Cannot delete “${category.name}” yet. Move or delete its ${assignedItems.length} menu item(s) first.`);
      return;
    }
    if (!window.confirm(`Delete category “${category.name}”?`)) return;
    const { error } = await supabase.from("menu_categories").delete().eq("id", category.id);
    if (error) setNotice(error.message);
    else {
      setNotice(`${category.name} category deleted.`);
      if (filter === category.name) setFilter("All");
      await loadData();
    }
  }

  async function saveMenuTheme() {
    setSavingTheme(true);
    setNotice("");
    const { error } = await supabase
      .from("restaurant_settings")
      .update({ menu_theme: restaurant.menu_theme, updated_at: new Date().toISOString() })
      .eq("id", 1);
    setSavingTheme(false);
    if (error) {
      setNotice(`Could not save menu design: ${error.message}`);
      return;
    }
    setNotice("Menu design saved. Refresh the public menu to see the new appearance.");
  }

  async function saveBranding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!restaurant.restaurant_name.trim()) {
      setNotice("Restaurant name is required.");
      return;
    }
    setSavingBranding(true);
    const { data, error } = await supabase
      .from("restaurant_settings")
      .update({
        restaurant_name: restaurant.restaurant_name.trim(),
        tagline: restaurant.tagline.trim(),
        logo_url: restaurant.logo_url || null,
        address: restaurant.address?.trim() || null,
        phone: restaurant.phone?.trim() || null,
        menu_theme: restaurant.menu_theme,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .select()
      .single();
    setSavingBranding(false);
    if (error) {
      setNotice(`Could not save restaurant profile: ${error.message}`);
      return;
    }
    setRestaurant(data as RestaurantSettings);
    setNotice("Restaurant profile saved. Refresh the public menu to see the new branding.");
  }

  function downloadQr() {
    const svg = document.getElementById("public-menu-qr");
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "restaurant-menu-qr.svg";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="admin-page">
      <aside className="admin-sidebar">
        <a className="admin-logo" href="/admin"><span className="brand-mark small">Q</span><span>QR MENU <b>ADMIN</b></span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <a className="sidebar-link selected" href="/admin"><span>▦</span> Menu manager</a>
        <a className="sidebar-link" href="#menu-design"><span>▧</span> Menu design</a>
        <a className="sidebar-link" href="#category-management"><span>◫</span> Categories</a>
        <a className="sidebar-link" href="#restaurant-profile"><span>⚙</span> Restaurant profile</a>
        <a className="sidebar-link" href="/" target="_blank" rel="noreferrer"><span>↗</span> View public menu</a>
        <div className="sidebar-bottom">
          <div className="user-mini"><div className="avatar">{email.charAt(0).toUpperCase()}</div><div><strong>Administrator</strong><small>{email}</small></div></div>
          <form action="/admin/logout" method="post"><button className="sidebar-link signout" type="submit"><span>↪</span> Sign out</button></form>
        </div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar">
          <div><span className="eyebrow">RESTAURANT WORKSPACE</span><h1>Menu manager</h1></div>
          <a className="button button-secondary top-view" href="/" target="_blank" rel="noreferrer">View menu ↗</a>
        </header>

        <div className="admin-content">
          <div className="welcome-line"><div><h2>Your menu, your prices.</h2><p>Manage dishes, food photos, categories, and restaurant details.</p></div><button className="button button-primary" type="button" onClick={openAdd} disabled={categories.length === 0}>＋ Add menu item</button></div>

          {notice && <div className="notice notice-info" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}>×</button></div>}

          <div className="stat-grid">
            <article className="stat-card"><span className="stat-icon">☷</span><span className="stat-label">Total menu items</span><strong>{items.length}</strong><small>Items saved in your menu</small></article>
            <article className="stat-card"><span className="stat-icon green">●</span><span className="stat-label">Visible to customers</span><strong>{availableCount}</strong><small>Currently shown on QR menu</small></article>
            <article className="stat-card"><span className="stat-icon gold">◫</span><span className="stat-label">Categories</span><strong>{categoryCount}</strong><small>Menu groupings</small></article>
          </div>

          <div className="admin-columns">
            <section className="panel menu-panel">
              <div className="panel-heading"><div><h3>Menu items</h3><p>Manage names, descriptions, availability, images, and prices.</p></div><span className="count-pill">{filteredItems.length} items</span></div>
              <div className="table-tools"><div className="search-box"><span>⌕</span><input aria-label="Search menu" placeholder="Search menu items…" value={search} onChange={(event) => setSearch(event.target.value)} /></div><select aria-label="Filter by category" value={filter} onChange={(event) => setFilter(event.target.value)}>{filterOptions.map((category) => <option key={category}>{category}</option>)}</select></div>
              {loading ? <div className="table-empty">Loading menu items…</div> : filteredItems.length === 0 ? <div className="table-empty"><strong>No menu items found</strong><span>Add your first item to get started.</span></div> : (
                <div className="table-wrap"><table className="items-table"><thead><tr><th>ITEM</th><th>CATEGORY</th><th>PRICE</th><th>STATUS</th><th className="actions-head">ACTIONS</th></tr></thead><tbody>
                  {filteredItems.map((item) => <tr key={item.id}>
                    <td><div className="item-cell"><div className="item-thumb">{item.image_url ? <img src={item.image_url} alt="" /> : item.name.charAt(0).toUpperCase()}</div><div><strong>{item.name}</strong><small>{item.description || "No description"}</small></div></div></td>
                    <td><span className="category-tag">{item.category}</span></td>
                    <td className="price-cell">{peso(item.price)}</td>
                    <td><button type="button" className={`status-pill ${item.is_available ? "is-active" : "is-hidden"}`} onClick={() => void toggleAvailability(item)}>{item.is_available ? "● Available" : "○ Hidden"}</button></td>
                    <td><div className="action-buttons"><button type="button" className="icon-button" title="Edit item" onClick={() => openEdit(item)}>✎</button><button type="button" className="icon-button danger" title="Delete item" onClick={() => void deleteItem(item)}>⌫</button></div></td>
                  </tr>)}
                </tbody></table></div>
              )}
            </section>

            <aside className="panel qr-panel">
              <div className="panel-heading"><div><h3>Your menu QR code</h3><p>Customers scan this code to open your menu.</p></div></div>
              <div className="qr-display"><div className="qr-paper">{menuUrl && <QRCodeSVG id="public-menu-qr" value={menuUrl} size={184} level="H" includeMargin />}</div></div>
              <div className="qr-url">{menuUrl || "Your deployed menu URL"}</div>
              <button className="button button-primary button-full" type="button" onClick={downloadQr} disabled={!menuUrl}>↓ Download QR code (SVG)</button>
              <button className="button button-secondary button-full qr-print-button" type="button" onClick={() => window.print()} disabled={!menuUrl}>▣ Print table QR sign</button>
              <p className="qr-note">Download the SVG or print a ready-to-use table sign.</p>
            </aside>
          </div>

          <section className="panel v2-panel" id="menu-design">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">CUSTOMER EXPERIENCE</span>
                <h3>Menu design</h3>
                <p>Choose the look customers see when they scan your QR code. Your menu items and prices stay the same.</p>
              </div>
              <span className="count-pill">{restaurant.menu_theme === "classic" ? "Garden Classic" : restaurant.menu_theme === "midnight" ? "Midnight Luxe" : restaurant.menu_theme === "terracotta" ? "Warm Bistro" : "Clean Minimal"}</span>
            </div>
            <div className="theme-picker-grid">
              {([
                { id: "classic", name: "Garden Classic", detail: "Fresh green · Cream · Elegant serif" },
                { id: "midnight", name: "Midnight Luxe", detail: "Charcoal · Warm gold · Premium" },
                { id: "terracotta", name: "Warm Bistro", detail: "Soft cream · Terracotta · Cozy" },
                { id: "minimal", name: "Clean Minimal", detail: "Pure white · Ink · Modern" },
              ] as const).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`theme-option ${restaurant.menu_theme === theme.id ? "is-selected" : ""}`}
                  aria-pressed={restaurant.menu_theme === theme.id}
                  onClick={() => setRestaurant((current) => ({ ...current, menu_theme: theme.id as MenuTheme }))}
                >
                  <span className={`theme-preview theme-preview-${theme.id}`} aria-hidden="true">
                    <span className="theme-preview-top"><i /><i /><i /></span>
                    <span className="theme-preview-heading" />
                    <span className="theme-preview-subheading" />
                    <span className="theme-preview-pills"><i /><i /><i /></span>
                    <span className="theme-preview-dish"><i /><span><b /><small /></span><em /></span>
                    <span className="theme-preview-dish second"><i /><span><b /><small /></span><em /></span>
                  </span>
                  <span className="theme-option-copy"><strong>{theme.name}</strong><small>{theme.detail}</small></span>
                  <span className="theme-option-check">{restaurant.menu_theme === theme.id ? "✓ Selected" : "Select design"}</span>
                </button>
              ))}
            </div>
            <div className="theme-save-row">
              <p>Preview your selected style on the public menu before printing your QR code.</p>
              <div>
                <a className="button button-secondary" href="/" target="_blank" rel="noreferrer">Preview menu ↗</a>
                <button className="button button-primary" type="button" onClick={() => void saveMenuTheme()} disabled={savingTheme}>{savingTheme ? "Saving…" : "Save menu design"}</button>
              </div>
            </div>
          </section>

          <section className="panel v2-panel" id="category-management">
            <div className="panel-heading"><div><span className="eyebrow">MENU ORGANIZATION</span><h3>Category management</h3><p>Create, rename, reorder, and remove your menu categories.</p></div><span className="count-pill">{categories.length} categories</span></div>
            <form className="category-edit-form" onSubmit={saveCategory}>
              <label>Category name<input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Beverages" required maxLength={60} /></label>
              <label className="category-order-field">Display order<input type="number" step="1" value={categoryOrder} onChange={(event) => setCategoryOrder(event.target.value)} /></label>
              <div className="category-form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editingCategory ? "Save category" : "＋ Add category"}</button>{editingCategory && <button className="button button-secondary" type="button" onClick={resetCategoryForm}>Cancel</button>}</div>
            </form>
            {categories.length === 0 ? <div className="table-empty compact-empty">Create your first category before adding menu items.</div> : (
              <div className="category-list">
                {categories.map((category) => {
                  const assignedCount = items.filter((item) => item.category === category.name).length;
                  return <div className="category-list-row" key={category.id}>
                    <div><strong>{category.name}</strong><small>{assignedCount} menu item{assignedCount === 1 ? "" : "s"} · Order {category.display_order}</small></div>
                    <div className="action-buttons"><button type="button" className="icon-button" title={`Edit ${category.name}`} onClick={() => startEditCategory(category)}>✎</button><button type="button" className="icon-button danger" title={`Delete ${category.name}`} onClick={() => void deleteCategory(category)}>⌫</button></div>
                  </div>;
                })}
              </div>
            )}
          </section>

          <section className="panel v2-panel" id="restaurant-profile">
            <div className="panel-heading"><div><span className="eyebrow">YOUR BRAND</span><h3>Restaurant profile</h3><p>These details appear on your public QR menu and printed QR sign.</p></div></div>
            <form className="branding-form" onSubmit={saveBranding}>
              <div className="branding-logo-column">
                <div className="branding-logo-preview">
                  {restaurant.logo_url ? <img src={restaurant.logo_url} alt="Restaurant logo preview" /> : <span>{restaurant.restaurant_name.charAt(0).toUpperCase() || "R"}</span>}
                </div>
                <input ref={logoImageInput} className="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => void uploadImage(event.target.files?.[0], "logo")} />
                <button className="button button-secondary" type="button" onClick={() => logoImageInput.current?.click()} disabled={uploadingTarget !== null}>{uploadingTarget === "logo" ? "Uploading…" : "↑ Upload logo"}</button>
                {restaurant.logo_url && <button className="text-button" type="button" onClick={() => setRestaurant((current) => ({ ...current, logo_url: null }))}>Remove logo</button>}
                <small>JPG, PNG, WEBP or GIF · up to 5 MB</small>
              </div>
              <div className="branding-fields">
                <label>Restaurant name<input value={restaurant.restaurant_name} onChange={(event) => setRestaurant({ ...restaurant, restaurant_name: event.target.value })} required maxLength={100} /></label>
                <label>Tagline<input value={restaurant.tagline} onChange={(event) => setRestaurant({ ...restaurant, tagline: event.target.value })} maxLength={160} placeholder="Good food. Great moments." /></label>
                <label>Address <span className="optional">(optional)</span><input value={restaurant.address ?? ""} onChange={(event) => setRestaurant({ ...restaurant, address: event.target.value })} maxLength={200} placeholder="Restaurant address" /></label>
                <label>Contact number <span className="optional">(optional)</span><input value={restaurant.phone ?? ""} onChange={(event) => setRestaurant({ ...restaurant, phone: event.target.value })} maxLength={40} placeholder="e.g. 09XX XXX XXXX" /></label>
                <div className="branding-save-row"><button className="button button-primary" type="submit" disabled={savingBranding}>{savingBranding ? "Saving…" : "Save restaurant profile"}</button></div>
              </div>
            </form>
          </section>

          <p className="admin-footnote">Changes are saved directly to Supabase. Hidden items do not appear on the public menu. Images are stored in Supabase Storage.</p>
        </div>
      </section>

      <section className="qr-print-sheet" aria-hidden="true">
        <div className="qr-print-brand">
          {restaurant.logo_url && <img src={restaurant.logo_url} alt="" />}
          <div><span className="eyebrow">WELCOME</span><h1>{restaurant.restaurant_name}</h1><p>{restaurant.tagline}</p></div>
        </div>
        <div className="qr-print-main">
          <QRCodeSVG id="print-menu-qr" value={menuUrl || "https://example.com"} size={330} level="H" includeMargin />
          <h2>Scan to view our menu</h2>
          <p>Point your phone camera at the QR code.</p>
        </div>
        <div className="qr-print-footer">{restaurant.address && <span>{restaurant.address}</span>}{restaurant.phone && <span>{restaurant.phone}</span>}<small>{menuUrl}</small></div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === modalRef.current) setModalOpen(false); }} ref={modalRef}>
          <section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="item-modal-title">
            <div className="modal-heading"><div><span className="eyebrow">MENU EDITOR</span><h2 id="item-modal-title">{editing ? "Edit menu item" : "Add menu item"}</h2><p>Enter the details customers will see.</p></div><button className="modal-close" type="button" onClick={() => setModalOpen(false)} aria-label="Close">×</button></div>
            <form className="item-form" onSubmit={saveItem}>
              <label>Item name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Chicken Inasal" required maxLength={100} /></label>
              <label>Description <span className="optional">(optional)</span><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A short description of this dish" rows={3} maxLength={500} /></label>
              <div className="form-two-col"><label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required><option value="">Choose category</option>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select></label><label>Price (₱)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="0.00" required /></label></div>
              <div className="image-upload-field">
                <div className="image-upload-heading"><span>Food photo <span className="optional">(optional)</span></span><button className="text-button" type="button" onClick={() => itemImageInput.current?.click()} disabled={uploadingTarget !== null}>{uploadingTarget === "item" ? "Uploading…" : "↑ Upload image"}</button></div>
                <input ref={itemImageInput} className="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => void uploadImage(event.target.files?.[0], "item")} />
                <input type="url" aria-label="Image URL" value={form.image_url} onChange={(event) => setForm({ ...form, image_url: event.target.value })} placeholder="Or paste a public image URL" />
                {form.image_url && <div className="form-image-preview"><img src={form.image_url} alt="Menu item preview" /><button className="text-button" type="button" onClick={() => setForm({ ...form, image_url: "" })}>Remove image</button></div>}
                <small className="field-help">Upload JPG, PNG, WEBP or GIF images up to 5 MB. Uploaded images are saved to Supabase Storage.</small>
              </div>
              <div className="form-two-col"><label>Display order<input type="number" step="1" value={form.display_order} onChange={(event) => setForm({ ...form, display_order: event.target.value })} /></label><label className="availability-field"><span>Show on public menu</span><span className="toggle-line"><input type="checkbox" checked={form.is_available} onChange={(event) => setForm({ ...form, is_available: event.target.checked })} /><small>{form.is_available ? "Available" : "Hidden"}</small></span></label></div>
              <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" type="submit" disabled={saving || uploadingTarget !== null}>{saving ? "Saving…" : editing ? "Save changes" : "Add item"}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
