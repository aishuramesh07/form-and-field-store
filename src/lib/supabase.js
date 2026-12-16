import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./supabaseConfig.js";

const config = getSupabaseConfig(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export const isSupabaseConfigured = !config.error;
export const supabaseConfigError = config.error;

export const supabase = isSupabaseConfigured
  ? createClient(config.url, config.anonKey)
  : null;
