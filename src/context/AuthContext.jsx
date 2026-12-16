import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  const loadProfile = useCallback(async (userId) => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("id,full_name,phone,role,created_at")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    async function setSession(session) {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setProfile(null);
      setProfileError("");
      setLoading(false);
      setProfileLoading(Boolean(nextUser));

      if (!nextUser) {
        setProfileLoading(false);
        return;
      }

      try {
        const nextProfile = await loadProfile(nextUser.id);
        if (active) setProfile(nextProfile);
      } catch (error) {
        if (active) setProfileError(error.message || "Unable to load your profile.");
      } finally {
        if (active) setProfileLoading(false);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) void setSession(session);
      }, 0);
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setProfileError(error.message);
          setLoading(false);
          return;
        }
        return setSession(data.session);
      })
      .catch((error) => {
        if (!active) return;
        setProfileError(error.message || "Unable to restore your session.");
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo(() => ({
    user,
    profile,
    loading,
    profileLoading,
    profileError,
    async reloadProfile() {
      if (!user) return null;
      setProfileLoading(true);
      setProfileError("");
      try {
        const nextProfile = await loadProfile(user.id);
        setProfile(nextProfile);
        return nextProfile;
      } catch (error) {
        setProfileError(error.message || "Unable to load your profile.");
        throw error;
      } finally {
        setProfileLoading(false);
      }
    },
    async updateProfile(updates) {
      if (!user || !supabase) throw new Error("Sign in to update your profile.");
      const { data, error } = await supabase
        .from("profiles")
        .update({ full_name: updates.full_name.trim(), phone: updates.phone.trim() || null })
        .eq("id", user.id)
        .select("id,full_name,phone,role,created_at")
        .single();
      if (error) throw error;
      setProfile(data);
      return data;
    },
    async signOut() {
      if (!supabase) return;
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  }), [user, profile, loading, profileLoading, profileError, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
