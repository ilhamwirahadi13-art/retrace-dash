import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DRIVE_MODULES, ownsDriveHistory } from "./drive-history";
import { POSITIONS, type Account, type ReshipRequest } from "./types";
import { FU_HEADERS, followUpCells, requestsToCsv, taskforceToCsv, heronToCsv } from "./csv";
import type { HeronCase } from "./heron";
import type { TfCase } from "./taskforce";
import type { DispatchEntry } from "./dispatch";
import type { CustomerFollowUp } from "./customer-follow-up";
import { readSelectedRecords } from "./record-pages";
import { taskForceRecapFields } from "./taskforce-status";
import { FOLLOW_UP_DISPATCHED } from "./follow-up-dispatched";

const COLLECTION = { "pengiriman-ulang": "requests", "task-force": "taskforce", "follow-up-dispatched": "follow-up-dispatched", heron: "heron", dispatched: "dispatch", jne: "dispatch" } as const;
function csvRows(rows: unknown[][]) {
  return "\uFEFF" + rows.map(row => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
}

export const saveHistoryToDrive = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ email: z.string().email(), password: z.string().min(1), module: z.enum(DRIVE_MODULES), ids: z.array(z.string().min(1)).min(1).max(5000), stamp: z.string().regex(/^[0-9_-]+$/) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const verified = await supabaseAdmin.rpc("app_account_login", { p_email: data.email, p_password: data.password });
    const raw = verified.data as unknown as { id: string; name: string; position_name: string } | null;
    if (verified.error || !raw || !POSITIONS.includes(raw.position_name as Account["position"])) throw new Error("Kata sandi tidak sesuai. Penyimpanan dibatalkan.");
    const account = { id: raw.id, name: raw.name, position: raw.position_name as Account["position"] };
    const selectRecords = (collection: string, errorMessage: string, selectedIds = data.ids) => readSelectedRecords(selectedIds, async ids => {
      const result = await supabaseAdmin.from("app_records").select("id,data").eq("collection", collection).in("id", ids);
      if (result.error) throw new Error(errorMessage);
      return result.data ?? [];
    });
    const selected = await selectRecords(COLLECTION[data.module], "Riwayat tidak dapat dibaca.");
    if (data.module === "task-force") {
      const found = new Set(selected.map(row => row.id));
      const remaining = data.ids.filter(id => !found.has(id));
      if (remaining.length) selected.push(...await selectRecords(FOLLOW_UP_DISPATCHED, "Riwayat tidak dapat dibaca.", remaining));
    }
    const rows = selected.map(r => r.data as Record<string, unknown>);
    if (rows.length !== new Set(data.ids).size || rows.some(row => !ownsDriveHistory(data.module, row, account))) throw new Error("Ada case yang tidak tersedia atau bukan riwayat akun Anda. Muat ulang riwayat dan coba lagi.");
    let csv: string;
    if (data.module === "pengiriman-ulang") csv = requestsToCsv(rows as unknown as ReshipRequest[]);
    else if (data.module === "task-force" || data.module === "follow-up-dispatched") csv = taskforceToCsv((rows as unknown as TfCase[]).map(taskForceRecapFields));
    else if (data.module === "heron") csv = heronToCsv((rows as unknown as HeronCase[]).map(r => ({ ...r, statusLabel: r.answeredAt ? "Done" : r.adminName ? "On Progress" : "Waiting", adminName: r.adminDisplayName || r.adminName })));
    else {
      const requests = await selectRecords("requests", "Konfirmasi Follow Up tidak dapat dibaca.");
      const originals = new Map(requests.map(r => [r.id, r.data as CustomerFollowUp]));
      const entries = rows as unknown as DispatchEntry[];
      csv = data.module === "jne" ? csvRows([
        ["No Tiket", "No Resi Pengiriman Ulang", "Nama Penerima Paket", "No Resi Terbaru", "Ongkir", "Diupdate Oleh", "Waktu Update", ...FU_HEADERS],
        ...entries.map(e => [e.ticket, e.trackingNo, e.jne?.receiverName, e.jne?.newAwb, e.jne?.ongkir, e.jne?.by, e.jne?.at, ...followUpCells(originals.get(e.ticket))]),
      ]) : csvRows([
        ["No Tiket", "No Resi Pengiriman Ulang", "PIC Dispatched", "Waktu Dispatch", "Status JNE", ...FU_HEADERS],
        ...entries.map(e => [e.ticket, e.trackingNo, e.pic, e.submittedAt, e.jne ? "Sudah Update JNE" : "Menunggu Update JNE", ...followUpCells(originals.get(e.ticket))]),
      ]);
    }
    const available: { id: string; path: string; name: string }[] = [];
    let missingVideos = 0;
    if (data.module === "heron") {
      const { inspectCctvObject } = await import("./cctv-storage.server");
      for (const row of rows as unknown as HeronCase[]) {
        if (!row.cctvPath) continue;
        const video = await inspectCctvObject(row.cctvPath);
        if (video.status === "unavailable") {
          throw new Error("Penyimpanan CCTV belum bisa diperiksa. Rekap belum dikirim ke Drive; coba lagi.");
        }
        if (video.status === "missing") missingVideos++;
        else available.push({ id: row.id, path: row.cctvPath, name: `${row.id}-${row.cctvName || "cctv.mp4"}` });
      }
    }
    const { driveFetch, createDriveFolder, uploadDriveCsv, sealJob } = await import("./drive-history.server");
    const query = new URLSearchParams({ q: "name = 'Provio Care' and mimeType = 'application/vnd.google-apps.folder' and trashed = false", fields: "files(id)", pageSize: "1" });
    const response = await driveFetch(`/drive/v3/files?${query}`);
    const existing = await response.json() as { files: { id: string }[] };
    const root = existing.files[0]?.id ?? await createDriveFolder("Provio Care");
    const folder = await createDriveFolder(`Riwayat ${data.module} ${data.stamp} ${new Date().toISOString().replace(/[:.]/g, "-")}`, root);
    await uploadDriveCsv(folder, `riwayat-${data.module}-${data.stamp}.csv`, csv);
    const videos: { id: string; name: string; token: string }[] = [];
    for (const { id, path, name } of available) {
      videos.push({ id, name, token: await sealJob({ accountId: raw.id, path, upload: "", size: 0, folder, name, expires: Date.now() + 2 * 3600 * 1000 }) });
    }
    return { folderUrl: `https://drive.google.com/drive/folders/${folder}`, count: rows.length, videos, missingVideos };
  });

export const startDriveVideo = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ token: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { readJob, startVideo } = await import("./drive-history.server");
    const job = await readJob(data.token);
    if (!job.folder || !job.name || job.upload) throw new Error("Izin transfer tidak valid.");
    return startVideo(job.accountId, job.folder, job.path, job.name);
  });

export const transferDriveVideo = createServerFn({ method: "POST" })
  .inputValidator(input => z.object({ token: z.string().min(1), offset: z.number().int().nonnegative() }).parse(input))
  .handler(async ({ data }) => {
    const { transferVideo } = await import("./drive-history.server");
    return transferVideo(data.token, data.offset);
  });
