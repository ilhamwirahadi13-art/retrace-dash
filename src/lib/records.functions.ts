import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deletionMarker } from "./deletion-audit";
import { applyCaseEdit, preserveCaseInputs, validateCasePatch } from "./case-edit";
import { readRecordPages } from "./record-pages";
import { FOLLOW_UP_DISPATCHED, keepOrdinaryTaskForceWrite, routesToFollowUpDispatched } from "./follow-up-dispatched";

const collection = z.enum(["requests", "taskforce", "heron", "dispatch"]);
const readableCollection = z.enum([...collection.options, FOLLOW_UP_DISPATCHED]);
const editableCollection = z.enum(["requests", "taskforce", "heron", FOLLOW_UP_DISPATCHED]);

function isDeleted(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as Record<string, unknown>)["__deleted"] === true
  );
}

/** Ambil semua data satu modul dari database online (tanpa yang sudah dihapus). */
export const listRecords = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ collection: readableCollection, includeDeleted: z.boolean().optional() }).parse(data))
  .handler(async ({ data }): Promise<{ id: string; data: string; deleted?: boolean }[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const read = (name: string) => readRecordPages(async (after, size) => {
      const query = supabaseAdmin.from("app_records").select("id,data").eq("collection", name);
      const { data: page, error } = await (after === undefined ? query : query.gt("id", after)).order("id").limit(size);
      if (error) throw new Error(error.message);
      return page ?? [];
    });
    const rows = await read(data.collection);
    return rows
      .filter((r) => data.includeDeleted || !isDeleted(r.data))
      .map((r) => ({ id: r.id, data: JSON.stringify(r.data), deleted: isDeleted(r.data) }));
  });

/**
 * Hapus permanen: baris ditandai terhapus di server (bukan benar-benar dihapus)
 * supaya perangkat lain yang masih menyimpan data lama tidak bisa
 * mengunggahnya kembali dan "menghidupkan" case yang sudah dihapus.
 */
export const deleteRecord = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ collection: readableCollection, id: z.string().min(1), email: z.string().email(), password: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const verified = await supabaseAdmin.rpc("app_account_login", { p_email: data.email, p_password: data.password });
    const account = verified.data as unknown as { id: string; name: string; position_name: string } | null;
    if (verified.error || !account || account.position_name !== "Koordinator") throw new Error("Kata sandi tidak sesuai atau akun tidak memiliki akses hapus.");
    const existing = await supabaseAdmin.from("app_records").select("data").eq("collection", data.collection).eq("id", data.id).maybeSingle();
    if (existing.error) throw new Error("Case tidak dapat dibaca. Coba kembali.");
    if (!existing.data) throw new Error("Case tidak ditemukan. Muat ulang halaman.");
    if (isDeleted(existing.data.data)) return { ok: true };
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin.from("app_records").upsert({
      collection: data.collection,
      id: data.id,
      data: deletionMarker(existing.data.data as Record<string, unknown>, account, now),
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const editRecord = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({
    collection: editableCollection, id: z.string().min(1),
    email: z.string().email(), password: z.string().min(1),
    original: z.record(z.string(), z.unknown()), patch: z.record(z.string(), z.unknown()),
  }).parse(input))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const verified = await supabaseAdmin.rpc("app_account_login", { p_email: data.email, p_password: data.password });
    const account = verified.data as unknown as { id: string; name: string; position_name: string } | null;
    if (verified.error || !account || account.position_name !== "Koordinator") throw new Error("Kata sandi tidak sesuai atau akun tidak memiliki akses edit.");
    const schemaCollection = data.collection === FOLLOW_UP_DISPATCHED ? "taskforce" : data.collection;
    const patch = validateCasePatch(schemaCollection, data.patch);
    const existing = await supabaseAdmin.from("app_records").select("data,updated_at").eq("collection", data.collection).eq("id", data.id).maybeSingle();
    if (existing.error || !existing.data) throw new Error("Case tidak ditemukan. Muat ulang halaman.");
    const row = existing.data.data as Record<string, unknown>;
    if (row["workQueue"] === FOLLOW_UP_DISPATCHED && "caseCategory" in patch && !routesToFollowUpDispatched(String(patch["caseCategory"]))) {
      throw new Error("Kategori case harus tetap termasuk Follow Up Dispatched.");
    }
    for (const key of Object.keys(patch)) {
      if (String(row[key] ?? "") !== String(data.original[key] ?? "")) throw new Error("Data sudah berubah. Tutup form lalu buka kembali sebelum mengedit.");
    }
    if (patch["orderNo"] && patch["orderNo"] !== row["orderNo"]) {
      const others = await supabaseAdmin.from("app_records").select("id,data").eq("collection", data.collection).neq("id", data.id);
      if (others.error) throw new Error("Pemeriksaan nomor order gagal. Coba kembali.");
      if ((others.data ?? []).some(r => !isDeleted(r.data) && String((r.data as Record<string, unknown>)["orderNo"] ?? "").trim().toLowerCase() === String(patch["orderNo"]).toLowerCase())) throw new Error("Nomor order sudah digunakan case lain.");
    }
    const now = new Date().toISOString();
    const next = applyCaseEdit(schemaCollection, row, patch, account, now);
    const updated = await supabaseAdmin.from("app_records").update({ data: next as never, updated_at: now }).eq("collection", data.collection).eq("id", data.id).eq("updated_at", existing.data.updated_at).select("id");
    if (updated.error) throw new Error("Perubahan gagal disimpan. Coba kembali.");
    if (!updated.data?.length) throw new Error("Case sedang diperbarui akun lain. Coba kembali.");
    return { ok: true };
  });

