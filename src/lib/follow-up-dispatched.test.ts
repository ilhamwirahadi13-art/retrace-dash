import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { issueCctvBackupSession, issueScopedAccountSession, readScopedAccountSession } from "./cctv-backup-session.server";
import { canSubmitFollowUpDispatched, canViewFollowUpDispatchedInQueue, canWorkFollowUpDispatched, FOLLOW_UP_DISPATCHED, FOLLOW_UP_SESSION_SCOPE, isFollowUpDispatched, keepOrdinaryTaskForceWrite, routesToFollowUpDispatched } from "./follow-up-dispatched";

describe("Follow Up Dispatched", () => {
  for (const category of ["Checked", "In Dispatch", "Dispatched", "Sudah Kirim", "Sudah KIRIM"]) {
    it(`routes ${category} to the Dispatched follow-up queue`, () => {
      assert.equal(routesToFollowUpDispatched(category), true);
    });
  }

  it("keeps the other categories in Follow Up Case Customer", () => {
    assert.deepEqual(["Pending", "In Checking", "Picked", "Atur Pengiriman"].map(routesToFollowUpDispatched), [false, false, false, false]);
  });

  it("leaves existing Checked cases in their original queue", () => {
    assert.equal(isFollowUpDispatched({}), false);
    assert.equal(keepOrdinaryTaskForceWrite({ caseCategory: "Checked" }, { caseCategory: "Checked" }), true);
  });

  it("only lets Customer Care submit a routed request and Dispatched work it", () => {
    const positions = ["Customer Service", "Dispatched", "Admin Fulfillment", "Koordinator", "JNE"];
    assert.deepEqual(positions.filter(canSubmitFollowUpDispatched), ["Customer Service"]);
    assert.deepEqual(positions.filter(canWorkFollowUpDispatched), ["Dispatched"]);
  });

  it("shows Customer Care only their own cases in the new active queue", () => {
    const item = { createdByAccountId: "creator" };
    assert.equal(canViewFollowUpDispatchedInQueue(item, { id: "creator", position: "Customer Service" }), true);
    assert.equal(canViewFollowUpDispatchedInQueue(item, { id: "other", position: "Customer Service" }), false);
    assert.equal(canViewFollowUpDispatchedInQueue(item, { id: "operator", position: "Dispatched" }), true);
  });

  it("does not allow ordinary sync to create or overwrite routed cases", () => {
    assert.equal(keepOrdinaryTaskForceWrite({ caseCategory: "In Dispatch" }), false);
    assert.equal(keepOrdinaryTaskForceWrite({ workQueue: FOLLOW_UP_DISPATCHED }), false);
    assert.equal(keepOrdinaryTaskForceWrite({ status: "Done" }, { workQueue: FOLLOW_UP_DISPATCHED }), false);
  });

  it("does not accept a CCTV token or an altered account identity", async () => {
    const secret = "test-signing-key";
    const token = await issueScopedAccountSession(secret, "dispatched-id", FOLLOW_UP_SESSION_SCOPE);
    assert.equal(await readScopedAccountSession(secret, token, FOLLOW_UP_SESSION_SCOPE), "dispatched-id");
    assert.equal(await readScopedAccountSession(secret, token.replace("dispatched-id", "other-id"), FOLLOW_UP_SESSION_SCOPE), null);
    assert.equal(await readScopedAccountSession(secret, await issueCctvBackupSession(secret, "admin-id"), FOLLOW_UP_SESSION_SCOPE), null);
  });
});