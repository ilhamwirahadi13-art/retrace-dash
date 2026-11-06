import type { Account } from "./types";

export const DRIVE_MODULES = ["pengiriman-ulang", "task-force", "heron", "dispatched", "jne"] as const;
export type DriveModule = typeof DRIVE_MODULES[number];
export const DRIVE_VIDEO_CHUNK = 4 * 1024 * 1024;

/** Match the existing history scope, using identity verified on the server. */
export function ownsDriveHistory(module: DriveModule, row: Record<string, unknown>, account: Pick<Account, "id" | "name" | "position">): boolean {
  if (row["__deleted"] === true) return false;
  if (module === "dispatched" && !row["submittedAt"]) return false;
  const jne = row["jne"] as Record<string, unknown> | undefined;
  if (module === "jne" && !jne?.["at"]) return false;
  if (account.position === "Koordinator") return true;
  if (module === "dispatched") return row["accountId"] ? row["accountId"] === account.id : row["pic"] === account.name;
  if (module === "jne") return jne?.["accountId"] ? jne["accountId"] === account.id : jne?.["by"] === account.name;
  if (module === "pengiriman-ulang") return row["createdBy"] === account.id || row["acceptedByAccountId"] === account.id || [row["createdByName"], row["acceptedBy"], row["acceptedByDisplay"], row["dispatchedBy"]].includes(account.name);
  return [row["createdByName"], row["adminName"], row["adminDisplayName"]].includes(account.name);
}

export function driveUploadPath(location: string): string {
  const url = new URL(location);
  if (!["www.googleapis.com", "content.googleapis.com"].includes(url.hostname) || url.protocol !== "https:" || url.pathname !== "/upload/drive/v3/files" || !url.searchParams.has("upload_id")) throw new Error("Alamat unggahan Drive tidak valid.");
  return url.pathname + url.search;
}