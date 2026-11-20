import type { Position } from "./types";
import { canViewCase } from "./access";
import { isCaseDone } from "./types";
import type { TfCase, TfStatus } from "./taskforce";
import { z } from "zod";

export const FOLLOW_UP_DISPATCHED = "follow-up-dispatched";
export const FOLLOW_UP_SESSION_KEY = "provio:follow-up-dispatched-session";
export const FOLLOW_UP_SESSION_SCOPE = "provio:follow-up-dispatched:v1:";

export const dispatchedAssigneeName = z.string().trim().min(2, "Nama petugas wajib diisi.").max(100);
export const DISPATCHED_CHAT_MAX_LENGTH = 2000;

export type DispatchedCaseAction = DispatchedWorkAction | { kind: "chat"; text: string };

export const DISPATCHED_PENDING_REASONS = ["Belum diterima tim outbond", "Tidak ada riwayat handover ke 3PL"] as const;
export type DispatchedPendingReason = (typeof DISPATCHED_PENDING_REASONS)[number];

export type DispatchedWorkAction =
  | { kind: "assign"; assigneeName: string }
  | { kind: "start" }
  | { kind: "answer"; status?: TfStatus | undefined; pendingReason?: DispatchedPendingReason | undefined; notes?: string | undefined };

export function applyDispatchedWork(
  row: TfCase, action: DispatchedWorkAction, account: { id: string; name: string }, at: string, updateId: string,
): TfCase {
  if (isCaseDone(row)) throw new Error("Case sudah selesai.");
  const by = action.kind === "assign" ? dispatchedAssigneeName.parse(action.assigneeName) : row.adminDisplayName || row.adminName || account.name;
  const appendUpdate = (text: string): TfCase["chat"] => [...row.chat, { id: updateId, at, role: "gudang", actor: by, text }];
  if (action.kind === "assign") {
    if (row.handledByAccountId) throw new Error("Case sudah diterima petugas Dispatched.");
    return { ...row, handledByAccountId: account.id, adminName: account.name, adminDisplayName: by, progress: "Diterima", chat: appendUpdate(`Case diterima oleh ${by} (Dispatched).`) };
  }
  if (row.handledByAccountId !== account.id) throw new Error("Hanya petugas Dispatched yang menerima case ini yang dapat mengerjakannya.");
  if (action.kind === "start") {
    if (row.progress !== "Diterima") throw new Error("Case tidak lagi berstatus Diterima.");
    return { ...row, progress: "Sedang Diproses", chat: appendUpdate(`Status case diperbarui menjadi Sedang Diproses — Last Update By ${by}`) };
  }
  if (!action.status && !action.pendingReason) throw new Error("Pilih Status atau Status Pending.");
  const result = action.status ?? `Pending (${action.pendingReason})`;
  const text = `Jawaban Dispatched — Status: ${result}${action.notes ? ` | Catatan: ${action.notes}` : ""}`;
  return {
    ...row, warehouseNotes: action.notes,
    status: action.status, pendingReason: action.status ? undefined : action.pendingReason,
    progress: action.status ? "Selesai" : "Sedang Diproses",
    answeredAt: action.status ? at : undefined, answeredBy: action.status ? by : undefined, chat: appendUpdate(text),
  };
}

export function routesToFollowUpDispatched(category: string): boolean {
  return ["checked", "in dispatch", "in dispatched", "dispatched", "sudah kirim"].includes(category.trim().toLowerCase());
}

export function isFollowUpDispatched(item: { workQueue?: string | undefined }): boolean {
  return item.workQueue === FOLLOW_UP_DISPATCHED;
}

export function canSubmitFollowUpDispatched(position?: Position | string | null): boolean {
  return position === "Customer Service";
}

export function canWorkFollowUpDispatched(position?: Position | string | null): boolean {
  return position === "Dispatched";
}

export function canOpenFollowUpDispatched(position?: Position | null): boolean {
  return canWorkFollowUpDispatched(position) || position === "Koordinator";
}

// Role Dispatched hanya bekerja lewat antrean Follow Up Dispatched;
// kartu dan halaman Follow Up Case Customer tidak bisa diaksesnya.
export function canOpenTaskForceList(position?: Position | null): boolean {
  return position !== "Dispatched";
}

type QueueCase = { workQueue?: string | undefined; createdByName?: string | undefined; createdByAccountId?: string | undefined };

export function canViewTaskForceListCase(
  item: QueueCase,
  account: { id: string; position: Position },
  access: { role: "cs" | "gudang"; actorName: string },
  dedicatedQueue: boolean,
): boolean {
  if (dedicatedQueue) return canOpenFollowUpDispatched(account.position) && isFollowUpDispatched(item);
  if (account.position === "Dispatched") return isFollowUpDispatched(item);
  if (account.position === "Admin Fulfillment" && isFollowUpDispatched(item)) return false;
  if (account.position === "Customer Service" && item.createdByAccountId) return item.createdByAccountId === account.id;
  return canViewCase(item, { ...access, position: account.position });
}

export function taskForceWorkPosition(item: QueueCase): "Dispatched" | "Admin Fulfillment" {
  return isFollowUpDispatched(item) ? "Dispatched" : "Admin Fulfillment";
}

export function keepOrdinaryTaskForceWrite(
  incoming: Record<string, unknown>, existing?: Record<string, unknown>,
): boolean {
  return existing?.["workQueue"] !== FOLLOW_UP_DISPATCHED && incoming["workQueue"] !== FOLLOW_UP_DISPATCHED &&
    (existing !== undefined || !routesToFollowUpDispatched(String(incoming["caseCategory"] ?? "")));
}