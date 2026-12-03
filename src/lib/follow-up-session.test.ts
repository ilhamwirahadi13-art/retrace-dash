import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { followUpSessionUsable, isFollowUpSessionError } from "./follow-up-session";

describe("Follow Up session preflight", () => {
  it("requires reauthentication at the twelve-hour session expiry", () => {
    const loginTime = 1_000;
    const expiry = loginTime + 12 * 60 * 60 * 1000;
    const token = `customer-service.${expiry}.signature`;
    assert.equal(followUpSessionUsable(token, "customer-service", expiry - 1), true);
    assert.equal(followUpSessionUsable(token, "customer-service", expiry), false);
    assert.equal(followUpSessionUsable(token, "customer-service", expiry + 1), false);
  });
  it("does not reuse another account's session or a missing session", () => {
    assert.equal(followUpSessionUsable("other.2000.signature", "customer-service", 1000), false);
    assert.equal(followUpSessionUsable(null, "customer-service", 1000), false);
    assert.equal(followUpSessionUsable("customer-service.invalid.signature", "customer-service", 1000), false);
  });
  it("reauthenticates only session rejection, not duplicate or storage failures", () => {
    assert.equal(isFollowUpSessionError(new Error("Sesi Follow Up Dispatched tidak aktif. Silakan masuk kembali.")), true);
    assert.equal(isFollowUpSessionError(new Error("Nomor order ini sudah memiliki case Follow Up.")), false);
    assert.equal(isFollowUpSessionError(new Error("Case belum bisa disimpan.")), false);
  });
});