import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATUSES, statusLabel } from "@/lib/types";

export type Filters = {
  q: string;
  status: string;
  from: string;
  to: string;
};

export const emptyFilters: Filters = { q: "", status: "all", from: "", to: "" };

export function RequestFilters({
  value,
  onChange,
}: {
  value: Filters;
  onChange: (next: Filters) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_180px_auto]">
      <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Cari nomor tiket, pesanan, resi, customer..."
          value={value.q}
          onChange={(e) => onChange({ ...value, q: e.target.value })}
        />
      </div>
      <Select value={value.status} onValueChange={(status) => onChange({ ...value, status })}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Semua Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Status</SelectItem>
          {STATUSES.filter((s) => s !== "Selesai").map((s) => (
            <SelectItem key={s} value={s}>
              {statusLabel(s)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:col-span-1">
        <Input
          type="date"
          className="w-full min-w-0"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
        <span className="text-muted-foreground">—</span>
        <Input
          type="date"
          className="w-full min-w-0"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </div>
    </div>
  );
}

export function applyFilters<
  T extends {
    ticket: string;
    orderNo: string;
    customerName: string;
    status: string;
    createdAt: string;
    trackingNo?: string | undefined;
  },
>(rows: T[], f: Filters): T[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => {
    if (f.status !== "all" && r.status !== f.status) return false;
    const day = new Date(r.createdAt).toISOString().slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (!q) return true;
    return [r.ticket, r.orderNo, r.customerName, r.trackingNo ?? ""].some((v) =>
      v.toLowerCase().includes(q),
    );
  });
}
