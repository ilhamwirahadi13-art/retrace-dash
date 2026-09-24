import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Package, ClipboardCheck, Cctv, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { RequestTable } from "@/components/RequestTable";
import { MetricCards } from "@/components/MetricCards";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type ModuleKey = "pengiriman-ulang" | "task-force" | "heron";

export const Route = createFileRoute("/riwayat")({
  validateSearch: (search: Record<string, unknown>): { modul?: ModuleKey } => {
    const m = search["modul"];
    return m === "pengiriman-ulang" || m === "task-force" || m === "heron"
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
    ],
  }),
  component: RiwayatPage,
});

const MODULE_TABS: { key: ModuleKey; label: string; icon: typeof Package }[] = [
  { key: "pengiriman-ulang", label: "Pengiriman Ulang", icon: Package },
  { key: "task-force", label: "Task Force", icon: ClipboardCheck },
  { key: "heron", label: "Heron & CCTV", icon: Cctv },
];

function RiwayatPage() {
  const { modul } = Route.useSearch();
  const { requests, currentAccount, actorName } = useStore();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  // Riwayat selalu per kartu/modul — tidak ada tampilan gabungan semua case.
  const tab: ModuleKey = modul ?? "pengiriman-ulang";
  const [q, setQ] = useState("");
  const key = q.trim().toLowerCase();
  const matchOrder = (...values: (string | undefined)[]) =>
    !key || values.some((v) => (v ?? "").toLowerCase().includes(key));

  const mine = requests
    .filter(
      (r) => (currentAccount && r.createdBy === currentAccount.id) || r.createdByName === actorName,
    )
    .filter((r) => matchOrder(r.orderNo, r.poNumber, r.ticket));

  const activity = requests
    .flatMap((r) =>
      r.history.filter((h) => h.actor === actorName).map((h) => ({ ...h, ticket: r.ticket })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));

  const myTf = tfCases
    .filter((c) => c.createdByName === actorName)
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const myHeron = heronCases
    .filter((c) => c.createdByName === actorName)
    .filter((c) => matchOrder(c.orderNo, c.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Riwayat Akun Saya</h1>
          <p className="text-sm text-muted-foreground">
            Hanya menampilkan data dan aktivitas milik {actorName}
            {currentAccount ? ` (${currentAccount.position})` : ""} — dipisah per halaman.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {modul && (
            <Button asChild variant="outline" size="sm">
              <Link to="/riwayat">Semua Riwayat</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft className="size-4" />
              Kembali ke Halaman Utama
            </Link>
          </Button>
        </div>
      </div>

      {!modul && (
      <div className="flex snap-x gap-2 overflow-x-auto pb-1">
        {MODULE_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
               "flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted",
              tab === t.key && "border-brand bg-brand-soft text-brand",
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>
      )}


       <div className="relative w-full sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Cari no. order / no. tiket..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {tab === "pengiriman-ulang" && (
        <>
          <MetricCards rows={mine} />

          <section className="space-y-3 rounded-xl border border-border bg-background p-4">
            <h2 className="text-base font-semibold">Request Pengiriman Ulang yang Saya Buat</h2>
            {mine.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada request dari akun ini.{" "}
                <Link to="/cs/buat-request" className="text-brand underline">
                  Buat request
                </Link>
              </p>
            ) : (
              <RequestTable rows={mine} actionLabel="Detail" />
            )}
          </section>

          <section className="space-y-3 rounded-xl border border-border bg-background p-5">
            <h2 className="text-base font-semibold">Aktivitas Saya</h2>
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada aktivitas tercatat.</p>
            ) : (
              <ol className="space-y-3">
                {activity.map((h, i) => (
                  <li key={`${h.ticket}-${i}`} className="relative pl-6">
                    <span className="absolute top-1.5 left-0 size-2.5 rounded-full bg-brand" />
                    <p className="text-sm font-medium">
                      {h.status ?? "Status Terbaru"} —{" "}
                      <Link
                        to="/request/$ticket"
                        params={{ ticket: h.ticket }}
                        className="text-brand underline"
                      >
                        {h.ticket}
                      </Link>
                    </p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(h.at)}</p>
                    {h.note && <p className="mt-1 text-sm text-foreground/80">{h.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      {tab === "task-force" && (
        <section className="space-y-3 rounded-xl border border-border bg-background p-4">
          <h2 className="text-base font-semibold">Case Task Force yang Saya Buat</h2>
          {myTf.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada case dari akun ini.{" "}
              <Link to="/task-force/buat" className="text-brand underline">
                Buat case
              </Link>
            </p>
          ) : (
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
                    <th className="py-2 font-medium">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {myTf.map((c) => (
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
                      <td className="py-2 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "heron" && (
        <section className="space-y-3 rounded-xl border border-border bg-background p-4">
          <h2 className="text-base font-semibold">Case Heron & CCTV yang Saya Buat</h2>
          {myHeron.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada case dari akun ini.{" "}
              <Link to="/heron/buat" className="text-brand underline">
                Buat case
              </Link>
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">ID Case</th>
                    <th className="py-2 pr-4 font-medium">No. Order</th>
                    <th className="py-2 pr-4 font-medium">Marketplace</th>
                    <th className="py-2 pr-4 font-medium">Brand</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {myHeron.map((c) => (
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
                      <td className="py-2 text-muted-foreground">{formatDateTime(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
