import { cn } from "@/lib/utils";
import { statusClass, statusLabel, type Status } from "@/lib/types";
import {
  heronStatusClass,
  heronStatusLabel,
  type HeronDisplayStatus,
} from "@/lib/heron";
import { tfProgressClass, tfProgressLabel, tfStatusClass, tfStatusLabel } from "@/lib/taskforce";

export type ProcessBadgeKind =
  | "reship"
  | "tf-progress"
  | "tf-status"
  | "heron"
  | "jne";

export function ProcessBadge({
  kind,
  status,
  className,
}: {
  kind: ProcessBadgeKind;
  status?: string | null | undefined;
  className?: string;
}) {
  let label = status ?? "-";
  let cls = "bg-muted text-muted-foreground";

  switch (kind) {
    case "reship": {
      const s = status as Status | undefined;
      label = statusLabel(status ?? "");
      cls = s ? statusClass(s) : cls;
      break;
    }
    case "tf-progress": {
      label = tfProgressLabel(status ?? undefined);
      cls = tfProgressClass(status ?? undefined);
      break;
    }
    case "tf-status": {
      label = tfStatusLabel(status ?? undefined);
      cls = tfStatusClass(status ?? undefined);
      break;
    }
    case "heron": {
      const s = (status as HeronDisplayStatus) ?? "waiting";
      label = heronStatusLabel(s);
      cls = heronStatusClass(s);
      break;
    }
    case "jne": {
      const done = status === "done";
      label = done ? "Done" : "Waiting";
      cls = done
        ? "bg-status-done-soft text-status-done"
        : "bg-status-wait-soft text-status-wait";
      break;
    }
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        cls,
        className,
      )}
    >
      {label}
    </span>
  );
}
