import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/** Le nombre de CinéFans : un compte seulement, rien de nominatif. */
export async function nombreDeCinefans(): Promise<number | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("category", "cinephile");
  return count ?? null;
}
