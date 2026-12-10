"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { MenuItem } from "@/lib/types";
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
  category: "Main Menu",
  price: "",
  image_url: "",
  is_available: true,
  display_order: "0",
};

export function AdminDashboard({ email }: Props) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [modalOpen, setModalOpen] = useState(false);
  const [menuUrl, setMenuUrl] = useState("");
  const modalRef = useRef<HTMLDivElement>(null);

  async function loadItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true });
    if (error) setNotice(error.message);
    else setItems((data as MenuItem[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    setMenuUrl(window.location.origin);
    void loadItems();
    // load once when the dashboard mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => ["All", ...Array.from(new Set(items.map((item) => item.category || "Menu"))).sort()], [items]);
  const filteredItems = useMemo(() => items.filter((item) => {
    const matchesSearch = `${item.name} ${item.description ?? ""} ${item.category}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filter === "All" || item.category === filter;
    return matchesSearch && matchesCategory;
  }), [items, search, filter]);
  const availableCount = items.filter((item) => item.is_available).length;
  const categoryCount = new Set(items.map((item) => item.category)).size;

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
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

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0) {
      setNotice("Enter a valid price of zero or more.");
      return;
    }
    setSaving(true);
    setNotice("");
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category.trim() || "Menu",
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
    await loadItems();
  }

  async function toggleAvailability(item: MenuItem) {
    const { error } = await supabase.from("menu_items").update({ is_available: !item.is_available, updated_at: new Date().toISOString() }).eq("id", item.id);
    if (error) setNotice(error.message);
    else {
      setNotice(`${item.name} ${item.is_available ? "hidden from" : "shown on"} the public menu.`);
      await loadItems();
    }
  }

  async function deleteItem(item: MenuItem) {
    if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
    const { error } = await supabase.from("menu_items").delete().eq("id", item.id);
    if (error) setNotice(error.message);
    else {
      setNotice(`${item.name} deleted.`);
      await loadItems();
    }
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
    URL.revokeObjectURL(url);
  }

  return (
    <main className="admin-page">
      <aside className="admin-sidebar">
        <a className="admin-logo" href="/admin"><span className="brand-mark small">Q</span><span>QR MENU <b>ADMIN</b></span></a>
        <div className="sidebar-label">WORKSPACE</div>
        <a className="sidebar-link selected" href="/admin"><span>▦</span> Menu manager</a>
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
          <div className="welcome-line"><div><h2>Your menu, your prices.</h2><p>Keep your digital menu accurate and up to date.</p></div><button className="button button-primary" type="button" onClick={openAdd}>＋ Add menu item</button></div>

          {notice && <div className="notice notice-info" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}>×</button></div>}

          <div className="stat-grid">
            <article className="stat-card"><span className="stat-icon">☷</span><span className="stat-label">Total menu items</span><strong>{items.length}</strong><small>Items saved in your menu</small></article>
            <article className="stat-card"><span className="stat-icon green">●</span><span className="stat-label">Visible to customers</span><strong>{availableCount}</strong><small>Currently shown on QR menu</small></article>
            <article className="stat-card"><span className="stat-icon gold">◫</span><span className="stat-label">Categories</span><strong>{categoryCount}</strong><small>Menu groupings</small></article>
          </div>

          <div className="admin-columns">
            <section className="panel menu-panel">
              <div className="panel-heading"><div><h3>Menu items</h3><p>Manage names, descriptions, availability, and prices.</p></div><span className="count-pill">{filteredItems.length} items</span></div>
              <div className="table-tools"><div className="search-box"><span>⌕</span><input aria-label="Search menu" placeholder="Search menu items…" value={search} onChange={(event) => setSearch(event.target.value)} /></div><select aria-label="Filter by category" value={filter} onChange={(event) => setFilter(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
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
              <button className="button button-primary button-full" type="button" onClick={downloadQr} disabled={!menuUrl}>↓ Download QR code</button>
              <p className="qr-note">Print and place the QR code on your tables, counter, or menu signage.</p>
            </aside>
          </div>
          <p className="admin-footnote">Changes are saved directly to Supabase. Hidden items do not appear on the public menu.</p>
        </div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === modalRef.current) setModalOpen(false); }} ref={modalRef}>
          <section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="item-modal-title">
            <div className="modal-heading"><div><span className="eyebrow">MENU EDITOR</span><h2 id="item-modal-title">{editing ? "Edit menu item" : "Add menu item"}</h2><p>Enter the details customers will see.</p></div><button className="modal-close" type="button" onClick={() => setModalOpen(false)} aria-label="Close">×</button></div>
            <form className="item-form" onSubmit={saveItem}>
              <label>Item name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Chicken Inasal" required maxLength={100} /></label>
              <label>Description <span className="optional">(optional)</span><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A short description of this dish" rows={3} maxLength={500} /></label>
              <div className="form-two-col"><label>Category<input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="e.g. Main Course" required maxLength={60} /></label><label>Price (₱)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="0.00" required /></label></div>
              <label>Image URL <span className="optional">(optional)</span><input type="url" value={form.image_url} onChange={(event) => setForm({ ...form, image_url: event.target.value })} placeholder="https://example.com/dish.jpg" /></label>
              <div className="form-two-col"><label>Display order<input type="number" step="1" value={form.display_order} onChange={(event) => setForm({ ...form, display_order: event.target.value })} /></label><label className="availability-field"><span>Show on public menu</span><span className="toggle-line"><input type="checkbox" checked={form.is_available} onChange={(event) => setForm({ ...form, is_available: event.target.checked })} /><small>{form.is_available ? "Available" : "Hidden"}</small></span></label></div>
              <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add item"}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
