import { test } from "node:test";
import { strict as assert } from "node:assert";
import { applyCaseEdit, canEditCase, preserveCaseInputs, validateCasePatch } from "./case-edit";
const account = { id: "coordinator-1", name: "Koordinator Tegal", position_name: "Koordinator" };
test("only Koordinator can edit, all other roles are denied", () => {
  assert.equal(canEditCase("Koordinator"), true);
  for (const role of ["Customer Service", "Admin Fulfillment", "Dispatched", "JNE", undefined]) {
    assert.equal(canEditCase(role), false);
    assert.throws(() => applyCaseEdit("heron", {}, { orderNo: "123" }, { ...account, position_name: role ?? "" }, "now"));
  }
});
test("edits retain status, owner, dates, chat and log verified actor", () => {
  const old = { orderNo: "old", status: "Done", chat: ["hello"], createdAt: "original", createdBy: "cs-1" };
  const next = applyCaseEdit("heron", old, { orderNo: "new" }, account, "2026-11-18T07:15:00Z");
  assert.equal(next["orderNo"], "new");
  for (const key of ["status", "chat", "createdAt", "createdBy"]) assert.deepEqual(next[key], old[key as keyof typeof old]);
  assert.deepEqual(next["editHistory"], [{ at: "2026-11-18T07:15:00Z", accountId: "coordinator-1", name: "Koordinator Tegal", fields: ["orderNo"] }]);
});
test("deleted cases and protected fields cannot be edited", () => {
  assert.throws(() => applyCaseEdit("heron", { __deleted: true }, { orderNo: "123" }, account, "now"));
  for (const key of ["status", "createdAt", "createdBy", "chat", "editHistory"]) assert.throws(() => validateCasePatch("heron", { [key]: "fake" }));
});
test("ordinary sync preserves coordinator edited data but allows work updates", () => {
  const next = preserveCaseInputs("taskforce", { orderNo: "forged", notes: "forged", status: "Done", sku: "answer", editHistory: [] }, { orderNo: "verified", notes: "CS", editHistory: [account] });
  assert.equal(next["orderNo"], "verified"); assert.equal(next["notes"], "CS");
  assert.equal(next["status"], "Done"); assert.equal(next["sku"], "answer"); assert.deepEqual(next["editHistory"], [account]);
});
test("reship edit preserves JNE and budget/phone rules", () => {
  const next = applyCaseEdit("requests", {}, { phone: "08123456789", reshipReason: "Produk Kurang", poNumber: "123" }, account, "now");
  assert.equal(next["phone"], "+628123456789"); assert.equal(next["courier"], "JNE"); assert.equal(next["budgetCode"], "ID03407507"); assert.equal(next["awb"], "K123");
});