/** Simpan perubahan (upsert) & hapus data yang dihapus. */
export const syncRecords = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        collection,
        upserts: z.array(z.object({ id: z.string().min(1), data: z.string() })),
        deletes: z.array(z.string()),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Id yang pernah dihapus permanen ditolak saat di-upsert ulang —
    // mencegah perangkat lain "menghidupkan" lagi data yang sudah dihapus.
    const candidateIds = [...new Set([...data.upserts.map((u) => u.id), ...data.deletes])];
    const tombstoned = new Set<string>();
    const currentRows = new Map<string, Record<string, unknown>>();
    if (candidateIds.length) {
      const { data: existing, error } = await supabaseAdmin
        .from("app_records")
        .select("id,data")
        .eq("collection", data.collection)
        .in("id", candidateIds);
      if (error) throw new Error(error.message);
      for (const row of existing ?? []) {
        if (isDeleted(row.data)) tombstoned.add(row.id);
        currentRows.set(row.id, row.data as Record<string, unknown>);
      }
    }
    // Deletion must use the credential-verified endpoint, never an array diff.
    let upserts = data.upserts.filter((u) => !tombstoned.has(u.id) && !isDeleted(JSON.parse(u.data)));
    // Reject new cases whose order number is already used by a live case, even
    // when two devices create them at the same time with stale local lists.
    if (data.collection === "requests" || data.collection === "taskforce" || data.collection === "heron") {
      const created = upserts.filter((u) => !currentRows.has(u.id)).map((u) => ({ id: u.id, data: JSON.parse(u.data) as Record<string, unknown> }));
      if (created.length) {
        const { orderKeys, rejectDuplicateCreates } = await import("./order-duplicates");
        const scope = data.collection === "taskforce" ? ["taskforce", FOLLOW_UP_DISPATCHED] : [data.collection];
        const live = await supabaseAdmin.from("app_records").select("id,data").in("collection", scope);
        if (live.error) throw new Error("Pemeriksaan nomor order gagal. Coba kembali.");
        const used = new Set<string>();
        for (const row of live.data ?? []) {
          if (isDeleted(row.data) || created.some((c) => c.id === row.id)) continue;
          orderKeys(row.data as Record<string, unknown>).forEach((k) => used.add(k));
        }
        const rejected = new Set(rejectDuplicateCreates(created, used).rejected.map((r) => r.id));
        if (rejected.size) upserts = upserts.filter((u) => !rejected.has(u.id));
      }
    }
    // ERP Code dan QTY wajib untuk setiap request Pengiriman Ulang baru.
    if (data.collection === "requests") {
      const fresh = upserts
        .filter((u) => !currentRows.has(u.id))
        .map((u) => ({ id: u.id, data: JSON.parse(u.data) as Record<string, unknown> }));
      if (fresh.length) {
        const { rejectIncompleteRequestCreates } = await import("./request-required");
        const dropped = new Set(rejectIncompleteRequestCreates(fresh).rejected.map((r) => r.id));
        if (dropped.size) upserts = upserts.filter((u) => !dropped.has(u.id));
      }
    }
    if (data.collection === "heron") {
      const { inspectCctvObject } = await import("./cctv-storage.server");
      for (const u of upserts) {
        const incoming = JSON.parse(u.data) as Record<string, unknown>;
        const path = incoming["cctvPath"];
        if (path == null || path === currentRows.get(u.id)?.["cctvPath"]) continue;
        if (typeof path !== "string" || !path.startsWith(`${u.id}/`) ||
          (await inspectCctvObject(path)).status !== "ready") {
          throw new Error("Video CCTV baru belum terverifikasi. Perubahan belum disimpan.");
        }
      }
    }
    if (data.collection === "taskforce") {
      const updatedAt = new Date().toISOString();
      const newRows: { collection: "taskforce"; id: string; data: never; updated_at: string }[] = [];
      const updates = [];
      for (const u of upserts) {
        const incoming = JSON.parse(u.data) as Record<string, unknown>;
        const existing = currentRows.get(u.id);
        if (!keepOrdinaryTaskForceWrite(incoming, existing)) continue;
        if (!existing) newRows.push({ collection: "taskforce", id: u.id, data: incoming as never, updated_at: updatedAt });
        else updates.push(supabaseAdmin.from("app_records")
          .update({ data: preserveCaseInputs("taskforce", incoming, existing) as never, updated_at: updatedAt })
          .eq("collection", "taskforce").eq("id", u.id)
          .or(`data->>workQueue.is.null,data->>workQueue.neq.${FOLLOW_UP_DISPATCHED}`)
          .or("data->>__deleted.is.null,data->>__deleted.neq.true"));
      }
      if (newRows.length) updates.push(supabaseAdmin.from("app_records").upsert(newRows, { onConflict: "collection,id", ignoreDuplicates: true }));
      const results = await Promise.all(updates);
      if (results.some(({ error }) => error)) throw new Error("Sinkronisasi Follow Up Case Customer gagal.");
      return { ok: true };
    }
    if (upserts.length) {
      const { error } = await supabaseAdmin.from("app_records").upsert(
        upserts.map((u) => ({
          collection: data.collection,
          id: u.id,
          data: currentRows.has(u.id)
            ? preserveCaseInputs(data.collection, JSON.parse(u.data), currentRows.get(u.id) ?? {})
            : JSON.parse(u.data),
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
