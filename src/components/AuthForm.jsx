import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isSupabaseConfigured, supabase, supabaseConfigError } from "../lib/supabase.js";

export default function AuthForm({ mode }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    if (!isSupabaseConfigured || !supabase) {
      setMessage(supabaseConfigError || "Check the Supabase URL and anon key in .env.");
      return;
    }

    setBusy(true);
    try {
      const result = isRegister
        ? await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: name } },
          })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) throw result.error;
      if (isRegister && !result.data.session) {
        setMessage("Account created. Check your email to confirm your address.");
      } else {
        const requestedPath = new URLSearchParams(location.search).get("redirect");
        const redirectPath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
          ? requestedPath
          : "/account";
        navigate(redirectPath);
      }
    } catch (error) {
      setMessage(error.message || "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">{isRegister ? "A good place to begin" : "Welcome back"}</p>
        <h1>{isRegister ? "Create your account" : "Sign in"}</h1>
        <p className="auth-intro">
          {isRegister ? "Save your favorites and keep track of your orders." : "Sign in to find your favorites and order history."}
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <label>
              Full name
              <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
          )}
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input type="password" autoComplete={isRegister ? "new-password" : "current-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {message && <p className="form-message" role="status">{message}</p>}
          <button className="button button-dark button-full" type="submit" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New around here?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link>
        </p>
      </div>
    </section>
  );
}
