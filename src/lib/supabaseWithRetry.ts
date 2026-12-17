import { supabase } from "@/lib/supabase";

function isJwtExpiredError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { message?: string; code?: string; status?: number };
  const msg = (err.message || "").toLowerCase();
  return (
    msg.includes("jwt expired") ||
    msg.includes("invalid jwt") ||
    err.code === "PGRST303" ||
    err.status === 401
  );
}

export async function runWithFreshSession<T>(
  operation: () => PromiseLike<{ data: T; error: any }>
): Promise<{ data: T; error: any }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const expiresAtMs = (sessionData?.session?.expires_at ?? 0) * 1000;

  if (!sessionData?.session || expiresAtMs - Date.now() < 60_000) {
    await supabase.auth.refreshSession();
  }

  let result = await Promise.resolve(operation());

  if (result.error && isJwtExpiredError(result.error)) {
    const { error: refreshErr } = await supabase.auth.refreshSession();
    if (!refreshErr) {
      result = await Promise.resolve(operation());
    }
  }

  return result;
}
