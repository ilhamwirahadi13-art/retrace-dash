import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, ArrowLeft, Download, Bell } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MetricCards } from "@/components/MetricCards";
import { RequestTable } from "@/components/RequestTable";
import { isCaseDone, sortByPriority } from "@/lib/types";
import { RequestFilters, applyFilters, emptyFilters } from "@/components/RequestFilters";
import { useStore } from "@/lib/store";
import { canDownloadMagpie, canViewCase } from "@/lib/access";
import { downloadCsv, requestsToCsv } from "@/lib/csv";
import { dateRangeSuffix } from "@/components/DateRangeFilter";

export const Route = createFileRoute("/pengiriman-ulang")({
  head: () => ({
    meta: [
      { title: "Dashboard CS — Pengiriman Ulang Barang" },
      {
        name: "description",
        content:
          "Pantau seluruh request pengiriman ulang barang: total request, status proses, hingga selesai dalam satu dashboard Customer Service.",
      },
      { property: "og:title", content: "Dashboard CS — Pengiriman Ulang Barang" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Dashboard Customer Service untuk membuat dan memantau request pengiriman ulang.",
      },
    ],
  }),
  component: CsDashboard,
});

function CsDashboard() {
  const navigate = useNavigate();
  const { requests, role, actorName, currentAccount } = useStore();
  const [filters, setFilters] = useState(emptyFilters);
  const visible = useMemo(
    () =>
      requests.filter((r) =>
        canViewCase(
          { createdByName: r.createdByName, handledBy: r.acceptedBy },
          { role, actorName, position: currentAccount?.position },
        ),
      ),
    [requests, role, actorName, currentAccount],
  );
  const rows = useMemo(() => sortByPriority(applyFilters(visible.filter((r) => !isCaseDone(r)), filters)), [visible, filters]);
  const newCount = useMemo(() => visible.filter((r) => !isCaseDone(r) && !r.acceptedAt).length, [visible]);
  const showNewBanner = currentAccount?.position === "Admin Fulfillment" && newCount > 0;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="w-fit -mb-2">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Kembali ke Halaman Awal
        </Link>
      </Button>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Dashboard Customer Care</h1>
          <p className="text-sm text-muted-foreground">
            {"\n"}
          </p>
        </div>
        {currentAccount?.position !== "Admin Fulfillment" && currentAccount?.position !== "Koordinator" && (
          <Button asChild className="shrink-0">
            <Link to="/cs/buat-request">
              <Plus className="size-4" />
              Buat Request
            </Link>
          </Button>
        )}
      </div>

      <MetricCards
        rows={visible}
        activeStatus={filters.status}
        onSelectStatus={(status) => status === "Selesai" ? navigate({ to: "/riwayat", search: { modul: "pengiriman-ulang", status: "done" } }) : setFilters((f) => ({ ...f, status }))}
      />

      {showNewBanner && (
        <div className="flex items-center gap-2 rounded-lg border border-status-wait/40 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <Bell className="size-4 shrink-0" />
          <p>
            <span className="font-semibold">{newCount} case baru</span> dari Customer Care menunggu
            dikerjakan Tim Operasional.
          </p>
        </div>
      )}

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Daftar Request Pengiriman Ulang</h2>
          <Button asChild variant="outline" size="sm"><Link to="/riwayat" search={{ modul: "pengiriman-ulang" }}>Riwayat Saya</Link></Button>
          <Button variant="outline" size="sm" onClick={() => {
            if (!rows.length) {
              toast.info("Tidak ada case untuk diunduh.");
              return;
            }
            downloadCsv(
              `rekap-pengiriman-ulang-${new Date().toISOString().slice(0, 10)}${dateRangeSuffix({ from: filters.from, to: filters.to })}.csv`,
              requestsToCsv(rows),
            );
            toast.success(`${rows.length} case diunduh.`);
          }}>
            <Download className="size-4" />
            Unduh Rekap
          </Button>
        </div>
        <RequestFilters value={filters} onChange={setFilters} />
        <RequestTable rows={rows} actionLabel="Detail" showWorker showSla showAssign showMagpie={canDownloadMagpie(currentAccount?.position)} />
      </section>
    </div>
  );
}
