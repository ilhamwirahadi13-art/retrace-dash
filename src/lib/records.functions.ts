import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const collection = z.enum(["requests", "taskforce", "heron", "dispatch"]);

function isDeleted(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as Record<string, unknown>).__deleted === true
  );
}

/** Ambil semua data satu modul dari database online (tanpa yang sudah dihapus). */
export const listRecords = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ collection }).parse(data))
  .handler(async ({ data }): Promise<{ id: string; data: string }[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("app_records")
      .select("id,data")
      .eq("collection", data.collection);
    if (error) throw new Error(error.message);
    return (rows ?? [])
      .filter((r) => !isDeleted(r.data))
      .map((r) => ({ id: r.id, data: JSON.stringify(r.data) }));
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
    if (data.upserts.length) {
      const { error } = await supabaseAdmin.from("app_records").upsert(
        data.upserts.map((u) => ({
          collection: data.collection,
          id: u.id,
          data: JSON.parse(u.data),
          updated_at: new Date().toISOString(),
        })),
      );
      if (error) throw new Error(error.message);
    }
    if (data.deletes.length) {
      const { error } = await supabaseAdmin
        .from("app_records")
        .delete()
        .eq("collection", data.collection)
        .in("id", data.deletes);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });
