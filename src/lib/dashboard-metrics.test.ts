import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { computeKpis, previousRange, pctChange, csPerformance, type DashTicket } from "./dashboard-metrics";

const now = new Date("2026-10-31T12:00:00Z").getTime();
const h = (n: number) => new Date(now - n * 3_600_000).toISOString();
const t = (p: Partial<DashTicket>): DashTicket => ({
  id: Math.random().toString(), orderNo: "1", department: "Pengiriman Ulang", zone: "z", category: "c",
  cs: "Rina", handler: "-", priority: "Medium", status: "Waiting", createdAt: h(1), events: [], ...p,
});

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
    assert.equal(rows[0]?.cs, "B");
    assert.equal(rows[0]?.resolved, 2);
  });
});
