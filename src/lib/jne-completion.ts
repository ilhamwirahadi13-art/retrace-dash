import type { DispatchEntry } from "./dispatch";
import type { ReshipRequest } from "./types";

/** Reconcile separately synced JNE work with its original Delivered case. */
export function jneCompletionNeeded(request: ReshipRequest, entry: DispatchEntry) {
  if (request.ticket !== entry.ticket || !entry.jne) return false;
  if (request.status === "Selesai") return false;
  // A newer resi from JNE always wins over an older request snapshot. Only a
  // genuine reopen recorded after the JNE update keeps the case active.
  const jneAt = Date.parse(entry.jne.at);
  return !request.history.some((h) => Date.parse(h.at) > jneAt);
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