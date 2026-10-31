import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { confirmCustomerFollowUp, sortCustomerFollowUp, type CustomerFollowUp } from "./customer-follow-up";

describe("customer follow up rules", () => {
  test("confirmation records the submitting account and time without changing case status", () => {
    const row: CustomerFollowUp & { status: string } = { status: "Done" };
    const confirmed = confirmCustomerFollowUp(row, { id: "cc-1", name: "PIC CC" }, "2026-10-31T01:37:00Z");
    assert.equal(row.customerFollowedUpAt, undefined);
    assert.equal(confirmed.customerFollowedUpAt, "2026-10-31T01:37:00Z");
    assert.equal(confirmed.customerFollowedUpAccountId, "cc-1");
    assert.equal(confirmed.status, "Done");
  });
  test("every confirmed order sorts below all unconfirmed orders preserving previous order", () => {
    const rows = [{ id: "urgent-confirmed", confirmed: true }, { id: "done-unconfirmed", confirmed: false }, { id: "active-unconfirmed", confirmed: false }, { id: "confirmed-2", confirmed: true }];
    assert.deepEqual(sortCustomerFollowUp(rows, row => row.confirmed).map(row => row.id), ["done-unconfirmed", "active-unconfirmed", "urgent-confirmed", "confirmed-2"]);
  });
  test("a later confirmation never overwrites the first person's confirmation", () => {
    const first = confirmCustomerFollowUp<CustomerFollowUp>({}, { id: "cc-1", name: "CC" }, "2026-10-31T01:37:00Z");
    assert.equal(confirmCustomerFollowUp(first, { id: "cc-2", name: "Other" }, "2026-10-31T02:00:00Z"), first);
  });
});