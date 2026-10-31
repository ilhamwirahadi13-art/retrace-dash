import { CustomerFollowUpCheckbox } from "@/components/CustomerFollowUpCheckbox";
import { useCustomerFollowUp } from "@/lib/use-customer-follow-up";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BellRing, Check, Download, MessageSquare, Wrench } from "lucide-react";
import { toast } from "sonner";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { PriorityBadge } from "@/components/PriorityBadge";
import { isCaseDone, sortByPriority } from "@/lib/types";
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
import { downloadMagpieXlsx } from "@/lib/magpie-xlsx";
import { useStore } from "@/lib/store";
import { SlaBadge } from "@/lib/sla";
import { DateRangeFilter, emptyDateRange, inDateRange, type DateRange } from "@/components/DateRangeFilter";
import type { ReshipRequest } from "@/lib/types";

/** Waktu selesai = entri riwayat terakhir berstatus Selesai. */
function reshipDoneAt(r: ReshipRequest): string | undefined {
  const done = [...r.history].reverse().find((h) => h.status === "Selesai");
  return done?.at;
}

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Antarmuka Tim Operasional untuk memproses request pengiriman ulang barang.",
      },
    ],
  }),
  component: WarehouseDashboard,
});

function WarehouseDashboard() {
  const followUp = useCustomerFollowUp();
  const { requests, role, acceptRequest, actorName, currentAccount } = useStore();
  const navigate = useNavigate();
  const showIncomingNotice = currentAccount?.position === "Admin Fulfillment";
  const incoming = requests.filter((r) => !isCaseDone(r) && !r.acceptedAt);
  const [filters, setFilters] = useState(emptyFilters);
  const [dateRange, setDateRange] = useState<DateRange>(emptyDateRange);
  const rows = sortByPriority(applyFilters(requests.filter((r) => !isCaseDone(r)), filters)).filter((r) =>
    inDateRange(r.createdAt, dateRange),
  );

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

      <MetricCards rows={requests} onSelectStatus={(status) => status === "Selesai" ? navigate({ to: "/riwayat", search: { modul: "pengiriman-ulang" } }) : setFilters((f) => ({ ...f, status }))} />

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 className="text-base font-semibold">Daftar Request Pengiriman Ulang</h2>
          <Button asChild variant="outline" size="sm"><Link to="/riwayat" search={{ modul: "pengiriman-ulang" }}>Riwayat Saya</Link></Button>
        </div>
        <RequestFilters value={filters} onChange={setFilters} />
        <DateRangeFilter value={dateRange} onChange={setDateRange} />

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
                <TableHead>Follow Up Customer</TableHead>
                <TableHead>No. Tiket</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Produk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="text-right">Response admin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                    Tidak ada request yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              )}
              {followUp.sort(rows, "pengiriman-ulang", r => r.ticket).map((r) => (
                <TableRow key={r.ticket} className={followUp.confirmed("pengiriman-ulang", r.ticket) ? "customer-followed-up" : showIncomingNotice && !r.acceptedAt ? "bg-status-wait-soft/40" : undefined}>
                  <TableCell><CustomerFollowUpCheckbox module="pengiriman-ulang" id={r.ticket} orderNo={r.orderNo} /></TableCell>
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
                  <TableCell><PriorityBadge priority={r.priority} /></TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.product}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.status} />
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <SlaBadge createdAt={r.createdAt} doneAt={reshipDoneAt(r)} priority={r.priority} status={r.status} />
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
                      {role !== "cs" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            downloadMagpieXlsx([r], `magpie-${r.ticket}.xlsx`);
                            toast.success(`Case ${r.ticket} diunduh sebagai template Magpie (.xlsx).`);
                          }}
                        >
                          <Download className="size-4" />
                          Unduh Magpie
                        </Button>
                      )}
                      {!r.acceptedAt && role === "gudang" && (
                        <AcceptAdminDialog ticket={r.ticket} onAccept={(admin) => { acceptRequest(r.ticket, admin); navigate({ to: "/request/$ticket", params: { ticket: r.ticket } }); }} />
                      )}
                      {!r.acceptedAt && role === "gudang" ? (
                        <>
                          <Button asChild size="sm" variant="outline">
                            <Link to="/request/$ticket" params={{ ticket: r.ticket }}>Detail</Link>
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
