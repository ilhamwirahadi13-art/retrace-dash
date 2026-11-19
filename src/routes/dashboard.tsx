import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlarmClock, ArrowDownRight, ArrowUpRight, CheckCircle2, ClipboardList, FileDown, FileSpreadsheet,
  Hourglass, PauseCircle, RotateCcw, Target,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";
import { canViewCase } from "@/lib/access";
import { canViewTaskForceListCase, isFollowUpDispatched } from "@/lib/follow-up-dispatched";
import { formatDateTime } from "@/lib/format";
import {
  ALL, adminPerformance, DASH_PRIORITIES, DASH_STATUSES, DEPARTMENTS, avgResolutionHours, computeKpis, countBy, csPerformance,
  fromHeron, fromReship, fromTaskForce, inRange, localDateKey, matchesFilters, pctChange, previousRange,
  recentActivity, resolutionByDepartment, trend, type CsRow, type DashFilters, type DashTicket, type Granularity, type Kpis,
} from "@/lib/dashboard-metrics";
import shopeeLogo from "@/assets/marketplace/shopee.svg";
import tiktokLogo from "@/assets/marketplace/tiktok.svg";
import lazadaLogo from "@/assets/marketplace/lazada.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard Monitoring — Provio Care" },
      { name: "description", content: "Monitoring KPI, tren, SLA, kategori kendala, dan performa CS seluruh case Provio Care." },
      { property: "og:title", content: "Dashboard Monitoring — Provio Care" },
      { property: "og:description", content: "Monitoring KPI, tren, SLA, kategori kendala, dan performa CS seluruh case Provio Care." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardPage,
});

const C = {
  navy: "var(--color-navy)",
  brand: "var(--color-brand)",
  wait: "var(--color-status-wait)",
  process: "var(--color-status-process)",
  issue: "var(--color-status-issue)",
  done: "var(--color-status-sent)",
  teal: "var(--color-status-dispatched)",
  violet: "var(--color-status-done)",
};
const STATUS_COLOR: Record<string, string> = { Waiting: C.wait, "In Progress": C.process, Pending: C.issue, Resolved: C.done, Cancel: "var(--color-muted-foreground)" };
const PRIORITY_COLOR: Record<string, string> = { Urgent: C.issue, Medium: C.wait, Low: C.teal };
const MARKETPLACE: Record<string, { color: string; logo: string; wide?: boolean }> = {
  Shopee: { color: "var(--color-shopee)", logo: shopeeLogo },
  TikTok: { color: "var(--color-tiktok)", logo: tiktokLogo },
  Lazada: { color: "var(--color-lazada)", logo: lazadaLogo, wide: true },
};
const SERIES = [C.navy, C.brand, C.teal, C.violet, C.wait, C.issue];

function defaultFilters(): DashFilters {
  const to = new Date();
  const from = new Date(to.getTime() - 29 * 86_400_000);
  return { from: localDateKey(from), to: localDateKey(to), department: ALL, zone: ALL, cs: ALL, category: ALL, status: ALL, priority: ALL, brand: ALL, marketplace: ALL };
}

