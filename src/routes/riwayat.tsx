import { CustomerFollowUpCheckbox } from "@/components/CustomerFollowUpCheckbox";
import { DriveHistoryDialog } from "@/components/DriveHistoryDialog";
import { DeletedCaseNotice } from "@/components/DeletedCaseNotice";
import { DeletionHistory } from "@/components/DeletionHistory";
import { useCustomerFollowUp } from "@/lib/use-customer-follow-up";
import { summarizeFollowUpGroup } from "@/lib/customer-follow-up";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Download, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RequestTable } from "@/components/RequestTable";
import { MetricCards } from "@/components/MetricCards";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { canViewHistory } from "@/lib/access";
import { useTaskForce } from "@/lib/taskforce";
import { taskForceRecapFields, taskForceStatusGroup as tfGroup } from "@/lib/taskforce-status";
import { historyStatusFilter, validateHistorySearch, type HistoryModule } from "@/lib/history-search";
import { canOpenFollowUpDispatched, canOpenTaskForceList, FOLLOW_UP_DISPATCHED, isFollowUpDispatched } from "@/lib/follow-up-dispatched";
import { heronStatusLabel, heronStatusOf, useHeron } from "@/lib/heron";
import { useDispatchFlow } from "@/lib/dispatch";
import { STATUSES, statusLabel } from "@/lib/types";
import { FU_HEADERS, followUpCells, downloadCsv, heronToCsv, requestsToCsv, taskforceToCsv } from "@/lib/csv";

type ModuleKey = HistoryModule;

