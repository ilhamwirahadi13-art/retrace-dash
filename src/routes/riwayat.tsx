import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RequestTable } from "@/components/RequestTable";
import { MetricCards } from "@/components/MetricCards";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { tfStatusLabel, useTaskForce } from "@/lib/taskforce";
import { heronStatusLabel, heronStatusOf, useHeron } from "@/lib/heron";
import { useDispatchFlow } from "@/lib/dispatch";
import { downloadCsv, heronToCsv, requestsToCsv, taskforceToCsv } from "@/lib/csv";

type ModuleKey = "pengiriman-ulang" | "task-force" | "heron" | "dispatched" | "jne";

export const Route = createFileRoute("/riwayat")({
  validateSearch: (search: Record<string, unknown>): { modul?: ModuleKey } => {
    const m = search["modul"];
    return m === "pengiriman-ulang" || m === "task-force" || m === "heron" || m === "dispatched" || m === "jne"
      ? { modul: m }
      : {};
  },
  head: () => ({
    meta: [
      { title: "Riwayat Akun Saya — Pengiriman Ulang Barang" },
      {
        name: "description",
        content:
          "Riwayat request dan aktivitas per halaman yang hanya berkaitan dengan akun yang sedang aktif.",
      },
      { property: "og:title", content: "Riwayat Akun Saya — Pengiriman Ulang Barang" },
      {
        property: "og:description",
        content: "Lihat request dan aktivitas milik akun Anda sendiri per halaman.",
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
}: {
  items: T[];
  getDate: (item: T) => string;
  countLabel: string;
  renderTable: (rows: T[]) => ReactNode;
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const groups: { key: string; label: string; rows: T[] }[] = [];
  for (const it of items) {
    const iso = getDate(it);
    const key = localDateKey(iso) || "tanpa-tanggal";
    const label = key === "tanpa-tanggal" ? "Tanpa Tanggal" : DAY_FMT.format(new Date(iso));
    const g = groups.find((x) => x.key === key);
    if (g) g.rows.push(it);
    else groups.push({ key, label, rows: [it] });
  }
  if (!groups.length) return null;

  return (
    <div className="space-y-2">
      {groups.map((g) => {
        const isOpen = !closed[g.key];
        return (
          <div key={g.key} className="overflow-hidden rounded-lg border border-border bg-background">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setClosed((s) => ({ ...s, [g.key]: isOpen }))}
              className="grid h-auto w-full grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-none px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
              aria-expanded={isOpen}
            >
              <ChevronRight
                className={`size-4 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`}
              />
              <CalendarDays className="size-4 text-brand" />
              <span className="truncate text-sm font-semibold">{g.label}</span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                <span className="font-semibold text-brand">{g.rows.length}</span> {countLabel}
              </span>
            </Button>
            {isOpen && <div className="border-t border-border">{renderTable(g.rows)}</div>}
          </div>
        );
      })}
    </div>
  );
}

function RiwayatPage() {
  const { modul } = Route.useSearch();
  const { requests, currentAccount, actorName } = useStore();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  const { entries: dispatchEntries } = useDispatchFlow();
  const position = currentAccount?.position ?? "";
  // Riwayat selalu per kartu/modul — tidak ada tampilan gabungan semua case.
  const tab: ModuleKey = modul ?? (position === "Dispatched" ? "dispatched" : position === "JNE" ? "jne" : "pengiriman-ulang");
  const [q, setQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const key = q.trim().toLowerCase();
  const matchOrder = (...values: (string | undefined)[]) =>
    !key || values.some((v) => (v ?? "").toLowerCase().includes(key));

  const inRange = (iso: string) => {
    const k = localDateKey(iso);
    if (!k) return true;
    if (dateFrom && k < dateFrom) return false;
    if (dateTo && k > dateTo) return false;
    return true;
  };

  // Akun operasional juga melihat case yang dikerjakannya, bukan hanya yang dibuat.
  // Khusus Dispatched & JNE: riwayat murni berdasarkan pengerjaan mereka sendiri.
  const workDateOf = (r: (typeof requests)[number]): string => {
    const entry = dispatchEntries.find((e) => e.ticket === r.ticket);
    if (tab === "dispatched") return entry?.submittedAt ?? r.dispatchedAt ?? r.createdAt;
    if (tab === "jne") return entry?.jne?.at ?? r.createdAt;
    return r.createdAt;
  };
  const mine = requests
    .filter((r) => {
      if (tab === "dispatched") {
        const entry = dispatchEntries.find((e) => e.ticket === r.ticket);
        return !!entry && (entry.accountId ? entry.accountId === currentAccount?.id : entry.pic === actorName);
      }
      if (tab === "jne") {
        const entry = dispatchEntries.find((e) => e.ticket === r.ticket);
        return !!entry?.jne && (entry.jne.accountId ? entry.jne.accountId === currentAccount?.id : entry.jne.by === actorName);
      }
      return (
        (currentAccount && r.createdBy === currentAccount.id) ||
        r.createdByName === actorName ||
        r.acceptedBy === actorName ||
        r.acceptedByDisplay === actorName ||
        r.dispatchedBy === actorName
      );
    })
    .filter((r) => inRange(workDateOf(r)))
    .filter((r) => {
      const entry = dispatchEntries.find((e) => e.ticket === r.ticket);
      return matchOrder(r.orderNo, r.poNumber, r.ticket, r.awb, entry?.trackingNo, entry?.jne?.newAwb);
    })
    .sort((a, b) => workDateOf(b).localeCompare(workDateOf(a)));

  const myTf = tfCases
    .filter(
      (c) =>
        c.createdByName === actorName ||
        c.adminName === actorName ||
        c.adminDisplayName === actorName,
    )
    .filter((c) => inRange(c.createdAt))
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myHeron = heronCases
    .filter(
      (c) =>
        c.createdByName === actorName ||
        c.adminName === actorName ||
        c.adminDisplayName === actorName,
    )
    .filter((c) => inRange(c.createdAt))
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const activeCount =
    tab === "pengiriman-ulang" || tab === "dispatched" || tab === "jne" ? mine.length : tab === "task-force" ? myTf.length : myHeron.length;

  function exportCsv() {
    const today = new Date().toISOString().slice(0, 10);
    const stamp = dateFrom && dateTo ? `${dateFrom}_${dateTo}` : (dateFrom || dateTo || today);
    if (tab === "pengiriman-ulang" || tab === "dispatched" || tab === "jne") {
      if (!mine.length) {
        toast.info("Tidak ada request untuk diunduh pada rentang ini.");
        return;
      }
      // Dispatched & JNE: unduhan berisi detail pengerjaan mereka sendiri.
      if (tab === "jne") {
        const rows = [
          ["No Tiket", "No Resi Pengiriman Ulang", "Nama Penerima Paket", "No Resi Terbaru", "Ongkir", "Diupdate Oleh", "Waktu Update"],
          ...mine.map((r) => {
            const e = dispatchEntries.find((en) => en.ticket === r.ticket);
            return [
              r.ticket,
              r.awb || e?.trackingNo || "",
              e?.jne?.receiverName ?? "",
              e?.jne?.newAwb ?? "",
              e?.jne?.ongkir ?? "",
              e?.jne?.by ?? "",
              e?.jne ? formatDateTime(e.jne.at) : "",
            ];
          }),
        ];
        downloadCsv(
          `history-paket-jne-${stamp}.csv`,
          rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n"),
        );
        return;
      }
      if (tab === "dispatched") {
        const rows = [
          ["No Tiket", "No Resi Pengiriman Ulang", "PIC Dispatched", "Waktu Dispatch", "Status JNE"],
          ...mine.map((r) => {
            const e = dispatchEntries.find((en) => en.ticket === r.ticket);
            return [
              r.ticket,
              r.awb || e?.trackingNo || "",
              e?.pic ?? r.dispatchedBy ?? "",
              e?.submittedAt ? formatDateTime(e.submittedAt) : "",
              e?.jne ? "Sudah Update JNE" : "Menunggu Update JNE",
            ];
          }),
        ];
        downloadCsv(
          `riwayat-dispatched-${stamp}.csv`,
          rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n"),
        );
        return;
      }
      downloadCsv(`riwayat-pengiriman-ulang-${stamp}.csv`, requestsToCsv(mine));
    } else if (tab === "task-force") {
      if (!myTf.length) {
        toast.info("Tidak ada case untuk diunduh pada rentang ini.");
        return;
      }
      downloadCsv(
        `riwayat-task-force-${stamp}.csv`,
        taskforceToCsv(
          myTf.map((c) => ({
            ...c,
            statusLabel: tfStatusLabel(c.status ?? c.progress),
            orderStatus:
              c.status === "Done" ? "Done Pengiriman" : c.status === "Cancel" ? "Cancel" : "",
            adminName: c.adminDisplayName || c.adminName,
          })),
        ),
      );
    } else {
      if (!myHeron.length) {
        toast.info("Tidak ada case untuk diunduh pada rentang ini.");
        return;
      }
      downloadCsv(
        `riwayat-heron-cctv-${stamp}.csv`,
        heronToCsv(
          myHeron.map((c) => ({
            ...c,
            statusLabel: heronStatusLabel(heronStatusOf(c)),
            adminName: c.adminDisplayName || c.adminName,
          })),
        ),
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Riwayat Saya — {MODULE_LABEL[tab]}</h1>
          <p className="text-sm text-muted-foreground">
            Hanya menampilkan case {MODULE_LABEL[tab]} milik {actorName}
            {currentAccount ? ` (${currentAccount.position})` : ""}.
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
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
             placeholder="Cari no. order / no. tiket / resi..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Button variant="outline" onClick={exportCsv} className="w-full sm:w-auto">
          <Download className="size-4" />
          Unduh Rekap
        </Button>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        {activeCount} case pada rentang ini
      </p>

      {(tab === "pengiriman-ulang" || tab === "dispatched" || tab === "jne") && (
        <>
          {tab === "pengiriman-ulang" && <MetricCards rows={mine} />}

          <section className="space-y-3">
            <h2 className="text-base font-semibold">
               {tab === "dispatched"
                ? "Request yang Saya Dispatch"
                 : tab === "jne"
                  ? "History Paket JNE"
                  : "History Request Pengiriman Ulang"}
            </h2>
            {mine.length === 0 ? (
              <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
                 Belum ada pekerjaan {MODULE_LABEL[tab]} dari akun ini pada rentang tanggal ini.
              </p>
             ) : tab === "jne" ? (
              <DateGroups
                items={mine}
                getDate={(r) => workDateOf(r)}
                countLabel="paket"
                renderTable={(rows) => (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">No Resi Pengiriman Ulang</th>
                          <th className="py-2 pr-4 font-medium">Nama Penerima Paket</th>
                          <th className="py-2 pr-4 font-medium">No Resi Terbaru</th>
                          <th className="py-2 pr-4 font-medium">Ongkir</th>
                          <th className="py-2 font-medium">Waktu Update</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const e = dispatchEntries.find((en) => en.ticket === r.ticket);
                          return (
                            <tr key={r.ticket} className="border-b border-border/60 last:border-0">
                              <td className="py-2 pr-4">
                                <Link
                                  to="/request/$ticket"
                                  params={{ ticket: r.ticket }}
                                  className="font-medium text-brand underline"
                                >
                                  {r.awb || e?.trackingNo || r.ticket}
                                </Link>
                              </td>
                              <td className="py-2 pr-4">{e?.jne?.receiverName ?? "-"}</td>
                              <td className="py-2 pr-4 font-semibold">{e?.jne?.newAwb ?? "-"}</td>
                              <td className="py-2 pr-4">
                                {e?.jne ? `Rp${e.jne.ongkir.toLocaleString("id-ID")}` : "-"}
                              </td>
                              <td className="py-2 text-muted-foreground">
                                {e?.jne ? formatDateTime(e.jne.at) : "-"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              />
             ) : tab === "dispatched" ? (
              <DateGroups
                items={mine}
                getDate={(r) => workDateOf(r)}
                countLabel="request"
                renderTable={(rows) => (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-4 font-medium">No Resi Pengiriman Ulang</th>
                          <th className="py-2 pr-4 font-medium">PIC Dispatched</th>
                          <th className="py-2 pr-4 font-medium">Waktu Dispatch</th>
                          <th className="py-2 font-medium">Status JNE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const e = dispatchEntries.find((en) => en.ticket === r.ticket);
                          return (
                            <tr key={r.ticket} className="border-b border-border/60 last:border-0">
                              <td className="py-2 pr-4">
                                <Link
                                  to="/request/$ticket"
                                  params={{ ticket: r.ticket }}
                                  className="font-medium text-brand underline"
                                >
                                  {r.awb || e?.trackingNo || r.ticket}
                                </Link>
                              </td>
                              <td className="py-2 pr-4">{e?.pic ?? r.dispatchedBy ?? "-"}</td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                {e?.submittedAt ? formatDateTime(e.submittedAt) : "-"}
                              </td>
                              <td className="py-2">
                                {e?.jne ? "Sudah Update JNE" : "Menunggu Update JNE"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              />
            ) : (
              <DateGroups
                items={mine}
                getDate={(r) => workDateOf(r)}
                countLabel="request"
                renderTable={(rows) => (
                  <RequestTable rows={rows} actionLabel="Detail" showWorker />
                )}
              />
            )}
          </section>

        </>
      )}

      {tab === "task-force" && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Case Task Force yang Saya Buat</h2>
          {myTf.length === 0 ? (
            <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
              Belum ada case dari akun ini pada rentang tanggal ini.{" "}
              <Link to="/task-force/buat" className="text-brand underline">
                Buat case
              </Link>
            </p>
          ) : (
            <DateGroups
              items={myTf}
              getDate={(c) => c.createdAt}
              countLabel="case"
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
                        <th className="py-2 font-medium">Dibuat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((c) => (
                        <tr key={c.id} className="border-b border-border/60 last:border-0">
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
                          <td className="py-2 pr-4">{c.status ?? "Menunggu Jawaban"}</td>
                          <td className="py-2 pr-4">
                            {c.adminDisplayName || c.adminName || "-"}
                          </td>
                          <td className="py-2 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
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
          <h2 className="text-base font-semibold">Case Heron & CCTV yang Saya Buat</h2>
          {myHeron.length === 0 ? (
            <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
              Belum ada case dari akun ini pada rentang tanggal ini.{" "}
              <Link to="/heron/buat" className="text-brand underline">
                Buat case
              </Link>
            </p>
          ) : (
            <DateGroups
              items={myHeron}
              getDate={(c) => c.createdAt}
              countLabel="case"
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
                        <th className="py-2 font-medium">Dibuat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((c) => (
                        <tr key={c.id} className="border-b border-border/60 last:border-0">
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
                            {c.answeredAt ? "Sudah Dijawab" : "Menunggu Jawaban"}
                          </td>
                          <td className="py-2 pr-4">
                            {c.adminDisplayName || c.adminName || "-"}
                          </td>
                          <td className="py-2 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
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
