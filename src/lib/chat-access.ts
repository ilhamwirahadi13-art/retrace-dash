import type { Position } from "./types";

export function isExternalWorkAccount(position: Position | undefined | null) {
  return position === "Dispatched" || position === "JNE";
}

export function canSendManualChat(position: Position | undefined | null) {
  return position === "Customer Service" || position === "Admin Fulfillment";
}