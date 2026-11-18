import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { taskForceStatusGroup } from "./taskforce-status";
describe("pending group", () => {
  test("pending reason without final status is pending, not done", () => {
    assert.equal(taskForceStatusGroup({ adminName: "A", progress: "Sedang Diproses", pendingReason: "Stok Kosong" }), "pending");
  });
  test("Done overrides pending", () => {
    assert.equal(taskForceStatusGroup({ status: "Done", pendingReason: "Postponed" }), "done");
  });
});
