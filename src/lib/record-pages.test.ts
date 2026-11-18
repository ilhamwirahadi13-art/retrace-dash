import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readRecordPages, readSelectedRecords } from "./record-pages";

test("a full sync includes rows beyond the first 1000, including deletion markers", async () => {
  const records = Array.from({ length: 1001 }, (_, i) => ({ id: String(i).padStart(4, "0"), deleted: i === 1000 }));
  const rows = await readRecordPages(async (after, size) => records.filter(r => after === undefined || r.id > after).slice(0, size));
  assert.equal(rows.length, 1001);
  assert.deepEqual(rows.at(-1), { id: "1000", deleted: true });
});

test("a failed later page does not return an incomplete snapshot", async () => {
  await assert.rejects(readRecordPages(async after => {
    if (after) throw new Error("page unavailable");
    return [{ id: "001" }];
  }, 1), /page unavailable/);
});

test("Drive batches large selections and retains the requested row order", async () => {
  const ids = Array.from({ length: 1001 }, (_, i) => `T-${1001 - i}`);
  const rows = await readSelectedRecords([...ids, ids[0] ?? ""], async batch => {
    assert.ok(batch.length <= 100);
    return [...batch].reverse().map(id => ({ id }));
  });
  assert.deepEqual(rows.map(r => r.id), ids);
});