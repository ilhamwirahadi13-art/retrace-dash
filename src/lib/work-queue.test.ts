import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { dispatchedQueue, jneQueue } from "./work-queue";
import type { ReshipRequest } from "./types";
import type { DispatchEntry } from "./dispatch";

describe("completed work leaves active external queues", () => {
  const requests = [
    { ticket: "done", status: "Selesai", trackingNo: "DONE" },
    { ticket: "active", status: "Dispatched", trackingNo: "ACTIVE" },
  ] as ReshipRequest[];
  test("Done cannot remain in Dispatched pending", () => {
    assert.deepEqual(dispatchedQueue(requests, []).map((r) => r.ticket), ["active"]);
  });
  test("Done cannot remain in JNE pending without affecting submitted history", () => {
    const entries = [{ ticket: "done" }, { ticket: "active" }] as DispatchEntry[];
    assert.deepEqual(jneQueue(requests, entries).map((e) => e.ticket), ["active"]);
    assert.equal(entries.length, 2);
  });
});