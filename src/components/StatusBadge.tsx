import { cn } from "@/lib/utils";
import { statusClass, type Status } from "@/lib/types";

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const label = status === "Menunggu Diproses" ? "Waiting" : status === "Selesai" ? "Done" : status;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        statusClass(status),
        className,
      )}
    >
      {label}
    </span>
  );
}