export const Route = createFileRoute("/riwayat")({
  validateSearch: validateHistorySearch,
  head: () => ({
    meta: [
      { title: "Riwayat Case — Provio Care" },
      {
        name: "description",
        content:
          "Riwayat case dan hasil pengerjaan Provio Care sesuai akses akun, termasuk monitoring seluruh akun untuk Koordinator.",
      },
      { property: "og:title", content: "Riwayat Case — Provio Care" },
      {
        property: "og:description",
        content: "Riwayat case per layanan dan monitoring seluruh akun bagi Koordinator.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RiwayatPage,
});

const MODULE_LABEL: Record<ModuleKey, string> = {
  "pengiriman-ulang": "Pengiriman Ulang",
  "task-force": "Task Force Follow Up Case",
  [FOLLOW_UP_DISPATCHED]: "Follow Up Dispatched",
  heron: "Follow Up Case Heron & CCTV",
  dispatched: "FU Taskforce Dispatched",
  jne: "Update JNE",
};

/** Tanggal lokal dalam format YYYY-MM-DD untuk pembanding rentang. */
function localDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

const DAY_FMT = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Kelompokkan baris per tanggal — header bisa dibuka/tutup seperti daftar bagging. */
function DateGroups<T>({
  items,
  getDate,
  countLabel,
  renderTable,
  onDownload,
  isConfirmed,
  renderDrive,
}: {
  isConfirmed: (item: T) => boolean;
  renderDrive?: (rows: T[], key: string) => ReactNode;
  items: T[];
  getDate: (item: T) => string;
  countLabel: string;
  renderTable: (rows: T[]) => ReactNode;
  /** Unduh rekap khusus satu tanggal. */
  onDownload?: (rows: T[], key: string) => void;
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  // Satu kelompok per tanggal; yang sudah Follow Up tetap di tanggalnya, hanya turun ke bawah.
  const groups: { key: string; dateKey: string; label: string; rows: T[]; pending: number }[] = [];
  for (const it of items) {
    const iso = getDate(it);
    const dateKey = localDateKey(iso) || "tanpa-tanggal";
    const label = dateKey === "tanpa-tanggal" ? "Tanpa Tanggal" : DAY_FMT.format(new Date(iso));
    const g = groups.find((x) => x.key === dateKey);
    if (g) g.rows.push(it);
    else groups.push({ key: dateKey, dateKey, label, rows: [it], pending: 0 });
  }
  if (!groups.length) return null;
  groups.sort((a, b) => a.dateKey === "tanpa-tanggal" ? 1 : b.dateKey === "tanpa-tanggal" ? -1 : b.dateKey.localeCompare(a.dateKey));
  for (const g of groups) Object.assign(g, summarizeFollowUpGroup(g.rows, isConfirmed));

  return (
    <div className="space-y-2">
      {groups.map((g) => {
          const isOpen = !closed[g.key];
        return (
          <div key={g.key} className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex flex-wrap items-center gap-y-1 max-sm:pb-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setClosed((s) => ({ ...s, [g.key]: isOpen }))}
                className="grid h-auto min-w-0 flex-1 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-none px-3 py-2.5 text-left transition-colors hover:bg-muted/50 max-sm:basis-full sm:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto]"
                aria-expanded={isOpen}
              >
                <ChevronRight
                  className={`size-4 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`}
                />
                <CalendarDays className="size-4 text-brand" />
                <span className="whitespace-normal text-sm font-semibold">{g.label}</span>
                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold max-sm:col-start-3 max-sm:row-start-2 max-sm:justify-self-start ${g.pending ? "bg-status-wait-soft text-status-wait" : "bg-status-done-soft text-status-done"}`}
                >
                  {g.pending ? `${g.pending} belum FU ke customer` : "Semua sudah FU"}
                </span>
                <span className="whitespace-nowrap text-xs text-muted-foreground max-sm:col-start-4 max-sm:row-span-2 max-sm:row-start-1">
                  <span className="font-semibold text-brand">{g.rows.length}</span> {countLabel}
                </span>
              </Button>
              {renderDrive && <div className="shrink-0 max-sm:ml-3">{renderDrive(g.rows, g.dateKey)}</div>}
              {onDownload && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mx-2 h-8 shrink-0 px-2 text-xs"
                  title={`Unduh rekap tanggal ${g.label}`}
                  onClick={() => onDownload(g.rows, g.dateKey)}
                >
                  <Download className="size-3.5" />
                  Unduh
                </Button>
              )}
            </div>
            {isOpen && <div className="border-t border-border">{renderTable(g.rows)}</div>}
          </div>
        );
      })}
    </div>
  );
}

function RiwayatPage() {
  const followUp = useCustomerFollowUp();
  const { modul, status: requestedStatus } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { requests, deletedRequestIds, currentAccount, actorName } = useStore();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  const { entries: dispatchEntries } = useDispatchFlow();
  const position = currentAccount?.position ?? "";
  const monitoring = position === "Koordinator";
  const visibleHistory = (ownsEntry: boolean) => canViewHistory(currentAccount?.position, ownsEntry);
  const showFU = position === "Customer Service";
  // Riwayat selalu per kartu/modul — tidak ada tampilan gabungan semua case.
  const defaultTab: ModuleKey = position === "Dispatched" ? "dispatched" : position === "JNE" ? "jne" : "pengiriman-ulang";
  const tab: ModuleKey = modul === FOLLOW_UP_DISPATCHED && !canOpenFollowUpDispatched(currentAccount?.position)
    ? "task-force"
    : modul === "task-force" && !canOpenTaskForceList(currentAccount?.position)
      ? defaultTab
      : modul ?? defaultTab;
  const isTfHistory = tab === "task-force" || tab === FOLLOW_UP_DISPATCHED;
  const tfModule = tab === FOLLOW_UP_DISPATCHED ? FOLLOW_UP_DISPATCHED : "task-force";
  const [q, setQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  // Filter status mengikuti kartu masing-masing modul.
  const entryStatus = historyStatusFilter(tab, requestedStatus);
  const [statusFilter, setStatusFilter] = useState(entryStatus);
  // Pindah kartu = kembali ke Semua Status agar pilihan modul lain tidak terbawa.
  useEffect(() => setStatusFilter(entryStatus), [tab, entryStatus]);
  const key = q.trim().toLowerCase();
  const hasFilters = statusFilter !== "all" || Boolean(key || dateFrom || dateTo);
  function resetFilters() {
    setQ("");
    setDateFrom("");
    setDateTo("");
    setStatusFilter("all");
    if (requestedStatus) void navigate({ to: "/riwayat", search: { modul: tab }, replace: true });
  }
  const matchOrder = (...values: (string | undefined)[]) =>
    !key || values.some((v) => (v ?? "").toLowerCase().includes(key));

  const inRange = (iso: string) => {
    const k = localDateKey(iso);
    if (!k) return true;
    if (dateFrom && k < dateFrom) return false;
    if (dateTo && k > dateTo) return false;
    return true;
  };

  // Dispatched dan JNE memakai hasil submit, bukan daftar request yang masuk.
  const requestsByTicket = new Map(requests.map(r => [r.ticket, r]));
  const myDispatch = dispatchEntries
    .filter((e) => !!e.submittedAt && visibleHistory(e.accountId ? e.accountId === currentAccount?.id : e.pic === actorName))
    .filter((e) => inRange(e.submittedAt))
    .filter((e) => statusFilter === "all" || (statusFilter === "sudah" ? !!e.jne : !e.jne))
    .filter((e) => matchOrder(e.ticket, requestsByTicket.get(e.ticket)?.orderNo, e.trackingNo, e.jne?.newAwb))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const myJne = dispatchEntries
    .filter((e) => !!e.jne?.at && visibleHistory(e.jne?.accountId ? e.jne.accountId === currentAccount?.id : e.jne?.by === actorName))
    .filter((e) => inRange(e.jne?.at ?? ""))
    .filter((e) => statusFilter === "all" || statusFilter === "sudah")
    .filter((e) => matchOrder(e.ticket, requestsByTicket.get(e.ticket)?.orderNo, e.trackingNo, e.jne?.newAwb, e.jne?.receiverName))
    .sort((a, b) => (b.jne?.at ?? "").localeCompare(a.jne?.at ?? ""));

  // Akun operasional juga melihat case yang dikerjakannya, bukan hanya yang dibuat.
  const mine = requests
    .filter((r) => {
      return visibleHistory(
        (!!currentAccount && r.createdBy === currentAccount.id) ||
        (!!currentAccount && r.acceptedByAccountId === currentAccount.id) ||
        r.createdByName === actorName ||
        r.acceptedBy === actorName ||
        r.acceptedByDisplay === actorName ||
        r.dispatchedBy === actorName
      );
    })
    .filter((r) => inRange(r.createdAt))
    .filter((r) => {
      const entry = dispatchEntries.find((e) => e.ticket === r.ticket);
      return matchOrder(r.orderNo, r.poNumber, r.ticket, r.awb, entry?.trackingNo, entry?.jne?.newAwb);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Kartu ringkasan menghitung semua status agar sisa tiap status tetap terlihat
  // walaupun daftar sedang difilter ke satu status.
  const mineAll = mine;
  const mineFiltered = mine.filter((r) => statusFilter === "all" || r.status === statusFilter);

  const myTf = tfCases
    .filter((c) => tab !== FOLLOW_UP_DISPATCHED || isFollowUpDispatched(c))
    .filter(
      (c) =>
        visibleHistory(
        c.createdByName === actorName ||
        c.adminName === actorName ||
        c.adminDisplayName === actorName),
    )
    .filter((c) => inRange(c.createdAt))
    .filter((c) => statusFilter === "all" || tfGroup(c) === statusFilter)
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myHeron = heronCases
    .filter(
      (c) =>
        visibleHistory(
        c.createdByName === actorName ||
        c.adminName === actorName ||
        c.adminDisplayName === actorName),
    )
    .filter((c) => inRange(c.createdAt))
    .filter((c) => statusFilter === "all" || heronStatusOf(c) === statusFilter)
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const activeCount = tab === "dispatched" ? myDispatch.length : tab === "jne" ? myJne.length :
    tab === "pengiriman-ulang" ? mineFiltered.length : isTfHistory ? myTf.length : myHeron.length;

  const driveIds = (rows: unknown[]) => rows.map(row => {
    const record = row as { id?: string; ticket?: string };
    return record.id ?? record.ticket ?? "";
  }).filter(Boolean);
  const driveGroup = (rows: unknown[], stamp: string) => <DriveHistoryDialog module={tab} ids={driveIds(rows)} stamp={stamp} />;
  const activeRows = tab === "dispatched" ? myDispatch : tab === "jne" ? myJne : tab === "pengiriman-ulang" ? mineFiltered : isTfHistory ? myTf : myHeron;
  const driveStamp = dateFrom && dateTo ? `${dateFrom}_${dateTo}` : dateFrom || dateTo || new Date().toISOString().slice(0, 10);

  const toCsvLines = (rows: (string | number)[][]) =>
    rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");

  const jneCsvRows = (rows: typeof myJne) => [
    ["No Tiket", "No Resi Pengiriman Ulang", "Nama Penerima Paket", "No Resi Terbaru", "Ongkir", "Diupdate Oleh", "Waktu Update", ...FU_HEADERS],
    ...rows.map((e) => [
      e.ticket, e.trackingNo, e.jne?.receiverName ?? "", e.jne?.newAwb ?? "",
      e.jne?.ongkir ?? "", e.jne?.by ?? "", e.jne ? formatDateTime(e.jne.at) : "",
      ...followUpCells(followUp.record("jne", e.ticket)),
    ]),
  ];

  const dispatchCsvRows = (rows: typeof myDispatch) => [
    ["No Tiket", "No Resi Pengiriman Ulang", "PIC Dispatched", "Waktu Dispatch", "Status JNE", ...FU_HEADERS],
    ...rows.map((e) => [
      e.ticket, e.trackingNo, e.pic, formatDateTime(e.submittedAt),
      e.jne ? "Sudah Update JNE" : "Menunggu Update JNE",
      ...followUpCells(followUp.record("dispatched", e.ticket)),
    ]),
  ];

  const tfCsv = (rows: typeof myTf) => taskforceToCsv(rows.map(taskForceRecapFields));

  const heronCsv = (rows: typeof myHeron) =>
    heronToCsv(
      rows.map((c) => ({
        ...c,
        statusLabel: heronStatusLabel(heronStatusOf(c)),
        adminName: c.adminDisplayName || c.adminName,
      })),
    );

  /** Unduh rekap satu tanggal dari header kelompok tanggal. */
  function downloadGroup(rows: unknown[], key: string) {
    const stamp = key || "tanpa-tanggal";
    if (tab === "jne") {
      downloadCsv(`history-paket-jne-${stamp}.csv`, toCsvLines(jneCsvRows(rows as typeof myJne)));
    } else if (tab === "dispatched") {
      downloadCsv(`riwayat-dispatched-${stamp}.csv`, toCsvLines(dispatchCsvRows(rows as typeof myDispatch)));
    } else if (tab === "pengiriman-ulang") {
      downloadCsv(`riwayat-pengiriman-ulang-${stamp}.csv`, requestsToCsv(rows as typeof mine));
    } else if (isTfHistory) {
      downloadCsv(`riwayat-${tab}-${stamp}.csv`, tfCsv(rows as typeof myTf));
    } else {
      downloadCsv(`riwayat-heron-cctv-${stamp}.csv`, heronCsv(rows as typeof myHeron));
    }
    toast.success(`Rekap tanggal ${stamp} diunduh.`);
  }

  function exportCsv() {
    const today = new Date().toISOString().slice(0, 10);
    const stamp = dateFrom && dateTo ? `${dateFrom}_${dateTo}` : (dateFrom || dateTo || today);
    if (tab === "pengiriman-ulang" || tab === "dispatched" || tab === "jne") {
      if (!activeCount) {
        toast.info("Tidak ada hasil pengerjaan untuk diunduh pada rentang ini.");
        return;
      }
      // Dispatched & JNE: unduhan berisi detail pengerjaan mereka sendiri.
      if (tab === "jne") {
        downloadCsv(`history-paket-jne-${stamp}.csv`, toCsvLines(jneCsvRows(myJne)));
        return;
      }
      if (tab === "dispatched") {
        downloadCsv(`riwayat-dispatched-${stamp}.csv`, toCsvLines(dispatchCsvRows(myDispatch)));
        return;
      }
      downloadCsv(`riwayat-pengiriman-ulang-${stamp}.csv`, requestsToCsv(mineFiltered));
    } else if (isTfHistory) {
      if (!myTf.length) {
        toast.info("Tidak ada case untuk diunduh pada rentang ini.");
        return;
      }
      downloadCsv(`riwayat-${tab}-${stamp}.csv`, tfCsv(myTf));
    } else {
      if (!myHeron.length) {
        toast.info("Tidak ada case untuk diunduh pada rentang ini.");
        return;
      }
      downloadCsv(`riwayat-heron-cctv-${stamp}.csv`, heronCsv(myHeron));
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">{monitoring ? "Riwayat Semua Akun" : "Riwayat Saya"} — {MODULE_LABEL[tab]}</h1>
           <p className="text-sm text-muted-foreground">
             {monitoring ? "Semua akun" : `${actorName}${currentAccount ? ` (${currentAccount.position})` : ""}`} · {MODULE_LABEL[tab]}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft className="size-4" />
              Kembali ke Halaman Utama
            </Link>
          </Button>
        </div>
      </div>

      {monitoring && <DeletionHistory collection={tab === FOLLOW_UP_DISPATCHED ? FOLLOW_UP_DISPATCHED : isTfHistory ? "taskforce" : tab === "heron" ? "heron" : "requests"} query={key} dateFrom={dateFrom} dateTo={dateTo} />}
      {monitoring && tab === "task-force" && <DeletionHistory collection={FOLLOW_UP_DISPATCHED} query={key} dateFrom={dateFrom} dateTo={dateTo} />}

      {monitoring && <nav aria-label="Layanan riwayat" className="flex flex-wrap gap-2">
        {(Object.keys(MODULE_LABEL) as ModuleKey[]).filter(module => module !== "task-force" || canOpenTaskForceList(currentAccount?.position)).map(module => (
          <Button key={module} asChild size="sm" variant={tab === module ? "default" : "outline"}>
            <Link to="/riwayat" search={{ modul: module }} aria-current={tab === module ? "page" : undefined}>
              {MODULE_LABEL[module]}
            </Link>
          </Button>
        ))}
      </nav>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          <Input
            type="date"
            aria-label="Dari tanggal"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 w-[8.5rem] border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="date"
            aria-label="Sampai tanggal"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 w-[8.5rem] border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger aria-label="Filter status" className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            {tab === "pengiriman-ulang" &&
              STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {statusLabel(s)}
                </SelectItem>
              ))}
            {(isTfHistory || tab === "heron") && (
              <>
                <SelectItem value="waiting">Waiting</SelectItem>
                <SelectItem value="progress">On Progress</SelectItem>
                {isTfHistory && <SelectItem value="pending">Pending</SelectItem>}
                <SelectItem value="done">Done</SelectItem>
                {isTfHistory && <SelectItem value="cancel">Cancel</SelectItem>}
              </>
            )}
            {(tab === "dispatched" || tab === "jne") && (
              <>
                <SelectItem value="sudah">Sudah Update JNE</SelectItem>
                {tab === "dispatched" && <SelectItem value="belum">Menunggu Update JNE</SelectItem>}
              </>
            )}
          </SelectContent>
        </Select>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
             placeholder="Cari no. order / no. tiket / resi..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {hasFilters && (
          <Button type="button" variant="ghost" onClick={resetFilters}>
            <X className="size-4" />
            Hapus Filter
          </Button>
        )}
        <Button variant="outline" onClick={exportCsv} className="w-full sm:w-auto">
          <Download className="size-4" />
          Unduh Rekap
        </Button>
        {driveGroup(activeRows, driveStamp)}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        {activeCount} {tab === "dispatched" || tab === "jne" ? "hasil pengerjaan" : "case"} pada rentang ini
      </p>

      {(tab === "pengiriman-ulang" || tab === "dispatched" || tab === "jne") && (
        <>
          {tab === "pengiriman-ulang" && (
            <MetricCards rows={mineAll} activeStatus={statusFilter} onSelectStatus={setStatusFilter} />
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold">
               {tab === "dispatched"
                ? monitoring ? "Hasil Scan Semua Akun" : "Hasil Scan yang Saya Submit"
                 : tab === "jne"
                   ? "Hasil Update JNE Semua Akun"
                  : "History Request Pengiriman Ulang"}
            </h2>
             {activeCount === 0 ? (
              <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
                 Belum ada pekerjaan {MODULE_LABEL[tab]} pada rentang tanggal ini.
              </p>
             ) : tab === "jne" ? (
              <DateGroups
                 items={followUp.sort(myJne, "jne", e => e.ticket)}
                isConfirmed={(e) => followUp.confirmed("jne", e.ticket)}
                 getDate={(e) => e.jne?.at ?? ""}
                countLabel="paket"
                onDownload={downloadGroup}
                renderDrive={driveGroup}
                renderTable={(rows) => (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">No Resi Pengiriman Ulang</th>
                          <th className="py-2 pr-4 font-medium">Nama Penerima Paket</th>
                          <th className="py-2 pr-4 font-medium">No Resi Terbaru</th>
                          <th className="py-2 pr-4 font-medium">Ongkir</th>
                          <th className="py-2 pr-4 font-medium">Waktu Update</th>
                          {showFU && <th className="py-2 font-medium">Follow Up Customer</th>}
                        </tr>
                      </thead>
                      <tbody>
                         {rows.map((e) => (
                             <tr key={e.ticket} className={`border-b border-border/60 last:border-0 ${followUp.confirmed("jne", e.ticket) ? "customer-followed-up" : ""}`}>
                               <td className="py-2 pr-4 font-medium">{e.trackingNo}{deletedRequestIds.includes(e.ticket) && <DeletedCaseNotice ticket={e.ticket} />}</td>
                              <td className="py-2 pr-4">{e?.jne?.receiverName ?? "-"}</td>
                              <td className="py-2 pr-4 font-semibold">{e?.jne?.newAwb ?? "-"}</td>
                              <td className="py-2 pr-4">
                                {e?.jne ? `Rp${e.jne.ongkir.toLocaleString("id-ID")}` : "-"}
                              </td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                {e?.jne ? formatDateTime(e.jne.at) : "-"}
                              </td>
                              {showFU && <td className="py-2"><CustomerFollowUpCheckbox module="jne" id={e.ticket} orderNo={requests.find(r => r.ticket === e.ticket)?.orderNo ?? e.ticket} /></td>}
                             </tr>
                         ))}
                      </tbody>
                    </table>
                  </div>
                )}
              />
             ) : tab === "dispatched" ? (
              <DateGroups
                 items={followUp.sort(myDispatch, "dispatched", e => e.ticket)}
                isConfirmed={(e) => followUp.confirmed("dispatched", e.ticket)}
                 getDate={(e) => e.submittedAt}
                 countLabel="hasil scan"
                 onDownload={downloadGroup}
                 renderDrive={driveGroup}
                renderTable={(rows) => (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">No Resi Pengiriman Ulang</th>
                          <th className="py-2 pr-4 font-medium">PIC Dispatched</th>
                          <th className="py-2 pr-4 font-medium">Waktu Dispatch</th>
                          {showFU && <th className="py-2 pr-4 font-medium">Follow Up Customer</th>}
                          <th className="py-2 font-medium">Status JNE</th>
                        </tr>
                      </thead>
                      <tbody>
                         {rows.map((e) => (
                             <tr key={e.ticket} className={`border-b border-border/60 last:border-0 ${followUp.confirmed("dispatched", e.ticket) ? "customer-followed-up" : ""}`}>
                               <td className="py-2 pr-4 font-medium">{e.trackingNo}{deletedRequestIds.includes(e.ticket) && <DeletedCaseNotice ticket={e.ticket} />}</td>
                               <td className="py-2 pr-4">{e.pic}</td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                 {formatDateTime(e.submittedAt)}
                              </td>
                              {showFU && <td className="py-2 pr-4"><CustomerFollowUpCheckbox module="dispatched" id={e.ticket} orderNo={requests.find(r => r.ticket === e.ticket)?.orderNo ?? e.ticket} /></td>}
                              <td className="py-2">
                                {e?.jne ? "Sudah Update JNE" : "Menunggu Update JNE"}
                              </td>
                             </tr>
                         ))}
                      </tbody>
                    </table>
                  </div>
                )}
              />
            ) : (
              <DateGroups
                items={followUp.sort(mineFiltered, "pengiriman-ulang", r => r.ticket)}
                isConfirmed={(r) => followUp.confirmed("pengiriman-ulang", r.ticket)}
                 getDate={(r) => r.createdAt}
                countLabel="request"
                onDownload={downloadGroup}
                renderDrive={driveGroup}
                renderTable={(rows) => (
                  <RequestTable rows={rows} actionLabel="Detail" showWorker showFollowUp={showFU} />
                )}
              />
            )}
          </section>

        </>
      )}

      {isTfHistory && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{`Riwayat ${MODULE_LABEL[tfModule]} Semua Akun`}</h2>
          {myTf.length === 0 ? (
            <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
              Belum ada case pada rentang tanggal ini.{" "}
              {position === "Customer Service" && <Link to="/task-force/buat" className="text-brand underline">
                Buat case
              </Link>}
            </p>
          ) : (
            <DateGroups
              items={followUp.sort(myTf, tfModule, c => c.id)}
                isConfirmed={(c) => followUp.confirmed(tfModule, c.id)}
              getDate={(c) => c.createdAt}
              countLabel="case"
              onDownload={downloadGroup}
              renderDrive={driveGroup}
              renderTable={(rows) => (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">ID Case</th>
                        <th className="py-2 pr-4 font-medium">No. Order</th>
                        <th className="py-2 pr-4 font-medium">Marketplace</th>
                        <th className="py-2 pr-4 font-medium">Brand</th>
                        <th className="py-2 pr-4 font-medium">Kategori</th>
                        <th className="py-2 pr-4 font-medium">Status</th>
                        <th className="py-2 pr-4 font-medium">Dikerjakan Oleh</th>
                        <th className="py-2 pr-4 font-medium">Dibuat</th>
                        {showFU && <th className="py-2 font-medium">Follow Up Customer</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((c) => (
                        <tr key={c.id} className={`border-b border-border/60 last:border-0 ${followUp.confirmed(tfModule, c.id) ? "customer-followed-up" : ""}`}>
                          <td className="py-2 pr-4">
                            <Link
                              to="/task-force/$id"
                              params={{ id: c.id }}
                              className="font-medium text-brand underline"
                            >
                              {c.id}
                            </Link>
                          </td>
                          <td className="py-2 pr-4">{c.orderNo}</td>
                          <td className="py-2 pr-4">{c.marketplace}</td>
                          <td className="py-2 pr-4">{c.brand}</td>
                          <td className="py-2 pr-4">{c.caseCategory}</td>
                          <td className="py-2 pr-4">{taskForceRecapFields(c).statusLabel}</td>
                          <td className="py-2 pr-4">
                            {c.adminDisplayName || c.adminName || "-"}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
                          {showFU && <td className="py-2"><CustomerFollowUpCheckbox module={tfModule} id={c.id} orderNo={c.orderNo} /></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            />
          )}
        </section>
      )}

      {tab === "heron" && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Riwayat Heron & CCTV Semua Akun</h2>
          {myHeron.length === 0 ? (
            <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
              Belum ada case pada rentang tanggal ini.{" "}
              {!monitoring && <Link to="/heron/buat" className="text-brand underline">
                Buat case
              </Link>}
            </p>
          ) : (
            <DateGroups
              items={followUp.sort(myHeron, "heron", c => c.id)}
                isConfirmed={(c) => followUp.confirmed("heron", c.id)}
              getDate={(c) => c.createdAt}
              countLabel="case"
              onDownload={downloadGroup}
              renderDrive={driveGroup}
              renderTable={(rows) => (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">ID Case</th>
                        <th className="py-2 pr-4 font-medium">No. Order</th>
                        <th className="py-2 pr-4 font-medium">Marketplace</th>
                        <th className="py-2 pr-4 font-medium">Brand</th>
                        <th className="py-2 pr-4 font-medium">Status</th>
                        <th className="py-2 pr-4 font-medium">Dikerjakan Oleh</th>
                        <th className="py-2 pr-4 font-medium">Dibuat</th>
                        {showFU && <th className="py-2 font-medium">Follow Up Customer</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((c) => (
                        <tr key={c.id} className={`border-b border-border/60 last:border-0 ${followUp.confirmed("heron", c.id) ? "customer-followed-up" : ""}`}>
                          <td className="py-2 pr-4">
                            <Link
                              to="/heron/$id"
                              params={{ id: c.id }}
                              className="font-medium text-brand underline"
                            >
                              {c.id}
                            </Link>
                          </td>
                          <td className="py-2 pr-4">{c.orderNo}</td>
                          <td className="py-2 pr-4">{c.marketplace}</td>
                          <td className="py-2 pr-4">{c.brand}</td>
                          <td className="py-2 pr-4">
                            {heronStatusLabel(heronStatusOf(c))}
                          </td>
                          <td className="py-2 pr-4">
                            {c.adminDisplayName || c.adminName || "-"}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
                          {showFU && <td className="py-2"><CustomerFollowUpCheckbox module="heron" id={c.id} orderNo={c.orderNo} /></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            />
          )}
        </section>
      )}
    </div>
  );
}
