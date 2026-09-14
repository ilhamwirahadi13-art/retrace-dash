import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { RequestFilters, applyFilters, emptyFilters } from "@/components/RequestFilters";
import { downloadCsv, requestsToCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";
import { REASONS, STATUSES } from "@/lib/types";

export const Route = createFileRoute("/laporan")({
  head: () => ({
    meta: [
      { title: "Laporan & Rekap Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Rekap jumlah request pengiriman ulang per status dan per alasan, lengkap dengan export data ke CSV/Excel.",
      },
      { property: "og:title", content: "Laporan & Rekap Pengiriman Ulang" },
      {
        property: "og:description",
        content: "Rekap dan export data request pengiriman ulang barang.",
      },
    ],
  }),
  component: Laporan,
});

function Laporan() {
  const { requests } = useStore();
  const [filters, setFilters] = useState(emptyFilters);
  const rows = applyFilters(requests, filters);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Laporan &amp; Rekap</h1>
          <p className="text-sm text-muted-foreground">
            Rekap {rows.length} request sesuai filter yang aktif.
          </p>
        </div>
        <Button
          onClick={() => {
            downloadCsv(`rekap-pengiriman-ulang-${Date.now()}.csv`, requestsToCsv(rows));
            toast.success("Rekap berhasil diunduh (CSV)");
          }}
        >
          <Download className="size-4" />
          Export / Download
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-background p-4">
        <RequestFilters value={filters} onChange={setFilters} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-background p-4">
          <h2 className="mb-3 text-sm font-semibold">Rekap per Status</h2>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {STATUSES.map((s) => (
                <TableRow key={s}>
                  <TableCell>
                    <StatusBadge status={s} />
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {rows.filter((r) => r.status === s).length}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <h2 className="mb-3 text-sm font-semibold">Rekap per Alasan</h2>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>Alasan Pengiriman Ulang</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {REASONS.map((a) => (
                <TableRow key={a}>
                  <TableCell>{a}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {rows.filter((r) => r.reason === a).length}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
