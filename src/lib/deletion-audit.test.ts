import { test } from "node:test";
import { strict as assert } from "node:assert";
import { deletionMarker } from "./deletion-audit";

const account = { id: "account-1", name: "Ilham", position_name: "Koordinator" };
test("deletion records the submitting account separately from PIC and server time", () => {
  const marker = deletionMarker({ orderNo: "R8993137711197", adminName: "PIC lain" }, account, "2026-11-17T04:10:00Z");
  assert.equal(marker.deletedByAccountId, "account-1");
  assert.equal(marker.deletedByName, "Ilham");
  assert.equal(marker.deletedAt, "2026-11-17T04:10:00Z");
  assert.equal(marker.orderNo, "R8993137711197");
});
test("repeat deletion preserves the original actor and time", () => {
  const original = deletionMarker(null, account, "2026-11-17T04:10:00Z");
  assert.deepEqual(deletionMarker(original, { ...account, name: "Akun lain" }, "2026-11-18T00:00:00Z"), original);
});
test("legacy deletion never invents an actor", () => {
  const original = { __deleted: true, deletedAt: "2026-11-17T00:53:00Z" };
  assert.deepEqual(deletionMarker(original, account, "2026-11-18T00:00:00Z"), original);
});