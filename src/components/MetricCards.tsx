import { AlertCircle, CheckCircle2, Clock, Loader2, PackageCheck, Send, Truck } from "lucide-react";
import type { ReshipRequest } from "@/lib/types";

export function MetricCards({
  rows,
  activeStatus = "all",
  onSelectStatus,
}: {
  rows: ReshipRequest[];
  activeStatus?: string;
  onSelectStatus?: (status: string) => void;
}) {
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const items = [
    {
      label: "Total Request",
      status: "all",
      value: rows.length,
      icon: PackageCheck,
      tone: "text-brand bg-brand-soft",
    },
    {
      label: "Waiting",
      status: "Menunggu Diproses",
      value: count("Menunggu Diproses"),
      icon: Clock,
      tone: "text-status-wait bg-status-wait-soft",
    },
    {
      label: "On Progress",
      status: "Sedang Diproses",
      value: count("Sedang Diproses"),
      icon: Loader2,
      tone: "text-status-process bg-status-process-soft",
    },
    {
      label: "Dispatched",
      status: "Dispatched",
      value: count("Dispatched"),
      icon: Send,
      tone: "text-status-dispatched bg-status-dispatched-soft",
    },
    {
      label: "Delivered",
      status: "Dikirim",
      value: count("Dikirim"),
      icon: Truck,
      tone: "text-status-sent bg-status-sent-soft",
    },
    {
      label: "Pending",
      status: "Kendala",
      value: count("Kendala"),
      icon: AlertCircle,
      tone: "text-status-issue bg-status-issue-soft",
    },
    {
      label: "Done",
      status: "Selesai",
      value: count("Selesai"),
      icon: CheckCircle2,
      tone: "text-status-done bg-status-done-soft",
    },
  ];

  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-3 md:overflow-visible md:pb-0 xl:grid-cols-7">
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          onClick={() => onSelectStatus?.(it.status)}
          className={`min-w-36 snap-start rounded-lg border bg-background p-3 text-left transition-colors md:min-w-0 md:p-4 ${
            activeStatus === it.status
              ? "border-brand ring-2 ring-brand/30"
              : "border-border hover:border-brand/50"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className={`flex size-7 items-center justify-center rounded-md ${it.tone}`}>
              <it.icon className="size-4" />
            </span>
            <p className="text-xs font-medium text-muted-foreground">{it.label}</p>
          </div>
          <p className="mt-3 text-3xl font-bold">{it.value}</p>
        </button>
      ))}
    </div>
  );
}
