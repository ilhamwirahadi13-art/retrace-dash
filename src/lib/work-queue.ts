import type { DispatchEntry } from "./dispatch";
import { isCaseDone, type ReshipRequest } from "./types";

export function dispatchedQueue(requests: ReshipRequest[], entries: DispatchEntry[]) {
  const submitted = new Set(entries.map((entry) => entry.ticket));
  return requests.filter(
    (request) =>
      request.trackingNo?.trim() &&
      ["Dispatched", "Dikirim"].includes(request.status) &&
      !submitted.has(request.ticket),
  );
}

export function jneQueue(requests: ReshipRequest[], entries: DispatchEntry[]) {
  const tickets = new Set(requests.filter((request) => !isCaseDone(request)).map((request) => request.ticket));
  return entries.filter((entry) => tickets.has(entry.ticket) && !entry.jne);
}