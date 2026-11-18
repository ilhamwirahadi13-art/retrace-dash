import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { canViewCaseDetail, canViewCase, canWorkCase, canViewHistory } from "./access";
import { POSITIONS } from "./types";

describe("case details are separate from work access", () => {
  for (const position of POSITIONS) {
    test(`${position} can view case details without assignment`, () => {
      assert.equal(canViewCaseDetail(position), true);
    });
  }
  test("signed-out visitors do not gain detail access", () => {
    assert.equal(canViewCaseDetail(undefined), false);
    assert.equal(canViewCaseDetail(null), false);
  });
  test("viewing another admin's case does not grant work access", () => {
    const owner = { handledBy: "Other admin", handledByAccountId: "other-account" };
    assert.equal(canViewCaseDetail("Admin Fulfillment"), true);
    assert.equal(canWorkCase(owner, { role: "gudang", position: "Admin Fulfillment", actorName: "Admin", accountId: "current-account" }), false);
  });
  test("placeholder handler names count as unassigned so admins can answer", () => {
    for (const handler of ["Tim Operasional", "Tim Gudang", "Admin Gudang"]) {
      const owner = { handledBy: handler };
      assert.equal(
        canWorkCase(owner, { role: "gudang", position: "Admin Fulfillment", actorName: "Admin Fulfillment Tegal" }),
        true,
        handler,
      );
    }
  });
  test("viewing another CS case does not grant participation", () => {
    assert.equal(canViewCaseDetail("Customer Service"), true);
    assert.equal(canViewCase({ createdByName: "Other CS" }, { role: "cs", position: "Customer Service", actorName: "CS" }), false);
  });
});
describe("unduh Magpie", () => {
  test("hanya Admin Fulfillment", async () => {
    const { canDownloadMagpie } = await import("./access");
    assert.equal(canDownloadMagpie("Admin Fulfillment"), true);
    for (const p of ["Customer Service", "Koordinator", "Dispatched", "JNE", undefined]) assert.equal(canDownloadMagpie(p), false);
  });
});

describe("history monitoring", () => {
  for (const module of ["pengiriman-ulang", "task-force", "heron", "dispatched", "jne"]) {
    test(`Koordinator sees other accounts' ${module} history`, () => {
      assert.equal(canViewHistory("Koordinator", false), true);
    });
  }
  test("every signed-in role sees all accounts' history", () => {
    for (const position of POSITIONS) {
      assert.equal(canViewHistory(position, false), true);
      assert.equal(canViewHistory(position, true), true);
    }
  });
  test("signed-out visitors have no history access", () => {
    assert.equal(canViewHistory(undefined, true), false);
    assert.equal(canViewHistory(undefined, false), false);
    assert.equal(canViewHistory(null, false), false);
  });
});
