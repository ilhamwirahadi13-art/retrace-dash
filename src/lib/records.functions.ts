import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const collection = z.enum(["requests", "taskforce", "heron", "dispatch"]);

function isDeleted(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as Record<string, unknown>)["__deleted"] === true
  );
}

/** Ambil semua data satu modul dari database online (tanpa yang sudah dihapus). */
export const listRecords = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ collection, includeDeleted: z.boolean().optional() }).parse(data))
  .handler(async ({ data }): Promise<{ id: string; data: string; deleted?: boolean }[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("app_records")
      .select("id,data")
      .eq("collection", data.collection);
    if (error) throw new Error(error.message);
    return (rows ?? [])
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
    z.object({ collection, id: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_records").upsert({
      collection: data.collection,
      id: data.id,
      data: { __deleted: true, deletedAt: new Date().toISOString() },
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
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
    if (candidateIds.length) {
      const { data: existing, error } = await supabaseAdmin
        .from("app_records")
        .select("id,data")
        .eq("collection", data.collection)
        .in("id", candidateIds);
      if (error) throw new Error(error.message);
      for (const row of existing ?? []) if (isDeleted(row.data)) tombstoned.add(row.id);
    }
    const upserts = data.upserts.filter((u) => !tombstoned.has(u.id));
    const deletes = data.deletes.filter((id) => !tombstoned.has(id));
    if (upserts.length) {
      const { error } = await supabaseAdmin.from("app_records").upsert(
        upserts.map((u) => ({
          collection: data.collection,
          id: u.id,
          data: JSON.parse(u.data),
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw new Error(error.message);
    }
    if (deletes.length) {
      const { error } = await supabaseAdmin.from("app_records").upsert(
        deletes.map((id) => ({
          collection: data.collection,
          id,
          data: { __deleted: true, deletedAt: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
