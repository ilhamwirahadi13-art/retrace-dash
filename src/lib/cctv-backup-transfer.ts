import { CCTV_BACKUP_SESSION_KEY } from "./cctv-backup";

const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function backupSavedCctv(path: string, onProgress: (percent: number) => void) {
  const session = sessionStorage.getItem(CCTV_BACKUP_SESSION_KEY);
  if (!session) throw new Error("Masuk kembali sebagai Admin Fulfillment, lalu coba cadangkan video lagi.");
  const [{ startCctvBackup }, { transferDriveVideo }] = await Promise.all([
    import("./cctv.functions"), import("./drive-history.functions"),
  ]);
  // An existing answer syncs separately; only start after the exact new attachment is saved.
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await pause(1000);
    const job = await startCctvBackup({ data: { session, path } });
    if (job.status === "waiting") continue;
    if (job.status === "done") return;
    let offset = 0;
    while (offset < job.size) {
      let result: { next: number; done: boolean } | undefined;
      for (let retry = 0; retry < 3; retry++) {
        try {
          result = await transferDriveVideo({ data: { token: job.token, offset } });
          break;
        } catch (error) {
          if (retry === 2) throw error;
          await pause(1000 * (retry + 1));
        }
      }
      if (!result || result.next <= offset || result.next > job.size || result.done !== (result.next === job.size)) {
        throw new Error("Google Drive belum mengonfirmasi salinan video.");
      }
      offset = result.next;
      onProgress(Math.floor(offset / job.size * 100));
    }
    return;
  }
  throw new Error("Video belum tersinkron. Tunggu sebentar lalu coba cadangkan lagi.");
}