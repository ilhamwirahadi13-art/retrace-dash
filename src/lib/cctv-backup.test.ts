import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cctvBackupFilename, isCctvBackupDestination, mayBackUpCctv } from "./cctv-backup";
import { issueCctvBackupSession, readCctvBackupSession } from "./cctv-backup-session.server";

const id = "DWI-261117-HC-0001";
const row = { adminName: "Admin A", answeredAt: "2026-11-18T10:46:00Z", cctvPath: `${id}/1794998760000-video.mp4` };

test("only the Provio Customer Care Drive may receive the CCTV backup", () => {
  assert.equal(isCctvBackupDestination("proviocustomercare@gmail.com"), true);
  assert.equal(isCctvBackupDestination("koordinattegal@gmail.com"), false);
  assert.equal(isCctvBackupDestination(undefined), false);
});

test("only the assigned Admin Fulfillment can back up a saved CCTV answer", () => {
  assert.equal(mayBackUpCctv("Admin Fulfillment", "Admin A", id, row), true);
  assert.equal(mayBackUpCctv("Admin Fulfillment", "Admin B", id, row), false);
  assert.equal(mayBackUpCctv("Dispatched", "Admin A", id, row), false);
  assert.equal(mayBackUpCctv("Koordinator", "Admin A", id, row), false);
  assert.equal(mayBackUpCctv("Admin Fulfillment", "Admin A", id, { ...row, __deleted: true }), false);
  assert.equal(mayBackUpCctv("Admin Fulfillment", "Admin A", id, { ...row, answeredAt: undefined }), false);
  assert.equal(mayBackUpCctv("Admin Fulfillment", "Admin A", "OTHER-CASE", row), false);
});

test("a re-upload with the same filename has its own backup, while retrying keeps the same name", () => {
  assert.equal(cctvBackupFilename(row.cctvPath), `${id}-1794998760000-video.mp4`);
  assert.notEqual(cctvBackupFilename(`${id}/1794998760001-video.mp4`), cctvBackupFilename(row.cctvPath));
});

test("a backup session cannot be forged for a different account", async () => {
  const secret = "test-only-signing-key";
  const session = await issueCctvBackupSession(secret, "admin-a");
  assert.equal(await readCctvBackupSession(secret, session), "admin-a");
  assert.equal(await readCctvBackupSession(secret, session.replace("admin-a", "admin-b")), null);
  assert.equal(await readCctvBackupSession(secret, session.replace(/\.\d+\./, ".0.")), null);
});