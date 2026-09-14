import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RequestTable } from "@/components/RequestTable";
import { RequestFilters, applyFilters, emptyFilters } from "@/components/RequestFilters";
import { downloadCsv, requestsToCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/cs/request")({
  head: () => ({
    meta: [
      { title: "Daftar Request Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Cari dan filter seluruh request pengiriman ulang berdasarkan status, nomor tiket, pesanan, resi, dan rentang tanggal.",
      },
      { property: "og:title", content: "Daftar Request Pengiriman Ulang" },
      {
        property: "og:description",
        content: "Pencarian dan filter request pengiriman ulang barang.",
      },
    ],
  }),
  component: RequestList,
});

function RequestList() {
  const { requests } = useStore();
  const [filters, setFilters] = useState(emptyFilters);
  const rows = applyFilters(requests, filters);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Daftar Request</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length} dari {requests.length} request ditampilkan.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            downloadCsv(`request-pengiriman-ulang-${Date.now()}.csv`, requestsToCsv(rows));
            toast.success("Data berhasil diunduh (CSV)");
          }}
        >
          <Download className="size-4" />
          Export CSV
        </Button>
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-background p-4">
        <RequestFilters value={filters} onChange={setFilters} />
        <RequestTable rows={rows} actionLabel="Detail" />
      </section>
    </div>
  );
}
