import type { Position } from "./types";

export function isExternalWorkAccount(position: Position | undefined | null) {
  return position === "Dispatched" || position === "JNE";
}

export function canSendManualChat(position: Position | undefined | null) {
  return position === "Customer Service" || position === "Admin Fulfillment";
}

export function followUpDispatchedChatRole(
  item: { createdByAccountId?: string | undefined; handledByAccountId?: string | undefined },
  account?: { id: string; position?: string | null | undefined } | null,
): "cs" | "gudang" | undefined {
  if (!account?.id) return undefined;
  if (account.position === "Customer Service" && item.createdByAccountId === account.id) return "cs";
  if (account.position === "Dispatched" && item.handledByAccountId === account.id) return "gudang";
  return undefined;
}