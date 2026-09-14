import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  PackageCheck,
  Truck,
} from "lucide-react";
import type { ReshipRequest } from "@/lib/types";

export function MetricCards({ rows }: { rows: ReshipRequest[] }) {
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const items = [
    {
      label: "Total Request",
      value: rows.length,
      icon: PackageCheck,
      tone: "text-brand bg-brand-soft",
    },
    {
      label: "Menunggu Diproses",
      value: count("Menunggu Diproses"),
      icon: Clock,
      tone: "text-status-wait bg-status-wait-soft",
    },
    {
      label: "Diproses",
      value: count("Sedang Diproses"),
      icon: Loader2,
      tone: "text-status-process bg-status-process-soft",
    },
    {
      label: "Dikirim",
      value: count("Dikirim"),
      icon: Truck,
      tone: "text-status-sent bg-status-sent-soft",
    },
    {
      label: "Kendala",
      value: count("Kendala"),
      icon: AlertCircle,
      tone: "text-status-issue bg-status-issue-soft",
    },
    {
      label: "Selesai",
      value: count("Selesai"),
      icon: CheckCircle2,
      tone: "text-status-done bg-status-done-soft",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center gap-2">
            <span className={`flex size-7 items-center justify-center rounded-md ${it.tone}`}>
              <it.icon className="size-4" />
            </span>
            <p className="text-xs font-medium text-muted-foreground">{it.label}</p>
          </div>
          <p className="mt-3 text-3xl font-bold">{it.value}</p>
        </div>
      ))}
    </div>
  );
}
