import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { isSupabaseConfigured } from "../lib/supabase.js";

export default function Account() {
  const { user, profile, loading, profileLoading, profileError, updateProfile, signOut } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? "");
    setPhone(profile?.phone ?? "");
  }, [profile]);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await updateProfile({ full_name: fullName, phone });
      setMessage("Your profile has been updated.");
    } catch (error) {
      setMessage(error.message || "Unable to update your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setMessage("");
    try {
      await signOut();
    } catch (error) {
      setMessage(error.message || "Unable to sign out.");
    }
  }

  if (!isSupabaseConfigured) {
    return <section className="section-wrap content-page"><p className="notice notice-error">Configure Supabase environment variables to use your account.</p></section>;
  }
  if (loading || profileLoading) return <div className="page-loading" role="status">Loading your account…</div>;
  if (!user) {
    return (
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">✳</span>
        <h2>Make yourself at home.</h2>
        <p>Sign in or create an account to see your profile and order history.</p>
        <div className="account-actions">
          <Link className="button button-dark" to="/login">Sign in</Link>
          <Link className="button button-outline" to="/register">Create account</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">Your account</p>
        <h1>A little about you.</h1>
        <p className="auth-intro">{user.email}</p>
        {profileError && <p className="form-message" role="alert">{profileError}</p>}
        {!profile && !profileError && <p className="form-message" role="alert">Your profile is not available. Apply the Supabase schema setup.</p>}
        {profile && (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label>
              Full name
              <input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
            </label>
            <label>
              Phone (optional)
              <input autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <p className="muted">Account type: {profile.role}</p>
            {message && <p className="form-message" role="status">{message}</p>}
            <button className="button button-dark button-full" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </button>
          </form>
        )}
        <div className="account-links">
          <Link className="text-link" to="/orders">View your orders →</Link>
          {profile?.role === "admin" && <Link className="text-link" to="/admin">Open studio →</Link>}
        </div>
        <button className="text-button sign-out-button" type="button" onClick={handleSignOut}>Sign out</button>
      </div>
    </section>
  );
}
