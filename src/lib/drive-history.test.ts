import { test } from "node:test";
import { strict as assert } from "node:assert";
import { ownsDriveHistory, driveUploadPath, DRIVE_MODULES } from "./drive-history";

const coordinator = { id: "coordinator", name: "Monitor", position: "Koordinator" as const };
test("coordinator can archive everyone's history in all modules", () => {
  for (const module of DRIVE_MODULES) assert.equal(ownsDriveHistory(module, { createdByName: "Other", submittedAt: "2026-11-06", jne: { at: "2026-11-06" }, workQueue: module === "follow-up-dispatched" ? module : undefined }, coordinator), true);
});
test("the shared Task Force export can include Dispatched rows while the dedicated export is restricted", () => {
  const dispatchedRow = { workQueue: "follow-up-dispatched" };
  const customerService = { ...coordinator, position: "Customer Service" as const };
  assert.equal(ownsDriveHistory("task-force", dispatchedRow, customerService), true);
  assert.equal(ownsDriveHistory("follow-up-dispatched", dispatchedRow, customerService), false);
  assert.equal(ownsDriveHistory("follow-up-dispatched", { caseCategory: "Checked" }, coordinator), false);
});
test("every signed-in account can export any person's case", () => {
  assert.equal(ownsDriveHistory("heron", { createdByName: "Other" }, { ...coordinator, position: "Customer Service" }), true);
  assert.equal(ownsDriveHistory("heron", { createdByName: "Monitor" }, { ...coordinator, position: "Customer Service" }), true);
});
test("deleted cases and unsubmitted work cannot be archived", () => {
  assert.equal(ownsDriveHistory("heron", { __deleted: true }, coordinator), false);
  assert.equal(ownsDriveHistory("dispatched", {}, coordinator), false);
  assert.equal(ownsDriveHistory("jne", { submittedAt: "2026-11-06" }, coordinator), false);
});
test("resumable uploads accept only Drive upload endpoints", () => {
  assert.equal(driveUploadPath("https://www.googleapis.com/upload/drive/v3/files?upload_id=123"), "/upload/drive/v3/files?upload_id=123");
  assert.throws(() => driveUploadPath("https://evil.example/upload/drive/v3/files?upload_id=123"));
});