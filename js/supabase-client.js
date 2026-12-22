import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

let supabase = null;
let supabasePromise = null;

export async function getSupabase() {
  if (supabase) return supabase;
  if (!supabasePromise) {
    supabasePromise = (async () => {
      const cdns = [
        "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
        "https://esm.sh/@supabase/supabase-js@2",
      ];
      for (const url of cdns) {
        try {
          const mod = await import(url);
          if (mod?.createClient) {
            supabase = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
              auth: {
                storageKey: "sln_supabase_auth_v1",
                persistSession: false,
              },
            });
            return supabase;
          }
        } catch (err) {
          console.warn("Supabase module load fallback:", url, err);
        }
      }
      return null;
    })();
  }
  return supabasePromise;
}
