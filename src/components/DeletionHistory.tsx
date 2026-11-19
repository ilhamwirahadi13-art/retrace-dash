import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listRecords } from "@/lib/records.functions";
import { formatDateTime } from "@/lib/format";
import type { DeletionAudit } from "@/lib/deletion-audit";
import { isFollowUpDispatched } from "@/lib/follow-up-dispatched";

export function DeletionHistory({ collection, query, dateFrom, dateTo, dispatchedFollowUp = false }: { collection: "requests" | "taskforce" | "heron"; query: string; dateFrom: string; dateTo: string; dispatchedFollowUp?: boolean }) {
  const list = useServerFn(listRecords);
  const [rows, setRows] = useState<(DeletionAudit & { id: string })[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let stopped = false;
    let pending = false;
    const pull = async () => {
      if (pending) return;
      pending = true;
      try {
        const result = await list({ data: { collection, includeDeleted: true } });
        if (!stopped) { setRows(result.filter(r => r.deleted).map(r => ({ ...JSON.parse(r.data) as DeletionAudit, id: r.id }))); setError(""); }
      } catch { if (!stopped) setError("Riwayat penghapusan belum dapat dimuat."); }
      finally { pending = false; }
    };
    setRows([]); void pull();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void pull(); }, 3000);
    return () => { stopped = true; clearInterval(timer); };
  }, [collection, list]);
  const filtered = rows.filter(row => {
    if (collection === "taskforce" && isFollowUpDispatched(row) !== dispatchedFollowUp) return false;
    const day = row.deletedAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(row.deletedAt)) : "";
    return (!query || [row.id, row.orderNo, row.deletedByName].some(v => v?.toLowerCase().includes(query))) && (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo);
  }).sort((a, b) => (b.deletedAt || "").localeCompare(a.deletedAt || ""));
  return <details className="border-b border-border pb-3">
    <summary className="cursor-pointer text-sm font-semibold">Riwayat Penghapusan ({filtered.length})</summary>
    {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-2 pr-4">No. Tiket</th><th className="py-2 pr-4">No. Order</th><th className="py-2 pr-4">Dihapus Oleh</th><th className="py-2">Waktu Penghapusan</th></tr></thead>
        <tbody>{filtered.map(row => <tr key={row.id} className="border-b border-border"><td className="py-2 pr-4">{row.id}</td><td className="py-2 pr-4">{row.orderNo || "—"}</td><td className="py-2 pr-4">{row.deletedByName || "Belum tercatat (penghapusan lama)"}</td><td className="py-2">{row.deletedAt ? formatDateTime(row.deletedAt) : "—"}</td></tr>)}</tbody>
      </table>
      {!filtered.length && <p className="py-3 text-sm text-muted-foreground">Tidak ada penghapusan pada filter ini.</p>}
    </div>}
  </details>;
}