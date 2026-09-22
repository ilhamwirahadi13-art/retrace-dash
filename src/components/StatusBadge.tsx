import { cn } from "@/lib/utils";
import { statusClass, statusDesc, statusLabel, type Status } from "@/lib/types";

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const label = statusLabel(status);

  return (
    <span
      title={statusDesc(status)}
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
