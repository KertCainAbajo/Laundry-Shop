import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { DB_SCHEMA } from "@/lib/config";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/env";

/**
 * Server client bound to the request's cookies. Ready for v2 auth; reading cookies makes the
 * render dynamic, so v1 public pages use getPublicServerSupabase() instead.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped DB, custom schema
type AppSupabaseClient = SupabaseClient<any, any, any>;

export async function getServerSupabase(): Promise<AppSupabaseClient> {
  const env = getSupabaseEnv();
  if (!env) throw new Error(SUPABASE_NOT_CONFIGURED);
  const cookieStore = await cookies();
  return createServerClient(env.url, env.anonKey, {
    db: { schema: DB_SCHEMA },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. Safe to ignore.
        }
      },
    },
  });
}

/** Cookie-less anon client for public data (shop pages). */
export function getPublicServerSupabase(): AppSupabaseClient {
  const env = getSupabaseEnv();
  if (!env) throw new Error(SUPABASE_NOT_CONFIGURED);
  return createClient(env.url, env.anonKey, {
    db: { schema: DB_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
