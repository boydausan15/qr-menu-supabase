import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return <main className="setup-screen"><div className="setup-card"><h1>Supabase setup required</h1><p>Configure your environment variables and database before using the admin dashboard.</p><Link className="button button-primary" href="/admin/login">Go to login</Link></div></main>;
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: adminRow, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !adminRow) {
    return (
      <main className="admin-auth-page">
        <section className="auth-card">
          <span className="eyebrow">ACCESS RESTRICTED</span>
          <h1>Admin access required.</h1>
          <p className="muted">This account is signed in but is not registered as a menu administrator. Ask the project owner to add your user ID to the <code>admin_users</code> table.</p>
          <form action="/admin/logout" method="post"><button className="button button-secondary button-full" type="submit">Sign out</button></form>
        </section>
      </main>
    );
  }

  return <AdminDashboard email={user.email ?? "Administrator"} />;
}
