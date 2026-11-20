import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { mayBackUpCctv } from "./cctv-backup";
import { CCTV_MAX_BYTES, isCctvObjectMissing, isStoredCctvSize } from "./cctv-upload";

const pathSchema = z.string().max(300).regex(/^[A-Za-z0-9_-]+\/\d+-[A-Za-z0-9._-]+$/);

async function heronCase(id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("app_records").select("data").eq("collection", "heron").eq("id", id).maybeSingle();
  if (error) throw new Error("Case belum dapat diperiksa. Coba lagi.");
  const row = data?.data as Record<string, unknown> | undefined;
  return row && row["__deleted"] !== true ? row : null;
}

/** Signed upload URL scoped to one existing Heron case folder; bucket has no client policies. */
export const getCctvUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ path: pathSchema }).parse(d))
  .handler(async ({ data }) => {
    const caseId = data.path.slice(0, data.path.indexOf("/"));
    if (!(await heronCase(caseId))) throw new Error("Case tidak ditemukan.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { CCTV_BUCKET } = await import("./cctv-storage.server");
    const res = await supabaseAdmin.storage.from(CCTV_BUCKET).createSignedUploadUrl(data.path, { upsert: true });
    if (res.error || !res.data) throw new Error("Tidak dapat menyiapkan unggahan.");
    return { signedUrl: res.data.signedUrl };
  });

/** Confirm completed uploads without downloading the video or returning storage metadata. */
export const verifyCctvUpload = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ path: pathSchema, size: z.number().int().positive().max(CCTV_MAX_BYTES) }).parse(input))
  .handler(async ({ data }) => {
    if (!(await heronCase(data.path.slice(0, data.path.indexOf("/"))))) return { verified: false };
    const { inspectCctvObject } = await import("./cctv-storage.server");
    const result = await inspectCctvObject(data.path);
    return { verified: result.status === "ready" && isStoredCctvSize(result.size, data.size) };
  });

/** Short-lived view URL only for a video attached to an existing Heron case. */
export const getCctvViewUrl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ path: pathSchema }).parse(d))
  .handler(async ({ data }) => {
    const row = await heronCase(data.path.slice(0, data.path.indexOf("/")));
    if (!row || row["cctvPath"] !== data.path) return { status: "waiting" as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { CCTV_BUCKET } = await import("./cctv-storage.server");
    const res = await supabaseAdmin.storage.from(CCTV_BUCKET).createSignedUrl(data.path, 3600);
    if (res.data?.signedUrl) return { status: "ready" as const, url: res.data.signedUrl };
    if (isCctvObjectMissing(res.error)) return { status: "missing" as const };
    return { status: "unavailable" as const };
  });

/** Back up only the current CCTV attachment on a saved answer by its assigned Admin. */
export const startCctvBackup = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ session: z.string().min(1).max(180), path: pathSchema }).parse(input))
  .handler(async ({ data }) => {
    const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!secret) throw new Error("Pencadangan belum tersedia.");
    const { readCctvBackupSession } = await import("./cctv-backup-session.server");
    const accountId = await readCctvBackupSession(secret, data.session);
    if (!accountId) throw new Error("Masuk kembali sebagai Admin Fulfillment untuk mencadangkan video.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: account } = await supabaseAdmin.from("app_accounts").select("position_name,name").eq("id", accountId).maybeSingle();
    const id = data.path.slice(0, data.path.indexOf("/"));
    const row = await heronCase(id);
    if (!account || account.position_name !== "Admin Fulfillment" || !row) throw new Error("Tidak memiliki akses untuk mencadangkan video ini.");
    if (row["cctvPath"] !== data.path) return { status: "waiting" as const };
    if (!mayBackUpCctv(account.position_name, account.name, id, row)) throw new Error("Tidak memiliki akses untuk mencadangkan video ini.");
    const { startCctvBackupVideo } = await import("./drive-history.server");
    return startCctvBackupVideo(accountId, data.path);
  });
