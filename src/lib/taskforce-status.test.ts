import { describe, expect, it } from "vitest";
import { taskForceStatusGroup } from "./taskforce-status";
describe("pending group", () => {
  it("pending reason without final status is pending, not done", () => {
    expect(taskForceStatusGroup({ adminName: "A", progress: "Sedang Diproses", pendingReason: "Stok Kosong" })).toBe("pending");
  });
  it("Done overrides pending", () => {
    expect(taskForceStatusGroup({ status: "Done", pendingReason: "Postponed" })).toBe("done");
  });
});
