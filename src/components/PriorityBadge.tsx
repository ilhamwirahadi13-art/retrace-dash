import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

export function PriorityBadge({ priority, className }: { priority?: string | undefined; className?: string }) {
  const p = priority || "Medium";
  const cls =
    p === "Urgent"
      ? "bg-status-issue text-white"
      : p === "Low"
        ? "bg-muted text-muted-foreground"
        : "bg-status-wait-soft text-status-wait";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap", cls, className)}>
      {p === "Urgent" && <Flame className="size-3" />}
      {p}
    </span>
  );
}
