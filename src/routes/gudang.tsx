import { createFileRoute, Link } from "@tanstack/react-router";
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
import { MetricCards } from "@/components/MetricCards";
import { StatusBadge } from "@/components/StatusBadge";
import { StatusActions } from "@/components/StatusActions";
import { RequestFilters, applyFilters, emptyFilters } from "@/components/RequestFilters";
import { formatDate } from "@/lib/format";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/gudang")({
  head: () => ({
    meta: [
      { title: "Dashboard Gudang — Proses Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Tim Gudang memproses request pengiriman ulang: perbarui status, catat kendala, dan input nomor resi pengiriman baru.",
      },
      { property: "og:title", content: "Dashboard Gudang — Proses Pengiriman Ulang" },
      {
        property: "og:description",
        content: "Antarmuka Tim Gudang untuk memproses request pengiriman ulang barang.",
      },
    ],
  }),
  component: WarehouseDashboard,
});

function WarehouseDashboard() {
  const { requests, role } = useStore();
  const [filters, setFilters] = useState(emptyFilters);
  const rows = applyFilters(requests, filters);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Dashboard Gudang</h1>
        <p className="text-sm text-muted-foreground">
          Melihat request yang masuk dan melakukan proses pengiriman ulang.
        </p>
      </div>

      <MetricCards rows={requests} />

      <section className="space-y-3 rounded-xl border border-border bg-background p-4">
        <h2 className="text-base font-semibold">Daftar Request Pengiriman Ulang (Gudang)</h2>
        <RequestFilters value={filters} onChange={setFilters} />

        {role !== "gudang" && (
          <p className="rounded-md bg-brand-soft px-3 py-2 text-xs text-brand">
            Anda sedang masuk sebagai Customer Service — aksi proses hanya tersedia untuk Tim
            Gudang. Ganti peran di kanan atas.
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>No. Tiket</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Produk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    Tidak ada request yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.ticket}>
                  <TableCell className="font-medium whitespace-nowrap">{r.ticket}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.product}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <StatusActions request={r} compact />
                      <Button asChild size="sm" variant="outline">
                        <Link to="/request/$ticket" params={{ ticket: r.ticket }}>
                          Lihat
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}

export { toast };