const fmtH = (v: number | null) => (v == null ? "-" : v < 1 ? `${Math.round(v * 60)} mnt` : `${v.toFixed(1)} jam`);

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function DashboardPage() {
  const { requests, role, actorName, currentAccount } = useStore();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  const position = currentAccount?.position;
  const now = useNow();
  const [filters, setFilters] = useState<DashFilters>(defaultFilters);
  const [granularity, setGranularity] = useState<Granularity>("day");

  // Include routed cases with the same visibility as the shared case list.
  const scoped = useMemo<DashTicket[]>(() => {
    const opts = { role, actorName, position };
    const external = position === "Dispatched" || position === "JNE";
    const reship = requests.filter((r) => canViewCase({ createdByName: r.createdByName }, opts)).map(fromReship);
    const dispatchedFollowUp = currentAccount && position !== "JNE" ? tfCases.filter((c) => isFollowUpDispatched(c) && canViewTaskForceListCase(c, currentAccount, opts, false)).map(fromTaskForce) : [];
    if (external) return [...reship, ...dispatchedFollowUp];
    return [
      ...reship,
      ...tfCases.filter((c) => !isFollowUpDispatched(c) && canViewCase({ createdByName: c.createdByName }, opts)).map(fromTaskForce),
      ...dispatchedFollowUp,
      ...heronCases.filter((c) => canViewCase({ createdByName: c.createdByName }, opts)).map(fromHeron),
    ];
  }, [requests, tfCases, heronCases, role, actorName, position, currentAccount]);

  const options = useMemo(() => {
    const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
    return {
      zone: uniq(scoped.map((t) => t.zone)),
      cs: uniq(scoped.map((t) => t.cs)),
      category: uniq(scoped.map((t) => t.category)),
      brand: uniq(scoped.map((t) => t.brand)),
      marketplace: uniq(scoped.map((t) => t.marketplace)),
    };
  }, [scoped]);

  const base = useMemo(() => scoped.filter((t) => matchesFilters(t, filters)), [scoped, filters]);
  const rows = useMemo(() => base.filter((t) => inRange(t, filters.from, filters.to)), [base, filters.from, filters.to]);
  const prev = previousRange(filters.from, filters.to);
  const prevRows = useMemo(() => (prev ? base.filter((t) => inRange(t, prev.from, prev.to)) : null), [base, prev?.from, prev?.to]);

  const kpi = useMemo(() => computeKpis(rows, now), [rows, now]);
  const prevKpi = useMemo(() => (prevRows ? computeKpis(prevRows, now) : null), [prevRows, now]);
  const trendData = useMemo(() => trend(rows, granularity), [rows, granularity]);
  const statusData = useMemo(() => DASH_STATUSES.map((s) => ({ name: s, value: rows.filter((t) => t.status === s).length })), [rows]);
  const categoryData = useMemo(() => countBy(rows, (t) => t.category).slice(0, 5), [rows]);
  const deptData = useMemo(() => DEPARTMENTS.map((d) => ({ name: d, value: rows.filter((t) => t.department === d).length })), [rows]);
  const csRows = useMemo(() => csPerformance(rows), [rows]);
  const adminRows = useMemo(() => adminPerformance(rows), [rows]);
  const brandData = useMemo(() => countBy(rows, (t) => t.brand).filter((x) => x.name !== "Tanpa Brand").slice(0, 10), [rows]);
  const marketplaceData = useMemo(() => countBy(rows, (t) => t.marketplace).filter((x) => x.name !== "Tanpa Marketplace"), [rows]);
  const resData = useMemo(() => resolutionByDepartment(rows), [rows]);
  const resStats = useMemo(() => {
    const hrs = rows.filter((t) => t.resolvedAt).map((t) => (Date.parse(t.resolvedAt!) - Date.parse(t.createdAt)) / 3_600_000).sort((x, y) => x - y);
    const mid = Math.floor(hrs.length / 2);
    const median = hrs.length ? (hrs.length % 2 ? hrs[mid]! : (hrs[mid - 1]! + hrs[mid]!) / 2) : null;
    return { count: hrs.length, min: hrs[0] ?? null, max: hrs[hrs.length - 1] ?? null, median };
  }, [rows]);
  const priorityData = useMemo(() => DASH_PRIORITIES.map((p) => ({ name: p, value: rows.filter((t) => t.priority === p).length })), [rows]);
  const activity = useMemo(() => recentActivity(rows, 15), [rows]);

  const set = (k: keyof DashFilters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const kpiSheet = [
      ["Dashboard Monitoring Provio Care"],
      ["Periode", `${filters.from || "awal"} s/d ${filters.to || "akhir"}`],
      ["Pembanding", prev ? `${prev.from} s/d ${prev.to}` : "-"],
      [],
      ["KPI", "Periode ini", "Periode sebelumnya"],
      ["Total Reports", kpi.total, prevKpi?.total ?? "-"],
      ["Total Resolved", kpi.resolved, prevKpi?.resolved ?? "-"],
      ["In Progress", kpi.inProgress, prevKpi?.inProgress ?? "-"],
      ["Waiting", kpi.waiting, prevKpi?.waiting ?? "-"],
      ["Pending", kpi.pending, prevKpi?.pending ?? "-"],
      ["SLA Achievement (%)", kpi.slaAchievement ?? "-", prevKpi?.slaAchievement ?? "-"],
      ["Overdue Tickets", kpi.overdue, prevKpi?.overdue ?? "-"],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(kpiSheet), "KPI");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map((t) => ({
      ID: t.id, "No. Order": t.orderNo, Departemen: t.department, Brand: t.brand, Marketplace: t.marketplace, Zone: t.zone, Kategori: t.category, "Nama Agent": t.cs,
      "Assign to": t.handler, Priority: t.priority, Status: t.status, Dibuat: formatDateTime(t.createdAt),
      Selesai: t.resolvedAt ? formatDateTime(t.resolvedAt) : "",
      "Waktu Penyelesaian (jam)": t.resolvedAt ? Math.round(((Date.parse(t.resolvedAt) - Date.parse(t.createdAt)) / 3_600_000) * 10) / 10 : "",
    }))), "Tiket");
    const perfSheet = (list: CsRow[], label: string) => XLSX.utils.json_to_sheet(list.map((r, i) => ({
      Rank: i + 1, [label]: r.name, "Total Handled": r.handled, "Total Resolved": r.resolved, "SLA (%)": r.sla ?? "-",
      "Avg Response (jam)": r.avgResponseH ?? "-", "Avg Resolution (jam)": r.avgResolutionH ?? "-",
    })));
    XLSX.utils.book_append_sheet(wb, perfSheet(csRows, "Nama Agent"), "Agent Performance");
    XLSX.utils.book_append_sheet(wb, perfSheet(adminRows, "Nama Admin"), "Admin Performance");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      ...countBy(rows, (t) => t.category).map((x) => ({ Jenis: "Kategori", Nama: x.name, Jumlah: x.value })),
      ...deptData.map((x) => ({ Jenis: "Departemen", Nama: x.name, Jumlah: x.value })),
      ...countBy(rows, (t) => t.zone).map((x) => ({ Jenis: "Zone", Nama: x.name, Jumlah: x.value })),
      ...countBy(rows, (t) => t.brand).map((x) => ({ Jenis: "Brand", Nama: x.name, Jumlah: x.value })),
      ...countBy(rows, (t) => t.marketplace).map((x) => ({ Jenis: "Marketplace", Nama: x.name, Jumlah: x.value })),
      ...priorityData.map((x) => ({ Jenis: "Priority", Nama: x.name, Jumlah: x.value })),
      ...statusData.map((x) => ({ Jenis: "Status", Nama: x.name, Jumlah: x.value })),
    ]), "Analisis");
    XLSX.writeFile(wb, `dashboard-monitoring_${filters.from || "awal"}_${filters.to || "akhir"}.xlsx`);
  }

  if (!currentAccount) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-border bg-background p-6 text-center">
        <p className="font-medium">Silakan masuk untuk membuka Dashboard Monitoring.</p>
        <Button asChild className="mt-4"><Link to="/login">Masuk</Link></Button>
      </div>
    );
  }

  const scopeNote =
    role === "cs" && position !== "Koordinator"
      ? "Menampilkan case yang Anda buat."
      : position === "Dispatched" ? "Menampilkan case Pengiriman Ulang dan Follow Up Dispatched."
        : position === "JNE" ? "Menampilkan case Pengiriman Ulang."
        : position === "Admin Fulfillment" ? "Menampilkan case dalam lingkup Admin Fulfillment."
        : "Menampilkan seluruh case.";

  return (
    <div className="dashboard-print space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy">Dashboard Monitoring</h1>
          <p className="text-sm text-muted-foreground">
            {scopeNote} Data diperbarui otomatis.{prev ? ` Dibandingkan dengan ${prev.from} s/d ${prev.to}.` : ""}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={exportExcel}><FileSpreadsheet className="size-4" />Excel</Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}><FileDown className="size-4" />PDF</Button>
        </div>
      </div>

      {/* FILTER */}
      <section className="rounded-xl border border-border bg-background p-3 shadow-sm print:hidden">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-11">
          <label className="text-xs text-muted-foreground">Dari
            <Input type="date" className="mt-1 h-9 text-xs" value={filters.from} onChange={(e) => set("from")(e.target.value)} />
          </label>
          <label className="text-xs text-muted-foreground">Sampai
            <Input type="date" className="mt-1 h-9 text-xs" value={filters.to} onChange={(e) => set("to")(e.target.value)} />
          </label>
          <FilterSelect label="Departemen" value={filters.department} onChange={set("department")} items={[...DEPARTMENTS]} />
          <FilterSelect label="Zone" value={filters.zone} onChange={set("zone")} items={options.zone} />
          <FilterSelect label="Brand" value={filters.brand} onChange={set("brand")} items={options.brand} />
          <FilterSelect label="Marketplace" value={filters.marketplace} onChange={set("marketplace")} items={options.marketplace} />
          <FilterSelect label="Nama Agent" value={filters.cs} onChange={set("cs")} items={options.cs} />
          <FilterSelect label="Kategori" value={filters.category} onChange={set("category")} items={options.category} />
          <FilterSelect label="Status" value={filters.status} onChange={set("status")} items={[...DASH_STATUSES]} />
          <FilterSelect label="Priority" value={filters.priority} onChange={set("priority")} items={[...DASH_PRIORITIES]} />
          <div className="flex items-end">
            <Button variant="ghost" size="sm" className="h-9 w-full" onClick={() => setFilters(defaultFilters())}>
              <RotateCcw className="size-4" />Reset
            </Button>
          </div>
        </div>
      </section>

      {/* KPI */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard icon={ClipboardList} label="Total Reports" value={kpi.total} prev={prevKpi?.total} k="total" />
        <KpiCard icon={CheckCircle2} label="Total Resolved" value={kpi.resolved} prev={prevKpi?.resolved} k="resolved" />
        <KpiCard icon={Hourglass} label="In Progress" value={kpi.inProgress} prev={prevKpi?.inProgress} k="inProgress" note={`${kpi.waiting} Waiting`} />
        <KpiCard icon={PauseCircle} label="Pending" value={kpi.pending} prev={prevKpi?.pending} k="pending" />
        <KpiCard icon={Target} label="SLA Achievement" value={kpi.slaAchievement} suffix="%" prev={prevKpi?.slaAchievement} k="slaAchievement" note="Selesai ≤ target SLA" />
        <KpiCard icon={AlarmClock} label="Overdue Tickets" value={kpi.overdue} prev={prevKpi?.overdue} k="overdue" note="Belum selesai, lewat SLA" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Ticket Trend" className="lg:col-span-2" action={
          <div className="flex rounded-lg border border-border p-0.5 print:hidden">
            {(["day", "week", "month"] as const).map((g) => (
              <button key={g} type="button" onClick={() => setGranularity(g)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${granularity === g ? "bg-navy text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                {g === "day" ? "Harian" : g === "week" ? "Mingguan" : "Bulanan"}
              </button>
            ))}
          </div>
        }>
          <ChartBox empty={!trendData.length}>
            <LineChart data={trendData} margin={{ left: -20, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line isAnimationActive={false} type="monotone" dataKey="dibuat" name="Laporan masuk" stroke={C.navy} strokeWidth={2} dot={false} />
              <Line isAnimationActive={false} type="monotone" dataKey="selesai" name="Selesai" stroke={C.done} strokeWidth={2} dot={false} />
            </LineChart>
          </ChartBox>
        </Panel>

        <Panel title="Ticket Status Distribution">
          <ChartBox empty={!kpi.total}>
            <PieChart>
              <Pie isAnimationActive={false} data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                {statusData.map((d) => <Cell key={d.name} fill={STATUS_COLOR[d.name]} />)}
              </Pie>
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ChartBox>
        </Panel>

        <Panel title="Issue Category Analysis (Top 5)">
          <ChartBox empty={!categoryData.length}>
            <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar isAnimationActive={false} dataKey="value" name="Laporan" fill={C.navy} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ChartBox>
        </Panel>

        <Panel title="Rata-rata Penyelesaian 1 Tiket">
          <div className="space-y-4">
            <div className="rounded-lg bg-brand-soft p-4 text-center">
              <p className="text-xs font-medium text-muted-foreground">Dari request dibuat sampai Done</p>
              <p className="mt-1 text-3xl font-bold text-navy">{fmtH(avgResolutionHours(rows))}</p>
              <p className="text-[11px] text-muted-foreground">per tiket · {resStats.count} tiket selesai</p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Tercepat" value={fmtH(resStats.min)} />
              <MiniStat label="Median" value={fmtH(resStats.median)} />
              <MiniStat label="Terlama" value={fmtH(resStats.max)} />
            </div>
            <ul className="space-y-1.5 text-sm">
              {resData.map((d) => (
                <li key={d.name} className="flex items-center justify-between border-b border-border/60 pb-1.5 last:border-0">
                  <span className="text-muted-foreground">{d.name}</span>
                  <span className="font-semibold text-navy">{d.jumlah ? fmtH(d.jam) : "-"} <span className="text-[11px] font-normal text-muted-foreground">({d.jumlah})</span></span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel title="Priority Monitoring">
          <div className="space-y-3 pt-1">
            {priorityData.map((p) => {
              const pct = kpi.total ? Math.round((p.value / kpi.total) * 100) : 0;
              return (
                <button key={p.name} type="button" className="block w-full text-left"
                  onClick={() => set("priority")(filters.priority === p.name ? ALL : p.name)}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground">{p.value} · {pct}%</span>
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-muted">
                    <div className="h-2.5 rounded-full" style={{ width: `${pct}%`, background: PRIORITY_COLOR[p.name] }} />
                  </div>
                </button>
              );
            })}
            <p className="text-[11px] text-muted-foreground">Klik untuk memfilter. Case tanpa prioritas dihitung Medium.</p>
          </div>
        </Panel>

        <Panel title="Brand & Marketplace Analysis" className="lg:col-span-3">
          <div className="grid gap-3 md:grid-cols-2">
            <ChartBox empty={!brandData.length} height={240}>
              <BarChart data={brandData} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar isAnimationActive={false} dataKey="value" name="Case per Brand" fill={C.navy} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartBox>
            <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <ChartBox empty={!marketplaceData.length} height={220}>
                <PieChart>
                  <Pie isAnimationActive={false} data={marketplaceData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={85} paddingAngle={2}>
                    {marketplaceData.map((d, i) => <Cell key={d.name} fill={MARKETPLACE[d.name]?.color ?? SERIES[i % SERIES.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ChartBox>
              <ul className="space-y-3">
                {marketplaceData.map((d, i) => {
                  const meta = MARKETPLACE[d.name];
                  const total = marketplaceData.reduce((a, x) => a + x.value, 0);
                  const pct = total ? Math.round((d.value / total) * 100) : 0;
                  const color = meta?.color ?? SERIES[i % SERIES.length];
                  return (
                    <li key={d.name}>
                      <button type="button" className="block w-full text-left" onClick={() => set("marketplace")(filters.marketplace === d.name ? ALL : d.name)}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            {meta ? <img src={meta.logo} alt={`Logo ${d.name}`} className={`${meta.wide ? "h-5 w-auto" : "size-5"} object-contain`} /> : null}
                            {meta?.wide ? null : d.name}
                          </span>
                          <span className="text-xs text-muted-foreground">{d.value} · {pct}%</span>
                        </div>
                        <div className="mt-1 h-2.5 rounded-full bg-muted">
                          <div className="h-2.5 rounded-full" style={{ width: `${pct}%`, background: color }} />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Brand & Marketplace berasal dari Follow Up Case Customer dan Heron & CCTV (Pengiriman Ulang tidak memiliki kolom ini).</p>
        </Panel>

        <Panel title="Agent Performance (nama agent yang request)" className="lg:col-span-2">
          <PerformanceTable rows={csRows} nameLabel="Nama Agent" />
          <p className="mt-2 text-[11px] text-muted-foreground">Response = request dibuat sampai di-Assigned Admin. Resolution = request dibuat sampai Done.</p>
        </Panel>

        <Panel title="Recent Activity" action={<Activity className="size-4 text-muted-foreground" />}>
          <ul className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
            {activity.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Belum ada aktivitas.</li>}
            {activity.map((a, i) => (
              <li key={`${a.id}-${a.at}-${i}`} className="border-l-2 border-brand pl-3">
                <p className="text-sm font-medium">{a.text}</p>
                <p className="text-xs text-muted-foreground">{a.orderNo || a.id} · {a.department}</p>
                <p className="text-[11px] text-muted-foreground">{formatDateTime(a.at)}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Admin Performance (admin yang mengerjakan & menyelesaikan)" className="lg:col-span-3">
          <PerformanceTable rows={adminRows} nameLabel="Nama Admin" handledLabel="Assigned" />
          <p className="mt-2 text-[11px] text-muted-foreground">Nama admin diambil dari PIC yang diisi saat Assigned. Response = request dibuat sampai Assigned; Resolution = sampai Done.</p>
        </Panel>
      </div>
    </div>
  );
}

function PerformanceTable({ rows, nameLabel, handledLabel = "Handled" }: { rows: CsRow[]; nameLabel: string; handledLabel?: string }) {
  return (
    <div className="max-h-[480px] overflow-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">#</TableHead>
            <TableHead>{nameLabel}</TableHead>
            <TableHead className="text-right">{handledLabel}</TableHead>
            <TableHead className="text-right">Resolved</TableHead>
            <TableHead className="text-right">SLA</TableHead>
            <TableHead className="text-right">Avg Response</TableHead>
            <TableHead className="text-right">Avg Resolution</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Belum ada data.</TableCell></TableRow>
          )}
          {rows.map((r, i) => (
            <TableRow key={r.name}>
              <TableCell className="font-semibold text-navy">{i + 1}</TableCell>
              <TableCell className="font-medium">{r.name}</TableCell>
              <TableCell className="text-right">{r.handled}</TableCell>
              <TableCell className="text-right">{r.resolved}</TableCell>
              <TableCell className={`text-right font-medium ${r.sla == null ? "" : r.sla >= 90 ? "text-status-sent" : r.sla >= 70 ? "text-status-wait" : "text-status-issue"}`}>
                {r.sla == null ? "-" : `${r.sla}%`}
              </TableCell>
              <TableCell className="text-right">{fmtH(r.avgResponseH)}</TableCell>
              <TableCell className="text-right">{fmtH(r.avgResolutionH)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold text-navy">{value}</p>
    </div>
  );
}

function FilterSelect({ label, value, onChange, items }: { label: string; value: string; onChange: (v: string) => void; items: string[] }) {
  return (
    <label className="text-xs text-muted-foreground">{label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Semua</SelectItem>
          {items.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );
}

// Untuk KPI ini, kenaikan berarti memburuk.
const LOWER_IS_BETTER: (keyof Kpis)[] = ["inProgress", "pending", "overdue", "waiting"];

function KpiCard({ icon: Icon, label, value, prev, suffix = "", note, k }: {
  icon: typeof ClipboardList; label: string; value: number | null; prev?: number | null | undefined; suffix?: string; note?: string; k: keyof Kpis;
}) {
  const change = value == null ? null : k === "slaAchievement" ? (prev == null ? null : Math.round((value - prev) * 10) / 10) : pctChange(value, prev);
  const good = change == null ? null : LOWER_IS_BETTER.includes(k) ? change <= 0 : change >= 0;
  return (
    <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-navy"><Icon className="size-4" /></span>
      </div>
      <p className="mt-2 text-2xl font-bold text-navy">{value == null ? "-" : `${value}${suffix}`}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px]">
        {change != null ? (
          <span className={`inline-flex items-center font-semibold ${good ? "text-status-sent" : "text-status-issue"}`}>
            {change >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {change >= 0 ? "+" : ""}{change}{k === "slaAchievement" ? " poin" : "%"}
          </span>
        ) : (
          <span className="text-muted-foreground">{prev == null ? "Tanpa pembanding" : "Baru"}</span>
        )}
        {note && <span className="text-muted-foreground">{note}</span>}
      </div>
    </div>
  );
}

function Panel({ title, action, className = "", children }: { title: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`break-inside-avoid rounded-xl border border-border bg-background p-4 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-navy">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ChartBox({ empty, height = 260, children }: { empty: boolean; height?: number; children: React.ReactElement }) {
  if (empty) return <div className="flex items-center justify-center text-sm text-muted-foreground" style={{ height }}>Belum ada data pada filter ini.</div>;
  return <div style={{ height }}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;
}

