import type { DispatchEntry } from "./dispatch";
import type { ReshipRequest } from "./types";

/** Reconcile separately synced JNE work with its original Delivered case. */
export function jneCompletionNeeded(request: ReshipRequest, entry: DispatchEntry) {
  return request.ticket === entry.ticket && request.status === "Dikirim" && !!entry.jne;
}

export function completeJneRequest(
  request: ReshipRequest,
  input: { newAwb: string; by?: string },
  at: string,
  actorName: string,
): ReshipRequest {
  const actor = input.by?.trim() || actorName;
  const text = `Update JNE selesai — Status Case: Done — No. resi terbaru: ${input.newAwb}`;
  return {
    ...request,
    trackingNo: input.newAwb,
    status: "Selesai",
    history: [...request.history, { at, status: "Selesai", actor, role: "gudang", note: text }],
    chat: [...(request.chat ?? []), { id: `jne-done-${request.ticket}-${at}`, at, role: "gudang", actor, text }],
  };
}