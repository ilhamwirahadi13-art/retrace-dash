import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BellRing, Check, Download, MessageSquare, Wrench } from "lucide-react";
import { toast } from "sonner";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { PriorityBadge } from "@/components/PriorityBadge";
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
import { downloadCsv, requestsToRekapCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/gudang")({
  head: () => ({
    meta: [
      { title: "Dashboard Gudang — Proses Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Tim Operasional memproses request pengiriman ulang: perbarui status, catat kendala, dan input nomor resi pengiriman baru.",
      },
      { property: "og:title", content: "Dashboard Gudang — Proses Pengiriman Ulang" },
      {
        property: "og:description",
        content: "Antarmuka Tim Operasional untuk memproses request pengiriman ulang barang.",
      },
    ],
  }),
  component: WarehouseDashboard,
});

function WarehouseDashboard() {
  const { requests, role, acceptRequest, actorName, currentAccount } = useStore();
  const navigate = useNavigate();
  const showIncomingNotice = currentAccount?.position === "Admin Fulfillment";
  const incoming = requests.filter((r) => !r.acceptedAt);
  const [filters, setFilters] = useState(emptyFilters);
  const rows = applyFilters(requests, filters);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Dashboard Operasional</h1>
        <p className="text-sm text-muted-foreground">
          Melihat request yang masuk dan melakukan proses pengiriman ulang.
        </p>
      </div>

      {incoming.length > 0 && showIncomingNotice && (
        <div className="space-y-3 rounded-xl border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
            <BellRing className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong>{incoming.length} request baru</strong> dari Customer Care menunggu
              dikerjakan Tim Operasional.
            </span>
          </div>
          <ul className="space-y-2">
            {incoming.map((r) => (
              <li
                key={r.ticket}
                className="rounded-lg bg-background/70 px-3 py-2 text-xs"
              >
                <strong>{r.ticket}</strong> — {r.customerName} ({r.product})
              </li>
            ))}
          </ul>
        </div>
      )}

      <MetricCards rows={requests} />

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 className="text-base font-semibold">Daftar Request Pengiriman Ulang</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              downloadCsv(
                `magpie-pengiriman-ulang-${new Date().toISOString().slice(0, 10)}.csv`,
                requestsToRekapCsv(rows),
              );
              toast.success(`${rows.length} case diunduh sebagai file Magpie.`);
            }}
          >
            <Download className="size-4" />
            Unduh Magpie
          </Button>
        </div>
        <RequestFilters value={filters} onChange={setFilters} />

        {role !== "gudang" && (
          <p className="rounded-md bg-brand-soft px-3 py-2 text-xs text-brand">
            Anda sedang masuk sebagai Customer Service — aksi proses hanya tersedia untuk Tim
            Gudang. Ganti peran di kanan atas.
          </p>
        )}

        <div className="overflow-x-auto overscroll-x-contain rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>No. Tiket</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Produk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Penerimaan</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    Tidak ada request yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.ticket} className={showIncomingNotice && !r.acceptedAt ? "bg-status-wait-soft/40" : undefined}>
                  <TableCell className="font-medium whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      {r.ticket}
                      {showIncomingNotice && !r.acceptedAt && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-status-issue px-2 py-0.5 text-[10px] font-semibold text-white">
                          <BellRing className="size-3" /> Baru
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.product}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {r.acceptedAt ? (
                      <span className="inline-flex items-center gap-1 text-xs text-status-done">
                        <Check className="size-3.5" /> Diterima
                      </span>
                    ) : (
                      <span className="text-xs text-status-wait">Belum diterima</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      {!r.acceptedAt && role === "gudang" ? (
                        <>
                          <Button
                            size="sm"
                            className="relative"
                            onClick={() => {
                              acceptRequest(r.ticket, actorName);
                              toast.success(`${r.ticket} diterima oleh ${actorName}`);
                              navigate({ to: "/request/$ticket", params: { ticket: r.ticket } });
                            }}
                          >
                            <Wrench className="size-4" />
                            Kerjakan
                            <span className="absolute -top-1 -right-1 flex size-2.5">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
                              <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
                            </span>
                          </Button>
                          <Button size="sm" variant="outline" disabled title="Kerjakan dulu untuk membuka detail">
                            Detail
                          </Button>
                        </>
                      ) : (
                        <>
                          <StatusActions request={r} compact />
                          <Button asChild size="sm" variant="ghost">
                            <Link to="/request/$ticket" params={{ ticket: r.ticket }} hash="chat">
                              <MessageSquare className="size-4" />
                            </Link>
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <Link to="/request/$ticket" params={{ ticket: r.ticket }}>
                              Detail
                            </Link>
                          </Button>
                        </>
                      )}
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
