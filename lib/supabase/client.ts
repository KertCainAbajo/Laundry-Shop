"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DB_SCHEMA } from "@/lib/config";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/env";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped DB, custom schema
export type AppSupabaseClient = SupabaseClient<any, any, any>;

let browserClient: AppSupabaseClient | null = null;

/** Browser Supabase client (singleton). Uses only the public anon key; RLS limits it to reads. */
export function getBrowserSupabase(): AppSupabaseClient {
  if (browserClient) return browserClient;
  const env = getSupabaseEnv();
  if (!env) throw new Error(SUPABASE_NOT_CONFIGURED);
  browserClient = createBrowserClient(env.url, env.anonKey, { db: { schema: DB_SCHEMA } });
  return browserClient;
}
