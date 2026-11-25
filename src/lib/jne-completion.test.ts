import { test } from "node:test";
import { strict as assert } from "node:assert";
import { completeJneRequest, jneCompletionNeeded } from "./jne-completion";
import type { ReshipRequest } from "./types";
import type { DispatchEntry } from "./dispatch";

const request = { ticket: "JNE-CASE", status: "Dikirim", history: [] } as unknown as ReshipRequest;
const entry: DispatchEntry = {
  ticket: "JNE-CASE", pic: "Dispatched PIC", trackingNo: "OLD", status: "Done",
  submittedAt: "2026-11-23T03:00:00.000Z",
  jne: { receiverName: "Penerima", newAwb: "NEW", ongkir: 25000, by: "JNE PIC", at: "2026-11-23T04:00:00.000Z" },
};

test("Delivered becomes Done after a JNE update, including independently synced work", () => {
  assert.equal(jneCompletionNeeded(request, entry), true);
  const done = completeJneRequest(request, { newAwb: "NEW", by: "JNE PIC" }, "2026-11-23T04:00:00.000Z", "Akun JNE");
  assert.equal(done.status, "Selesai");
  assert.equal(done.trackingNo, "NEW");
  assert.equal(done.history.at(-1)?.status, "Selesai");
  assert.equal(done.history.at(-1)?.actor, "JNE PIC");
  assert.equal(jneCompletionNeeded(done, entry), false);
});

test("Delivered without submitted JNE work stays active", () => {
  const { jne: _jne, ...waiting } = entry;
  assert.equal(jneCompletionNeeded(request, waiting), false);
});

test("JNE reconciliation does not complete reopened or unrelated cases", () => {
  const reopened = { ...request, status: "Menunggu Diproses", history: [{ at: "2026-11-23T05:00:00.000Z", status: "Menunggu Diproses" }] } as unknown as ReshipRequest;
  assert.equal(jneCompletionNeeded(reopened, entry), false);
  assert.equal(jneCompletionNeeded(request, { ...entry, ticket: "OTHER" }), false);
});
test("A stale Waiting snapshot older than the JNE resi becomes Done", () => {
  const stale = { ...request, status: "Menunggu Diproses", history: [{ at: "2026-11-23T01:00:00.000Z", status: "Menunggu Diproses" }] } as unknown as ReshipRequest;
  assert.equal(jneCompletionNeeded(stale, entry), true);
});
