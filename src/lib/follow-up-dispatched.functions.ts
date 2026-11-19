import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { confirmCustomerFollowUp } from "./customer-follow-up";
import { canSubmitFollowUpDispatched, canWorkFollowUpDispatched, FOLLOW_UP_DISPATCHED, FOLLOW_UP_SESSION_SCOPE, isFollowUpDispatched, routesToFollowUpDispatched } from "./follow-up-dispatched";
import { makeTicketNo } from "./ticket";
import { isCaseDone, PRIORITIES } from "./types";
import type { TfCase } from "./taskforce";

const session = z.string().min(1).max(200);
const pendingReasons = ["Stok Kosong", "Postponed", "Pergantian GWP"] as const;

async function verifiedAccount(token: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  const { readScopedAccountSession } = await import("./cctv-backup-session.server");
  const accountId = secret ? await readScopedAccountSession(secret, token, FOLLOW_UP_SESSION_SCOPE) : null;
  if (!accountId) throw new Error("Sesi Follow Up Dispatched tidak aktif. Silakan masuk kembali.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("app_accounts").select("id,name,position_name").eq("id", accountId).maybeSingle();
  if (error || !data) throw new Error("Akun tidak dapat diverifikasi. Silakan masuk kembali.");
  return { db: supabaseAdmin, account: data };
}

export const createFollowUpDispatched = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({
    session,
    orderNo: z.string().trim().min(2).max(60),
    marketplace: z.string().trim().min(1).max(60),
    brand: z.string().trim().min(1).max(60),
    agentName: z.string().trim().min(2).max(60),
    caseCategory: z.string().trim().refine(routesToFollowUpDispatched),
    priority: z.enum(PRIORITIES),
    notes: z.string().trim().max(500).optional(),
  }).parse(input))
  .handler(async ({ data }): Promise<TfCase> => {
    const { session: token, ...fields } = data;
    const { db, account } = await verifiedAccount(token);
    if (!canSubmitFollowUpDispatched(account.position_name)) throw new Error("Hanya Customer Care yang bisa mengirim case ini.");
    const now = new Date();
    const seed = makeTicketNo(fields.agentName, "FD", new Date(now.getTime() + 7 * 3_600_000), []);
    const prefix = seed.slice(0, -4);
    for (let attempt = 0; attempt < 3; attempt++) {
      const duplicate = await db.from("app_records").select("id").in("collection", ["taskforce", FOLLOW_UP_DISPATCHED])
        .ilike("data->>orderNo", fields.orderNo.replace(/[\\%_*]/g, "\\$&")).or("data->>__deleted.is.null,data->>__deleted.neq.true").limit(1);
      if (duplicate.error) throw new Error("Nomor order belum bisa diperiksa. Coba lagi.");
      if (duplicate.data?.length) throw new Error("Nomor order ini sudah memiliki case Follow Up.");
      const existing = await db.from("app_records").select("id").eq("collection", FOLLOW_UP_DISPATCHED)
        .like("id", `${prefix}%`).order("id", { ascending: false }).limit(1);
      if (existing.error) break;
      const latest = existing.data?.[0]?.id;
      const seq = latest ? Number(latest.slice(prefix.length)) + 1 : 1;
      const id = `${prefix}${String(seq).padStart(4, "0")}`;
      const item: TfCase = {
        ...fields, id, workQueue: FOLLOW_UP_DISPATCHED, createdAt: now.toISOString(),
        createdByName: account.name, createdByAccountId: account.id, progress: "Menunggu Diterima", chat: [],
      };
      const result = await db.from("app_records").insert({ collection: FOLLOW_UP_DISPATCHED, id, data: item, updated_at: now.toISOString() });
      if (!result.error) return item;
      if (result.error.code !== "23505") break;
    }
    throw new Error("Case belum bisa disimpan. Silakan coba lagi.");
  });

export const updateFollowUpDispatched = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({
    session, id: z.string().min(1).max(100),
    action: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("assign") }),
      z.object({ kind: z.literal("answer"), status: z.enum(["Done", "Cancel"]).optional(), pendingReason: z.enum(pendingReasons).optional(), sku: z.string().trim().max(100).optional(), notes: z.string().trim().max(2000).optional() }),
      z.object({ kind: z.literal("confirm-follow-up") }),
    ]),
  }).parse(input))
  .handler(async ({ data }): Promise<TfCase> => {
    const { db, account } = await verifiedAccount(data.session);
    const action = data.action;
    if (action.kind === "confirm-follow-up" ? !canSubmitFollowUpDispatched(account.position_name) : !canWorkFollowUpDispatched(account.position_name)) {
      throw new Error("Akun ini tidak memiliki izin untuk tindakan tersebut.");
    }
    const existing = await db.from("app_records").select("data,updated_at").eq("collection", FOLLOW_UP_DISPATCHED).eq("id", data.id).maybeSingle();
    const row = existing.data?.data as (TfCase & { __deleted?: boolean }) | undefined;
    if (existing.error || !existing.data || !row || row.__deleted || !isFollowUpDispatched(row)) throw new Error("Case Follow Up Dispatched tidak ditemukan.");

    const at = new Date().toISOString();
    let next: TfCase;
    if (action.kind === "confirm-follow-up") {
      next = confirmCustomerFollowUp(row, account, at);
      if (next === row) return row;
    } else {
      if (isCaseDone(row)) throw new Error("Case sudah selesai.");
      const appendUpdate = (text: string): TfCase["chat"] => [...row.chat, { id: `${crypto.randomUUID()}-${action.kind === "assign" ? "accept" : "answer"}`, at, role: "gudang", actor: account.name, text }];
      if (action.kind === "assign") {
        if (row.handledByAccountId) throw new Error("Case sudah diterima petugas Dispatched.");
        next = { ...row, handledByAccountId: account.id, adminName: account.name, progress: "Diterima", chat: appendUpdate(`Case diterima oleh ${account.name} (Dispatched).`) };
      } else {
        if (row.handledByAccountId !== account.id) throw new Error("Hanya petugas Dispatched yang menerima case ini yang dapat menjawab.");
        if (!action.status && !action.pendingReason) throw new Error("Pilih Status atau Status Pending.");
        const result = action.status ?? `Pending (${action.pendingReason})`;
        const text = `Jawaban Dispatched — Status: ${result}${action.sku ? ` | SKU: ${action.sku}` : ""}${action.notes ? ` | Catatan: ${action.notes}` : ""}`;
        next = {
          ...row, sku: action.sku, warehouseNotes: action.notes,
          status: action.status, pendingReason: action.status ? undefined : action.pendingReason,
          progress: action.status ? "Selesai" : "Sedang Diproses",
          answeredAt: action.status ? at : undefined, answeredBy: action.status ? account.name : undefined, chat: appendUpdate(text),
        };
      }
    }
    const result = await db.from("app_records").update({ data: next, updated_at: at })
      .eq("collection", FOLLOW_UP_DISPATCHED).eq("id", data.id).eq("updated_at", existing.data.updated_at).select("id");
    if (result.error || !result.data?.length) throw new Error("Case berubah atau belum bisa disimpan. Muat ulang dan coba lagi.");
    return next;
  });