import { canWorkCase } from "./access";

export const CCTV_BACKUP_SESSION_KEY = "provio-cctv-backup-session";
// Keep the Drive account pinned so relinking cannot silently redirect recordings.
export const CCTV_BACKUP_DRIVE_OWNER = "proviocustomercare@gmail.com";

export function isCctvBackupDestination(email: string | undefined) {
  return email?.trim().toLowerCase() === CCTV_BACKUP_DRIVE_OWNER;
}

export function mayBackUpCctv(position: string, name: string, id: string, row: Record<string, unknown>) {
  const handler = row["adminName"];
  return position === "Admin Fulfillment" && row["__deleted"] !== true &&
    typeof handler === "string" && !!handler.trim() && !!row["answeredAt"] &&
    typeof row["cctvPath"] === "string" && row["cctvPath"].startsWith(`${id}/`) &&
    canWorkCase({ handledBy: handler }, { position, role: "gudang", actorName: name });
}

export function cctvBackupFilename(path: string) {
  return path.replace("/", "-");
}