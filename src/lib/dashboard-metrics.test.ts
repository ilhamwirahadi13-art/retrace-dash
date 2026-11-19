import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { adminPerformance, computeKpis, previousRange, pctChange, csPerformance, fromTaskForce, slaTargetHours, type DashTicket } from "./dashboard-metrics";
import type { TfCase } from "./taskforce";

const now = new Date("2026-10-31T12:00:00Z").getTime();
const h = (n: number) => new Date(now - n * 3_600_000).toISOString();
const t = (p: Partial<DashTicket>): DashTicket => ({
  id: Math.random().toString(), orderNo: "1", department: "Pengiriman Ulang", zone: "z", category: "c",
  cs: "Rina", handler: "-", brand: "b", marketplace: "m", priority: "Medium", status: "Waiting", createdAt: h(1), events: [], ...p,
});
const tf = (p: Partial<TfCase>) => fromTaskForce({ id: "FU-1", createdAt: h(8), ...p } as TfCase);

describe("KPI dashboard", () => {
  test("SLA achievement = tiket selesai dalam 6 jam dibagi semua tiket selesai", () => {
    const k = computeKpis([
      t({ status: "Resolved", createdAt: h(10), resolvedAt: h(5) }), // 5 jam: memenuhi
      t({ status: "Resolved", createdAt: h(10), resolvedAt: h(2) }), // 8 jam: lewat
    ], now);
    assert.equal(k.resolved, 2);
    assert.equal(k.slaAchievement, 50);
  });

  test("overdue = tiket belum selesai yang lewat 6 jam", () => {
    const k = computeKpis([t({ createdAt: h(7) }), t({ createdAt: h(5) }), t({ status: "Resolved", createdAt: h(9), resolvedAt: h(1) })], now);
    assert.equal(k.overdue, 1);
  });

  test("Pending dan In Progress dihitung terpisah", () => {
    const k = computeKpis([t({ status: "Pending" }), t({ status: "In Progress" }), t({ status: "In Progress" })], now);
    assert.equal(k.pending, 1);
    assert.equal(k.inProgress, 2);
  });

  test("FU Pending masuk hitungan Pending, bukan In Progress atau Resolved", () => {
    const k = computeKpis([tf({ adminName: "A", progress: "Sedang Diproses", pendingReason: "Stok Kosong" })], now);
    assert.deepEqual([k.pending, k.inProgress, k.resolved, k.overdue], [1, 0, 0, 1]);
  });

  test("FU Cancel tetap direkap, tetapi bukan Done atau overdue", () => {
    const row = tf({ status: "Cancel", progress: "Selesai", answeredAt: h(7) });
    const k = computeKpis([row], now);
    assert.deepEqual([row.status, k.total, k.resolved, k.overdue, row.resolvedAt], ["Cancel", 1, 0, 0, undefined]);
  });

  test("Follow Up Dispatched has its own monitoring group and 8-hour SLA", () => {
    const row = tf({ workQueue: "follow-up-dispatched", status: "Done", answeredAt: h(1) });
    assert.equal(row.department, "Follow Up Dispatched");
    assert.equal(row.status, "Resolved");
    assert.equal(slaTargetHours(row), 8);
  });

  test("periode sebelumnya punya panjang hari yang sama", () => {
    assert.deepEqual(previousRange("2026-10-08", "2026-10-14"), { from: "2026-10-01", to: "2026-10-07" });
    assert.equal(pctChange(15, 10), 50);
  });

  test("ranking CS diurutkan dari tiket selesai terbanyak", () => {
    const rows = csPerformance([
      t({ cs: "A", status: "Resolved", createdAt: h(3), resolvedAt: h(1) }),
      t({ cs: "B", status: "Resolved", createdAt: h(3), resolvedAt: h(1) }),
      t({ cs: "B", status: "Resolved", createdAt: h(3), resolvedAt: h(1) }),
    ]);
    assert.equal(rows[0]?.name, "B");
    assert.equal(rows[0]?.resolved, 2);
  });

  test("performa admin hanya menghitung case yang sudah di-Assigned, per nama admin", () => {
    const rows = adminPerformance([
      t({ handler: "Hasim", status: "Resolved", createdAt: h(3), resolvedAt: h(1) }),
      t({ handler: "Hasim", status: "In Progress" }),
      t({ handler: "-" }),
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.name, "Hasim");
    assert.equal(rows[0]?.handled, 2);
    assert.equal(rows[0]?.resolved, 1);
  });
});
