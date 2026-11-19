import type { ReshipRequest } from "./types";
import { slaHoursFor } from "./types";
import type { TfCase } from "./taskforce";
import type { HeronCase } from "./heron";
import { taskForceStatusGroup } from "./taskforce-status";
import { isFollowUpDispatched } from "./follow-up-dispatched";

/** Status tiket yang dinormalkan untuk dashboard monitoring. */
export const DASH_STATUSES = ["Waiting", "In Progress", "Pending", "Resolved", "Cancel"] as const;
export type DashStatus = (typeof DASH_STATUSES)[number];

export const DEPARTMENTS = ["Pengiriman Ulang", "Follow Up Case Customer", "Follow Up Dispatched", "Heron & CCTV"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const DASH_PRIORITIES = ["Urgent", "Medium", "Low"] as const;

export type DashTicket = {
  id: string;
  orderNo: string;
  department: Department;
  zone: string;
  category: string;
  cs: string;
  handler: string;
  brand: string;
  marketplace: string;
  priority: string;
  status: DashStatus;
  rawStatus?: string | undefined;
  createdAt: string;
  acceptedAt?: string | undefined;
  resolvedAt?: string | undefined;
  events: { at: string; text: string }[];
};

const clean = (v: string | undefined | null, fallback: string) => (v ?? "").trim() || fallback;
const normPriority = (p?: string) => (p === "Urgent" || p === "Low" ? p : "Medium");
const acceptMsgAt = (chat: { id: string; at: string }[] | undefined) => chat?.find((m) => m.id.endsWith("-accept"))?.at;

export function fromReship(r: ReshipRequest): DashTicket {
  const resolvedAt = r.status === "Selesai" ? [...r.history].reverse().find((h) => h.status === "Selesai")?.at ?? r.createdAt : undefined;
  const status: DashStatus =
    r.status === "Selesai" ? "Resolved" : r.status === "Kendala" ? "Pending" : r.status === "Menunggu Diproses" ? "Waiting" : "In Progress";
  return {
    id: r.ticket,
    orderNo: r.orderNo,
    department: "Pengiriman Ulang",
    zone: clean(r.province, "Tanpa Zone"),
    category: clean(r.reshipReason, "Tanpa Kategori"),
    cs: clean(r.agentName || r.createdByName, "Tanpa Agent"),
    handler: clean(r.acceptedByDisplay || r.acceptedBy, "-"),
    brand: "Tanpa Brand",
    marketplace: "Tanpa Marketplace",
    priority: normPriority(r.priority),
    status,
    rawStatus: r.status,
    createdAt: r.createdAt,
    acceptedAt: r.acceptedAt,
    resolvedAt,
    events: [
      { at: r.createdAt, text: "Request dibuat" },
      ...r.history.filter((h) => h.status).map((h) => ({ at: h.at, text: `Status → ${h.status}${h.note ? ` (${h.note})` : ""}` })),
    ],
  };
}

export function fromTaskForce(c: TfCase): DashTicket {
  const group = taskForceStatusGroup(c);
  const status: DashStatus = group === "done" ? "Resolved" : group === "cancel" ? "Cancel" : group === "pending" ? "Pending" : group === "progress" ? "In Progress" : "Waiting";
  const acceptedAt = acceptMsgAt(c.chat);
  return {
    id: c.id,
    orderNo: c.orderNo,
    department: isFollowUpDispatched(c) ? "Follow Up Dispatched" : "Follow Up Case Customer",
    zone: clean(c.marketplace, "Tanpa Zone"),
    category: clean(c.caseCategory, "Tanpa Kategori"),
    cs: clean(c.agentName || c.createdByName, "Tanpa Agent"),
    handler: clean(c.adminDisplayName || c.adminName, "-"),
    brand: clean(c.brand, "Tanpa Brand"),
    marketplace: clean(c.marketplace, "Tanpa Marketplace"),
    priority: normPriority(c.priority),
    status,
    rawStatus: c.status ?? c.progress,
    createdAt: c.createdAt,
    acceptedAt,
    resolvedAt: group === "done" ? c.answeredAt ?? c.createdAt : undefined,
    events: [
      { at: c.createdAt, text: "Case dibuat" },
      ...(acceptedAt ? [{ at: acceptedAt, text: "Status → On Progress" }] : []),
      ...(c.answeredAt ? [{ at: c.answeredAt, text: `Status → ${c.status === "Cancel" ? "Cancel" : "Done"}` }] : []),
    ],
  };
}

export function fromHeron(c: HeronCase): DashTicket {
  const status: DashStatus = c.answeredAt ? "Resolved" : c.adminName ? "In Progress" : "Waiting";
  const acceptedAt = acceptMsgAt(c.chat);
  return {
    id: c.id,
    orderNo: c.orderNo,
    department: "Heron & CCTV",
    zone: clean(c.marketplace, "Tanpa Zone"),
    category: clean(c.issueType, "Tanpa Kategori"),
    cs: clean(c.agentName || c.createdByName, "Tanpa Agent"),
    handler: clean(c.adminDisplayName || c.adminName, "-"),
    brand: clean(c.brand, "Tanpa Brand"),
    marketplace: clean(c.marketplace, "Tanpa Marketplace"),
    priority: normPriority(c.priority),
    status,
    createdAt: c.createdAt,
    acceptedAt,
    resolvedAt: c.answeredAt,
    events: [
      { at: c.createdAt, text: "Case dibuat" },
      ...(acceptedAt ? [{ at: acceptedAt, text: "Status → On Progress" }] : []),
      ...(c.answeredAt ? [{ at: c.answeredAt, text: "Status → Done" }] : []),
    ],
  };
}

/** Tanggal lokal YYYY-MM-DD. */
export function localDateKey(iso: string | number | Date): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type DashFilters = {
  from: string;
  to: string;
  department: string;
  zone: string;
  cs: string;
  category: string;
  status: string;
  priority: string;
  brand: string;
  marketplace: string;
};

export const ALL = "all";

/** Filter non-tanggal; tanggal ditangani terpisah agar periode sebelumnya bisa dihitung. */
export function matchesFilters(t: DashTicket, f: DashFilters): boolean {
  if (f.department !== ALL && t.department !== f.department) return false;
  if (f.zone !== ALL && t.zone !== f.zone) return false;
  if (f.cs !== ALL && t.cs !== f.cs) return false;
  if (f.category !== ALL && t.category !== f.category) return false;
  if (f.status !== ALL && t.status !== f.status) return false;
  if (f.priority !== ALL && t.priority !== f.priority) return false;
  if (f.brand !== ALL && t.brand !== f.brand) return false;
  if (f.marketplace !== ALL && t.marketplace !== f.marketplace) return false;
  return true;
}

export function inRange(t: DashTicket, from: string, to: string): boolean {
  const k = localDateKey(t.createdAt);
  return (!from || k >= from) && (!to || k <= to);
}

/** Periode sebelumnya dengan panjang hari yang sama, tepat sebelum `from`. */
export function previousRange(from: string, to: string): { from: string; to: string } | null {
  if (!from || !to) return null;
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  const days = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  if (days <= 0) return null;
  const prevTo = new Date(a.getTime() - 86_400_000);
  const prevFrom = new Date(a.getTime() - days * 86_400_000);
  return { from: localDateKey(prevFrom), to: localDateKey(prevTo) };
}

export function slaTargetHours(t: DashTicket): number {
  return slaHoursFor(t.department === "Follow Up Dispatched" ? "Dispatched" : t.rawStatus);
}

export function metSla(t: DashTicket): boolean {
  if (!t.resolvedAt) return false;
  return Date.parse(t.resolvedAt) - Date.parse(t.createdAt) <= slaTargetHours(t) * 3_600_000;
}

export function isOverdue(t: DashTicket, now: number): boolean {
  if (t.resolvedAt || t.status === "Cancel") return false;
  return now - Date.parse(t.createdAt) > slaTargetHours(t) * 3_600_000;
}

export type Kpis = {
  total: number;
  resolved: number;
  inProgress: number;
  waiting: number;
  pending: number;
  slaAchievement: number | null; // % tiket selesai yang memenuhi SLA
  overdue: number;
};

export function computeKpis(rows: DashTicket[], now = Date.now()): Kpis {
  const resolvedRows = rows.filter((t) => t.status === "Resolved");
  const met = resolvedRows.filter(metSla).length;
  return {
    total: rows.length,
    resolved: resolvedRows.length,
    inProgress: rows.filter((t) => t.status === "In Progress").length,
    waiting: rows.filter((t) => t.status === "Waiting").length,
    pending: rows.filter((t) => t.status === "Pending").length,
    slaAchievement: resolvedRows.length ? Math.round((met / resolvedRows.length) * 1000) / 10 : null,
    overdue: rows.filter((t) => isOverdue(t, now)).length,
  };
}

/** Selisih persen vs periode sebelumnya; null bila tidak ada pembanding. */
export function pctChange(current: number, previous: number | null | undefined): number | null {
  if (previous == null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function countBy<T extends string>(rows: DashTicket[], key: (t: DashTicket) => T): { name: T; value: number }[] {
  const m = new Map<T, number>();
  for (const t of rows) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export type Granularity = "day" | "week" | "month";

function bucketKey(iso: string, g: Granularity): string {
  const d = new Date(iso);
  if (g === "month") return localDateKey(d).slice(0, 7);
  if (g === "week") {
    const day = (d.getDay() + 6) % 7; // Senin = 0
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
    return localDateKey(monday);
  }
  return localDateKey(d);
}

export function trend(rows: DashTicket[], g: Granularity): { bucket: string; dibuat: number; selesai: number }[] {
  const m = new Map<string, { dibuat: number; selesai: number }>();
  const get = (k: string) => m.get(k) ?? (m.set(k, { dibuat: 0, selesai: 0 }), m.get(k)!);
  for (const t of rows) {
    get(bucketKey(t.createdAt, g)).dibuat++;
    if (t.resolvedAt) get(bucketKey(t.resolvedAt, g)).selesai++;
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([bucket, v]) => ({ bucket, ...v }));
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function avgResolutionHours(rows: DashTicket[]): number | null {
  const v = avg(rows.filter((t) => t.resolvedAt).map((t) => (Date.parse(t.resolvedAt!) - Date.parse(t.createdAt)) / 3_600_000));
  return v == null ? null : Math.round(v * 10) / 10;
}

export function resolutionByDepartment(rows: DashTicket[]): { name: string; jam: number; jumlah: number }[] {
  return DEPARTMENTS.map((d) => {
    const sub = rows.filter((t) => t.department === d && t.resolvedAt);
    return { name: d, jam: avgResolutionHours(sub) ?? 0, jumlah: sub.length };
  });
}

export type CsRow = {
  name: string;
  handled: number;
  resolved: number;
  sla: number | null;
  avgResponseH: number | null;
  avgResolutionH: number | null;
};

function performanceBy(rows: DashTicket[], key: (t: DashTicket) => string): CsRow[] {
  const groups = new Map<string, DashTicket[]>();
  for (const t of rows) groups.set(key(t), [...(groups.get(key(t)) ?? []), t]);
  const out: CsRow[] = [];
  for (const [name, list] of groups) {
    const resolved = list.filter((t) => t.status === "Resolved");
    const resp = avg(list.filter((t) => t.acceptedAt).map((t) => (Date.parse(t.acceptedAt!) - Date.parse(t.createdAt)) / 3_600_000));
    out.push({
      name,
      handled: list.length,
      resolved: resolved.length,
      sla: resolved.length ? Math.round((resolved.filter(metSla).length / resolved.length) * 1000) / 10 : null,
      avgResponseH: resp == null ? null : Math.round(resp * 10) / 10,
      avgResolutionH: avgResolutionHours(resolved),
    });
  }
  return out.sort((a, b) => b.resolved - a.resolved || (b.sla ?? -1) - (a.sla ?? -1) || b.handled - a.handled);
}

/** Performa per nama agent yang me-request case. */
export function csPerformance(rows: DashTicket[]): CsRow[] {
  return performanceBy(rows, (t) => t.cs);
}

/** Performa per admin yang mengerjakan/menyelesaikan case (case belum di-Assigned tidak dihitung). */
export function adminPerformance(rows: DashTicket[]): CsRow[] {
  return performanceBy(rows.filter((t) => t.handler !== "-"), (t) => t.handler);
}

export function recentActivity(rows: DashTicket[], limit = 15) {
  return rows
    .flatMap((t) => t.events.map((e) => ({ ...e, id: t.id, orderNo: t.orderNo, department: t.department })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}
