import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "cctv-videos";
const pathSchema = z.string().max(300).regex(/^[A-Za-z0-9_-]+\/\d+-[A-Za-z0-9._-]+$/);

async function heronCase(id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("app_records").select("data").eq("collection", "heron").eq("id", id).maybeSingle();
  const row = data?.data as Record<string, unknown> | undefined;
  return row && row["__deleted"] !== true ? row : null;
}

/** Signed upload URL scoped to one existing Heron case folder; bucket has no client policies. */
export const getCctvUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ path: pathSchema }).parse(d))
  .handler(async ({ data }) => {
    const caseId = data.path.split("/")[0]!;
    if (!(await heronCase(caseId))) throw new Error("Case tidak ditemukan.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(data.path, { upsert: true });
    if (res.error || !res.data) throw new Error("Tidak dapat menyiapkan unggahan.");
    return { signedUrl: res.data.signedUrl };
  });

/** Short-lived view URL only for a video attached to an existing Heron case. */
export const getCctvViewUrl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ path: pathSchema }).parse(d))
  .handler(async ({ data }) => {
    const row = await heronCase(data.path.split("/")[0]!);
    if (!row || row["cctvPath"] !== data.path) return { url: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(data.path, 3600);
    return { url: res.data?.signedUrl ?? null };
  });
