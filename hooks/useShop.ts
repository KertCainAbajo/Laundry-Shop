"use client";

import { useQuery } from "@tanstack/react-query";
import type { Shop } from "@/types";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/env";
import { getShop } from "@/lib/queries";
import { getBrowserSupabase } from "@/lib/supabase/client";

/** One shop by id, skipped when `known` already has it (e.g. from the nearby list). */
export function useShop(id: string | null, known: Shop | undefined) {
  return useQuery({
    queryKey: ["shop", id],
    enabled: !!id && !known,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      if (!getSupabaseEnv()) throw new Error(SUPABASE_NOT_CONFIGURED);
      return getShop(getBrowserSupabase(), id!);
    },
  });
}
