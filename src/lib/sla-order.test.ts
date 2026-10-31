import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { sortByPriority } from "./types";

describe("urutan SLA", () => {
  const now = new Date("2026-10-31T12:00:00Z").getTime();
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

  test("yang paling mendekati SLA paling atas, request terbaru di bawah", () => {
    const rows = [
      { id: "baru", createdAt: hoursAgo(0.1), priority: "Urgent" },
      { id: "3jam", createdAt: hoursAgo(3), priority: "Low" },
      { id: "5jam", createdAt: hoursAgo(5), priority: "Low" },
      { id: "lewat", createdAt: hoursAgo(7), priority: "Medium" },
    ];
    assert.deepEqual(sortByPriority(rows, now).map((r) => r.id), ["lewat", "5jam", "3jam", "baru"]);
  });

  test("case Done tetap paling bawah", () => {
    const rows = [
      { id: "done", createdAt: hoursAgo(5.5), status: "Done" },
      { id: "baru", createdAt: hoursAgo(0.1) },
    ];
    assert.deepEqual(sortByPriority(rows, now).map((r) => r.id), ["baru", "done"]);
  });
});
