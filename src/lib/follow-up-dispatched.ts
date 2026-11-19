import type { Position } from "./types";

export const FOLLOW_UP_DISPATCHED = "follow-up-dispatched";
export const FOLLOW_UP_SESSION_KEY = "provio:follow-up-dispatched-session";
export const FOLLOW_UP_SESSION_SCOPE = "provio:follow-up-dispatched:v1:";

export function routesToFollowUpDispatched(category: string): boolean {
  return ["checked", "in dispatch", "dispatched", "sudah kirim"].includes(category.trim().toLowerCase());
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
  return canSubmitFollowUpDispatched(position) || canWorkFollowUpDispatched(position) || position === "Koordinator";
}

export function canViewFollowUpDispatchedInQueue(
  item: { createdByAccountId?: string | undefined },
  account: { id: string; position: Position },
): boolean {
  return canWorkFollowUpDispatched(account.position) || account.position === "Koordinator" ||
    (canSubmitFollowUpDispatched(account.position) && item.createdByAccountId === account.id);
}

export function keepOrdinaryTaskForceWrite(
  incoming: Record<string, unknown>, existing?: Record<string, unknown>,
): boolean {
  return existing?.["workQueue"] !== FOLLOW_UP_DISPATCHED && incoming["workQueue"] !== FOLLOW_UP_DISPATCHED &&
    (existing !== undefined || !routesToFollowUpDispatched(String(incoming["caseCategory"] ?? "")));
}