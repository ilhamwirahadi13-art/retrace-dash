import type { Account } from "./types";
import { FOLLOW_UP_DISPATCHED } from "./follow-up-dispatched";

export const DRIVE_MODULES = ["pengiriman-ulang", "task-force", FOLLOW_UP_DISPATCHED, "heron", "dispatched", "jne"] as const;
export type DriveModule = typeof DRIVE_MODULES[number];
export const DRIVE_VIDEO_CHUNK = 4 * 1024 * 1024;

/** Match the existing history scope, using identity verified on the server. */
export function ownsDriveHistory(module: DriveModule, row: Record<string, unknown>, account: Pick<Account, "id" | "name" | "position">): boolean {
  if (row["__deleted"] === true) return false;
  if (module === FOLLOW_UP_DISPATCHED && row["workQueue"] !== FOLLOW_UP_DISPATCHED) return false;
  if (module === "task-force" && row["workQueue"] === FOLLOW_UP_DISPATCHED) return false;
  if (module === "dispatched" && !row["submittedAt"]) return false;
  const jne = row["jne"] as Record<string, unknown> | undefined;
  if (module === "jne" && !jne?.["at"]) return false;
  return !!account.position; // Semua akun yang login melihat seluruh riwayat.
}

export function driveUploadPath(location: string): string {
  const url = new URL(location);
  if (!["www.googleapis.com", "content.googleapis.com"].includes(url.hostname) || url.protocol !== "https:" || url.pathname !== "/upload/drive/v3/files" || !url.searchParams.has("upload_id")) throw new Error("Alamat unggahan Drive tidak valid.");
  return url.pathname + url.search;
}