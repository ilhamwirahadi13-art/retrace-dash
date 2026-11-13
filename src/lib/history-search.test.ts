import { test } from "node:test";
import { strict as assert } from "node:assert";
import { validateHistorySearch } from "./history-search";

test("FU Customer Done navigation preserves the Done filter", () => {
  assert.deepEqual(validateHistorySearch({ modul: "task-force", status: "done" }), { modul: "task-force", status: "done" });
});
test("CCTV Done navigation preserves the Done filter", () => {
  assert.deepEqual(validateHistorySearch({ modul: "heron", status: "done" }), { modul: "heron", status: "done" });
});