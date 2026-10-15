import { AlarmClock, CheckCircle2, Hourglass } from "lucide-react";
import { useEffect, useState } from "react";
import { slaHoursFor } from "@/lib/types";

export function slaTargetMs(status?: string): number {
  return slaHoursFor(status) * 3_600_000;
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
  remainingMs: number;
  overdue: boolean;
  done: boolean;
};

export function slaInfo(createdAt: string, doneAt?: string | null, status?: string, now = Date.now()): SlaInfo {
  const start = new Date(createdAt).getTime();
  const end = doneAt ? new Date(doneAt).getTime() : now;
  const elapsedMs = Math.max(0, end - start);
  const targetMs = slaTargetMs(status);
  return { elapsedMs, targetMs, remainingMs: targetMs - elapsedMs, overdue: elapsedMs > targetMs, done: !!doneAt };
}

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Badge SLA hitung mundur untuk satu case. */
export function SlaBadge({
  createdAt,
  doneAt,
  status,
  className,
}: {
  createdAt: string;
  doneAt?: string | null | undefined;
  priority?: string | undefined;
  status?: string | undefined;
  className?: string | undefined;
}) {
  const now = useNow();
  const info = slaInfo(createdAt, doneAt, status, now);
  const base =
    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap";
  const extra = className ? ` ${className}` : "";
  const target = `Target SLA ${formatDuration(info.targetMs)}`;

  if (info.done) {
    return (
      <span className={`${base} bg-status-process-soft text-status-process${extra}`} title={`${target} — waktu dari request sampai selesai`}>
        <CheckCircle2 className="size-3" />
        Selesai {formatDuration(info.elapsedMs)}
      </span>
    );
  }
  if (info.overdue) {
    return (
      <span className={`${base} bg-status-issue text-white${extra}`} title={target}>
        <AlarmClock className="size-3" />
        Lewat {formatDuration(-info.remainingMs)}
      </span>
    );
  }
  const near = info.remainingMs <= 3_600_000;
  return (
    <span
      className={`${base} ${near ? "bg-status-issue text-white animate-pulse" : "bg-status-issue-soft text-status-issue"}${extra}`}
      title={near ? `${target} — kurang dari 1 jam, diprioritaskan` : target}
    >
      <Hourglass className="size-3" />
      Sisa {formatDuration(info.remainingMs)}
    </span>
  );
}
