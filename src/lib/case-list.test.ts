import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { isCaseDone } from "./types";

describe("active case lists", () => {
  test("completed cases are excluded while active and reopened cases stay visible", () => {
    const createdAt = "2026-10-28T01:00:00Z";
    const rows = [
      { id: "reship-done", createdAt, status: "Selesai" },
      { id: "tf-done", createdAt, status: "Done" },
      { id: "tf-complete", createdAt, progress: "Selesai" },
      { id: "heron-done", createdAt, answeredAt: "2026-10-28T02:00:00Z" },
      { id: "cancel", createdAt, status: "Cancel" },
      { id: "waiting", createdAt, status: "Menunggu Diproses" },
      { id: "reopened", createdAt, progress: "Menunggu" },
    ];
    assert.deepEqual(rows.filter((row) => !isCaseDone(row)).map((row) => row.id), ["waiting", "reopened"]);
    assert.equal(rows.filter(isCaseDone).length, 5);
  });
});