import type { Position } from "./types";
import { canViewCase } from "./access";

export const FOLLOW_UP_DISPATCHED = "follow-up-dispatched";
export const FOLLOW_UP_SESSION_KEY = "provio:follow-up-dispatched-session";
export const FOLLOW_UP_SESSION_SCOPE = "provio:follow-up-dispatched:v1:";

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

type QueueCase = { workQueue?: string | undefined; createdByName?: string | undefined; createdByAccountId?: string | undefined };

export function canViewTaskForceListCase(
  item: QueueCase,
  account: { id: string; position: Position },
  access: { role: "cs" | "gudang"; actorName: string },
  dedicatedQueue: boolean,
): boolean {
  if (dedicatedQueue) return canOpenFollowUpDispatched(account.position) && isFollowUpDispatched(item);
  if (account.position === "Dispatched") return true;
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