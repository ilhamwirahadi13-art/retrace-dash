import { test } from "node:test";
import { strict as assert } from "node:assert";
import { historyStatusFilter, validateHistorySearch } from "./history-search";

test("FU Customer Done navigation preserves the Done filter", () => {
  assert.deepEqual(validateHistorySearch({ modul: "task-force", status: "done" }), { modul: "task-force", status: "done" });
});
test("Follow Up Dispatched Done navigation selects only Done", () => {
  const search = validateHistorySearch({ modul: "follow-up-dispatched", status: "done" });
  assert.deepEqual(search, { modul: "follow-up-dispatched", status: "done" });
  assert.equal(historyStatusFilter("follow-up-dispatched", search.status), "done");
});
test("CCTV Done navigation preserves the Done filter", () => {
  assert.deepEqual(validateHistorySearch({ modul: "heron", status: "done" }), { modul: "heron", status: "done" });
});
test("Pengiriman Ulang Done navigation selects Selesai, while normal Riwayat includes all statuses", () => {
  const search = validateHistorySearch({ modul: "pengiriman-ulang", status: "done" });
  assert.deepEqual(search, { modul: "pengiriman-ulang", status: "done" });
  assert.equal(historyStatusFilter("pengiriman-ulang", search.status), "Selesai");
  assert.equal(historyStatusFilter("pengiriman-ulang"), "all");
});