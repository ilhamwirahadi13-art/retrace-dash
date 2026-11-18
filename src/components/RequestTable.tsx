import { CustomerFollowUpCheckbox } from "@/components/CustomerFollowUpCheckbox";
import { useCustomerFollowUp } from "@/lib/use-customer-follow-up";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { downloadMagpieXlsx } from "@/lib/magpie-xlsx";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { SlaBadge } from "@/lib/sla";
import { formatDate } from "@/lib/format";
import type { ReshipRequest } from "@/lib/types";

/** Waktu selesai = entri riwayat terakhir berstatus Selesai. */
function reshipDoneAt(r: ReshipRequest): string | undefined {
  const done = [...r.history].reverse().find((h) => h.status === "Selesai");
  return done?.at;
}

/** Catatan Pending terakhir (mis. "Stok Kosong") dari riwayat status. */
function pendingNote(r: ReshipRequest): string | undefined {
  if (r.status !== "Kendala") return undefined;
  const last = [...r.history].reverse().find((h) => h.status === "Kendala" && h.note);
  return last?.note;
}

export function RequestTable({
  rows: inputRows,
  actionLabel = "Lihat",
  showWorker = false,
  showSla = false,
  showMagpie = false,
  showAssign = false,
  showFollowUp = false,
}: {
  rows: ReshipRequest[];
  actionLabel?: string;
  showWorker?: boolean;
  showSla?: boolean;
  showMagpie?: boolean;
  showAssign?: boolean;
  /** Ceklis Follow Up Customer hanya di Riwayat Saya. */
  showFollowUp?: boolean;
}) {
  const followUp = useCustomerFollowUp();
  const rows = showFollowUp ? followUp.sort(inputRows, "pengiriman-ulang", r => r.ticket) : inputRows;
  const fuDone = (ticket: string) => showFollowUp && followUp.confirmed("pengiriman-ulang", ticket);
  const navigate = useNavigate();
  const { role, currentAccount, acceptRequest } = useStore();
  const canAssign = showAssign && role === "gudang" && currentAccount?.position !== "Koordinator";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggleSelect = (ticket: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(ticket);
      else next.delete(ticket);
      return next;
    });
  };
  const selectedRows = rows.filter((r) => selected.has(r.ticket));
  const acceptCase = (ticket: string) => (admin: string) => {
    acceptRequest(ticket, admin);
    navigate({ to: "/request/$ticket", params: { ticket } });
  };
  const downloadMagpie = (r: ReshipRequest) => {
    downloadMagpieXlsx([r], `magpie-${r.ticket}.xlsx`);
    toast.success(`Case ${r.ticket} diunduh sebagai template Magpie (.xlsx).`);
  };
  const downloadMagpieBatch = () => {
    if (selectedRows.length === 0) return;
    downloadMagpieXlsx(selectedRows, `magpie-${selectedRows.length}-case.xlsx`);
    toast.success(`${selectedRows.length} case diunduh dalam satu template Magpie (.xlsx).`);
    setSelected(new Set());
  };
  return (
    <div>
      {showMagpie && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2">
          <p className="text-xs text-muted-foreground">
            Centang beberapa case lalu unduh sekaligus — hasilnya satu file Magpie berisi semua case.
          </p>
          <Button size="sm" onClick={downloadMagpieBatch} disabled={selectedRows.length === 0}>
            <Download className="size-4" />
            Unduh Magpie Terpilih{selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
          </Button>
        </div>
      )}
      <div className="grid gap-3 md:hidden">
        {rows.length === 0 && (
          <p className="rounded-lg border border-border bg-background px-4 py-8 text-center text-sm text-muted-foreground">
            Tidak ada request yang cocok dengan filter.
          </p>
        )}
        {rows.map((r) => (
          <article key={r.ticket} className={`rounded-lg border border-border bg-background p-4 shadow-sm ${fuDone(r.ticket) ? "customer-followed-up" : ""}`}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="flex min-w-0 items-start gap-2">
                {showMagpie && (
                  <Checkbox
                    aria-label={`Pilih case ${r.ticket}`}
                    checked={selected.has(r.ticket)}
                    onCheckedChange={(c) => toggleSelect(r.ticket, c === true)}
                    className="mt-0.5"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{r.ticket}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(r.createdAt)}</p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={r.status} />
                {pendingNote(r) && (
                  <span className="text-[11px] font-medium text-amber-600">Pending — {pendingNote(r)}</span>
                )}
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div className="min-w-0">
                <dt className="text-muted-foreground">Customer</dt>
                <dd className="truncate font-medium">{r.customerName}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">No. Pesanan</dt>
                <dd className="truncate font-medium">{r.orderNo}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">Produk</dt>
                <dd className="truncate font-medium">{r.product}</dd>
              </div>
              {showWorker && (
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Assign to</dt>
                  <dd className="truncate font-medium">
                    {r.acceptedByDisplay || r.acceptedBy || r.dispatchedBy || "-"}
                  </dd>
                </div>
              )}
              {showSla && (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">SLA Pengerjaan</dt>
                  <dd className="mt-0.5">
                    <SlaBadge createdAt={r.createdAt} doneAt={reshipDoneAt(r)} priority={r.priority} status={r.status} />
                  </dd>
                </div>
              )}
            </dl>
            {showFollowUp && <div className="mt-3"><CustomerFollowUpCheckbox module="pengiriman-ulang" id={r.ticket} orderNo={r.orderNo} /></div>}
            <div className="mt-4 flex gap-2">
              {canAssign && !r.acceptedAt && r.status === "Menunggu Diproses" && (
                <AcceptAdminDialog ticket={r.ticket} onAccept={acceptCase(r.ticket)} />
              )}
              {showMagpie && (
                <Button size="sm" variant="outline" className="flex-1" onClick={() => downloadMagpie(r)}>
                  <Download className="size-4" />
                  Unduh Magpie
                </Button>
              )}
              <Button asChild size="sm" variant="outline" className={showMagpie ? "flex-1" : "w-full"}>
                <Link to="/request/$ticket" params={{ ticket: r.ticket }}>
                  <Eye className="size-4" />
                  {actionLabel}
                </Link>
              </Button>
            </div>
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-background md:block">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/60">
            {showMagpie && (
              <TableHead className="w-10">
                <Checkbox
                  aria-label="Pilih semua case"
                  checked={rows.length > 0 && rows.every((r) => selected.has(r.ticket))}
                  onCheckedChange={(c) =>
                    setSelected(c === true ? new Set(rows.map((r) => r.ticket)) : new Set())
                  }
                />
              </TableHead>
            )}
            <TableHead>No. Tiket</TableHead>
            <TableHead>Tanggal</TableHead>
            {showFollowUp && <TableHead>Follow Up Customer</TableHead>}
            <TableHead>Customer</TableHead>
            <TableHead>No. Pesanan</TableHead>
            <TableHead>Produk</TableHead>
            <TableHead>Status Case</TableHead>
            {showWorker && <TableHead>Assign to</TableHead>}
            {showSla && <TableHead>SLA Pengerjaan</TableHead>}
            <TableHead className="text-center">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={2 + 4 + (showFollowUp ? 1 : 0) + (showMagpie ? 1 : 0) + (showWorker ? 1 : 0) + (showSla ? 1 : 0) + 1} className="py-10 text-center text-muted-foreground">
                Tidak ada request yang cocok dengan filter.
              </TableCell>
            </TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.ticket} className={fuDone(r.ticket) ? "customer-followed-up" : undefined}>
              {showMagpie && (
                <TableCell>
                  <Checkbox
                    aria-label={`Pilih case ${r.ticket}`}
                    checked={selected.has(r.ticket)}
                    onCheckedChange={(c) => toggleSelect(r.ticket, c === true)}
                  />
                </TableCell>
              )}
              <TableCell className="font-medium whitespace-nowrap">{r.ticket}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
              {showFollowUp && <TableCell><CustomerFollowUpCheckbox module="pengiriman-ulang" id={r.ticket} orderNo={r.orderNo} /></TableCell>}
              <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
              <TableCell className="whitespace-nowrap">{r.orderNo}</TableCell>
              <TableCell className="whitespace-nowrap">{r.product}</TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <StatusBadge status={r.status} />
                  {pendingNote(r) && (
                    <span className="text-[11px] font-medium whitespace-nowrap text-amber-600">
                      Pending — {pendingNote(r)}
                    </span>
                  )}
                </div>
              </TableCell>
              {showWorker && (
                <TableCell className="whitespace-nowrap">
                  {r.acceptedByDisplay || r.acceptedBy || r.dispatchedBy || "-"}
                </TableCell>
              )}
              {showSla && (
                <TableCell className="whitespace-nowrap">
                  <SlaBadge createdAt={r.createdAt} doneAt={reshipDoneAt(r)} priority={r.priority} status={r.status} />
                </TableCell>
              )}
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  {canAssign && !r.acceptedAt && r.status === "Menunggu Diproses" && (
                    <AcceptAdminDialog ticket={r.ticket} onAccept={acceptCase(r.ticket)} />
                  )}
                  {showMagpie && (
                    <Button size="sm" variant="outline" onClick={() => downloadMagpie(r)}>
                      <Download className="size-4" />
                      Unduh Magpie
                    </Button>
                  )}
                  <Button asChild size="sm" variant="outline">
                    <Link to="/request/$ticket" params={{ ticket: r.ticket }}>
                      <Eye className="size-4" />
                      {actionLabel}
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
