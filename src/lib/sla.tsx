import { AlarmClock, CheckCircle2 } from "lucide-react";

/** Target SLA per prioritas (dalam jam). */
export const SLA_TARGET_HOURS: Record<string, number> = {
  Urgent: 4,
  Medium: 24,
  Low: 48,
};

export function slaTargetMs(priority?: string): number {
  return (SLA_TARGET_HOURS[priority ?? ""] ?? SLA_TARGET_HOURS["Medium"]!) * 3_600_000;
}

/** Format durasi ms menjadi "2h 15m" / "3j 40m" gaya Indonesia singkat. */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${mins}m`;
  return `${mins}m`;
}

export type SlaInfo = {
  elapsedMs: number;
  targetMs: number;
  overdue: boolean;
  done: boolean;
};

export function slaInfo(createdAt: string, doneAt?: string | null, priority?: string): SlaInfo {
  const start = new Date(createdAt).getTime();
  const end = doneAt ? new Date(doneAt).getTime() : Date.now();
  const elapsedMs = Math.max(0, end - start);
  const targetMs = slaTargetMs(priority);
  return { elapsedMs, targetMs, overdue: elapsedMs > targetMs, done: !!doneAt };
}

/** Badge durasi pengerjaan (SLA) untuk satu case. */
export function SlaBadge({
  createdAt,
  doneAt,
  priority,
  className,
}: {
  createdAt: string;
  doneAt?: string | null | undefined;
  priority?: string | undefined;
  className?: string | undefined;
}) {
  const info = slaInfo(createdAt, doneAt, priority);
  const targetLabel = formatDuration(info.targetMs);
  const base =
    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap";

  if (info.done) {
    return (
      <span
        className={`${base} ${info.overdue ? "bg-status-issue-soft text-status-issue" : "bg-status-done-soft text-status-done"}${className ? ` ${className}` : ""}`}
        title={`Target SLA ${targetLabel}`}
      >
        <CheckCircle2 className="size-3" />
        Selesai {formatDuration(info.elapsedMs)}
        {info.overdue ? " (lewat SLA)" : ""}
      </span>
    );
  }

  return (
    <span
      className={`${base} ${info.overdue ? "bg-status-issue-soft text-status-issue" : "bg-status-process-soft text-status-process"}${className ? ` ${className}` : ""}`}
      title={`Target SLA ${targetLabel}`}
    >
      <AlarmClock className="size-3" />
      {info.overdue
        ? `Lewat SLA +${formatDuration(info.elapsedMs - info.targetMs)}`
        : `${formatDuration(info.elapsedMs)} / ${targetLabel}`}
    </span>
  );
}
