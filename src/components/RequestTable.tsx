import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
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
import { formatDate } from "@/lib/format";
import type { ReshipRequest } from "@/lib/types";

export function RequestTable({
  rows,
  actionLabel = "Lihat",
}: {
  rows: ReshipRequest[];
  actionLabel?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/60">
            <TableHead>No. Tiket</TableHead>
            <TableHead>Tanggal</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>No. Pesanan</TableHead>
            <TableHead>Produk</TableHead>
            <TableHead>Status</TableHead>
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
            <TableRow key={r.ticket}>
              <TableCell className="font-medium whitespace-nowrap">{r.ticket}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(r.createdAt)}</TableCell>
              <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
              <TableCell className="whitespace-nowrap">{r.orderNo}</TableCell>
              <TableCell className="whitespace-nowrap">{r.product}</TableCell>
              <TableCell>
                <StatusBadge status={r.status} />
              </TableCell>
              <TableCell className="text-right">
                <Button asChild size="sm" variant="outline">
                  <Link to="/request/$ticket" params={{ ticket: r.ticket }}>
                    <Eye className="size-4" />
                    {actionLabel}
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
