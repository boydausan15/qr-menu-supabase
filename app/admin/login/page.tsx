import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginForm } from "@/components/login-form";

export default function AdminLoginPage() {
  return (
    <main className="admin-auth-page">
      <div className="auth-brand">
        <div className="brand-mark small">Q</div>
        <span>QR MENU <b>ADMIN</b></span>
      </div>
      <section className="auth-card">
        <span className="eyebrow">RESTAURANT MANAGEMENT</span>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to update your menu and prices.</p>
        {isSupabaseConfigured() ? <LoginForm /> : (
          <div className="notice notice-warning">Set up your Supabase keys in <code>.env.local</code> before signing in.</div>
        )}
        <a href="/" className="back-link">← Back to public menu</a>
      </section>
      <p className="auth-footnote">Private access for authorized restaurant staff only.</p>
    </main>
  );
}
