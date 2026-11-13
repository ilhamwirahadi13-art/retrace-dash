import { test } from "node:test";
import { strict as assert } from "node:assert";
import { taskForceStatusGroup } from "./taskforce-status";

test("Done filtering excludes Cancel, Waiting and On Progress", () => {
  const rows = [
    { id: "done", status: "Done" },
    { id: "legacy-done", progress: "Selesai" },
    { id: "cancel", status: "Cancel", progress: "Selesai" },
    { id: "waiting", progress: "Menunggu Diterima" },
    { id: "progress", progress: "Sedang Diproses", adminName: "Admin" },
    { id: "other-status", status: "Pending", progress: "Selesai" },
  ];
  assert.deepEqual(rows.filter(row => taskForceStatusGroup(row) === "done").map(row => row.id), ["done", "legacy-done"]);
});