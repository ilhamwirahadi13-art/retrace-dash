import { isCctvObjectMissing } from "./cctv-upload";

export const CCTV_BUCKET = "cctv-videos";

export async function inspectCctvObject(path: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.storage.from(CCTV_BUCKET).info(path);
    if (isCctvObjectMissing(error)) return { status: "missing" as const };
    const size = data?.size;
    if (error || typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0) {
      return { status: "unavailable" as const };
    }
    return { status: "ready" as const, size };
  } catch {
    return { status: "unavailable" as const };
  }
}