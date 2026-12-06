import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { Shop } from "@/types";
import { getSupabaseEnv } from "@/lib/env";
import { getShop, isUuid } from "@/lib/queries";
import { getPublicServerSupabase } from "@/lib/supabase/server";

export type ShopLoad = { status: "ok"; shop: Shop } | { status: "not_found" } | { status: "not_configured" };

/** Cached for a few minutes so shop pages don't hit Supabase on every view. */
export async function loadShop(id: string): Promise<ShopLoad> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`shop:${id}`);
  if (!isUuid(id)) return { status: "not_found" };
  if (!getSupabaseEnv()) return { status: "not_configured" };
  const shop = await getShop(getPublicServerSupabase(), id);
  return shop ? { status: "ok", shop } : { status: "not_found" };
}
