import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { taskForceRecapFields, taskForceStatusGroup } from "./taskforce-status";
describe("pending group", () => {
  test("pending reason without final status is pending, not done", () => {
    assert.equal(taskForceStatusGroup({ adminName: "A", progress: "Sedang Diproses", pendingReason: "Stok Kosong" }), "pending");
  });
  test("Done overrides pending", () => {
    assert.equal(taskForceStatusGroup({ status: "Done", pendingReason: "Postponed" }), "done");
  });
  test("new cases awaiting acceptance are Waiting, not Done", () => {
    assert.equal(taskForceStatusGroup({ progress: "Menunggu Diterima" }), "waiting");
  });
  test("cancelled cases remain Cancel even when their progress is Selesai", () => {
    assert.equal(taskForceStatusGroup({ status: "Cancel", progress: "Selesai" }), "cancel");
  });
  test("recaps keep Cancel separate from Done and retain a Pending reason", () => {
    assert.equal(taskForceRecapFields({ status: "Cancel", progress: "Selesai" }).statusLabel, "Cancel");
    assert.equal(taskForceRecapFields({ progress: "Sedang Diproses", pendingReason: "Stok Kosong" }).statusLabel, "Pending: Stok Kosong");
  });
});
