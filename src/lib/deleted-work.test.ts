import { test } from "node:test";
import { strict as assert } from "node:assert";
import { deletedPendingWork } from "./deleted-work";
import type { DispatchEntry } from "./dispatch";

test("deleted requests with pending JNE work remain identifiable without restoring requests", () => {
  const entries = [
    { ticket: "deleted", submittedAt: "2026-11-17T00:14:00Z" },
    { ticket: "loading", submittedAt: "2026-11-17T00:14:00Z" },
    { ticket: "completed", submittedAt: "2026-11-17T00:14:00Z", jne: { at: "2026-11-17T01:00:00Z" } },
    { ticket: "unsubmitted" },
  ] as DispatchEntry[];
  assert.deepEqual(deletedPendingWork(entries, ["deleted", "completed", "unsubmitted"]).map(e => e.ticket), ["deleted"]);
  assert.equal(entries.length, 4);
});
test("a missing request without a deletion marker is not classified as deleted", () => {
  assert.deepEqual(deletedPendingWork([{ ticket: "missing", submittedAt: "2026-11-17T00:14:00Z" }] as DispatchEntry[], []), []);
});