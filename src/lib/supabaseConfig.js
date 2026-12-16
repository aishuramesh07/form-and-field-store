export function getSupabaseConfig(urlValue, anonKeyValue) {
  const url = (urlValue || "").trim().replace(/\/+$/, "");
  const anonKey = (anonKeyValue || "").trim();

  if (!url) {
    return { url, anonKey, error: "VITE_SUPABASE_URL is missing." };
  }
  if (!anonKey) {
    return { url, anonKey, error: "VITE_SUPABASE_ANON_KEY is missing." };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return { url, anonKey, error: "VITE_SUPABASE_URL must be a valid HTTP(S) URL." };
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return { url, anonKey, error: "VITE_SUPABASE_URL must use HTTP or HTTPS." };
  }
  if (parsedUrl.hostname === "supabase.co" || parsedUrl.hostname === "www.supabase.co") {
    return {
      url,
      anonKey,
      error: "VITE_SUPABASE_URL must be your project's URL, not the generic supabase.co domain.",
    };
  }

  return { url, anonKey, error: "" };
}
