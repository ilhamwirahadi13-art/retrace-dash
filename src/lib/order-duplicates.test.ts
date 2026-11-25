import { test } from "node:test";
import { strict as assert } from "node:assert";
import { rejectDuplicateCreates } from "./order-duplicates";

test("A new case with an order number already in use is rejected", () => {
  const r = rejectDuplicateCreates([{ id: "B", data: { orderNo: " 5871 " } }], new Set(["5871"]));
  assert.deepEqual(r.accepted, []);
  assert.equal(r.rejected[0]?.id, "B");
});

test("Two new cases with the same order number in one batch keep only the first", () => {
  const r = rejectDuplicateCreates([{ id: "A", data: { orderNo: "X1" } }, { id: "B", data: { poNumber: "x1" } }], new Set());
  assert.deepEqual(r.accepted.map((x) => x.id), ["A"]);
});

test("A new case with a different order number is accepted", () => {
  const r = rejectDuplicateCreates([{ id: "A", data: { orderNo: "NEW" } }], new Set(["OLD"]));
  assert.equal(r.accepted.length, 1);
});
