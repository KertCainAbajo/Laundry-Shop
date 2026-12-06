"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/env";

let browserClient: SupabaseClient | null = null;

/** Browser Supabase client (singleton). Uses only the public anon key; RLS limits it to reads. */
export function getBrowserSupabase(): SupabaseClient {
  if (browserClient) return browserClient;
  const env = getSupabaseEnv();
  if (!env) throw new Error(SUPABASE_NOT_CONFIGURED);
  browserClient = createBrowserClient(env.url, env.anonKey);
  return browserClient;
}
