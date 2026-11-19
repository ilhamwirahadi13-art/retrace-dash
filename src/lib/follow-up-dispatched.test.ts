import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { issueCctvBackupSession, issueScopedAccountSession, readScopedAccountSession } from "./cctv-backup-session.server";
import { canOpenFollowUpDispatched, canSubmitFollowUpDispatched, canViewTaskForceListCase, canWorkFollowUpDispatched, FOLLOW_UP_DISPATCHED, FOLLOW_UP_SESSION_SCOPE, isFollowUpDispatched, keepOrdinaryTaskForceWrite, routesToFollowUpDispatched, taskForceWorkPosition } from "./follow-up-dispatched";
import { POSITIONS, sortByPriority } from "./types";

describe("Follow Up Dispatched", () => {
  for (const category of ["Checked", "In Dispatch", "In Dispatched", "Dispatched", "Sudah Kirim", "Sudah KIRIM"]) {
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

  it("only opens the dedicated queue to Dispatched and Koordinator", () => {
    assert.deepEqual(POSITIONS.filter(canOpenFollowUpDispatched).sort(), ["Dispatched", "Koordinator"]);
    const item = { workQueue: FOLLOW_UP_DISPATCHED };
    const access = { role: "gudang", actorName: "A" } as const;
    assert.deepEqual(POSITIONS.filter(position => canViewTaskForceListCase(item, { id: "a", position }, access, true)).sort(), ["Dispatched", "Koordinator"]);
    assert.equal(canViewTaskForceListCase({}, { id: "a", position: "Dispatched" }, access, true), false);
  });

  it("shows both teams' cases in a single list without changing Customer Service ownership scope", () => {
    const ordinary = { createdByName: "CS" };
    const dispatched = { ...ordinary, createdByAccountId: "creator", workQueue: FOLLOW_UP_DISPATCHED };
    const rows = [ordinary, dispatched];
    const cs = { role: "cs", actorName: "CS" } as const;
    assert.deepEqual(rows.filter(row => canViewTaskForceListCase(row, { id: "creator", position: "Customer Service" }, cs, false)), rows);
    assert.equal(canViewTaskForceListCase(dispatched, { id: "other", position: "Customer Service" }, cs, false), false);
    for (const position of ["Admin Fulfillment", "Koordinator", "Dispatched"] as const) {
      assert.deepEqual(rows.filter(row => canViewTaskForceListCase(row, { id: "staff", position }, { role: "gudang", actorName: "Staff" }, false)), rows);
    }
    assert.deepEqual(rows.map(taskForceWorkPosition), ["Admin Fulfillment", "Dispatched"]);
  });

  it("sorts the shared list by the six-hour ordinary and eight-hour Dispatched deadlines", () => {
    const dispatched = { createdAt: "2026-11-19T01:00:00Z", workQueue: FOLLOW_UP_DISPATCHED };
    const ordinary = { createdAt: "2026-11-19T02:00:00Z", workQueue: undefined };
    assert.deepEqual(sortByPriority([dispatched, ordinary], Date.parse("2026-11-19T07:30:00Z"), row => isFollowUpDispatched(row) ? "Dispatched" : undefined), [ordinary, dispatched]);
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