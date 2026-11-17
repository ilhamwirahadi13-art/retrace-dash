import type { DispatchEntry } from "./dispatch";

/** Only explicit deletion markers count; missing requests may still be loading. */
export function deletedPendingWork(entries: DispatchEntry[], deletedIds: readonly string[]) {
  const deleted = new Set(deletedIds);
  return entries.filter(entry => deleted.has(entry.ticket) && !!entry.submittedAt && !entry.jne);
}