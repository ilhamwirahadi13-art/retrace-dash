import { useStore } from "@/lib/store";
import { useDispatchFlow } from "@/lib/dispatch";
import { deletedPendingWork } from "@/lib/deleted-work";
import { DeletedCaseNotice } from "./DeletedCaseNotice";

export function DeletedWorkList() {
  const { deletedRequestIds } = useStore();
  const { entries } = useDispatchFlow();
  const rows = deletedPendingWork(entries, deletedRequestIds);
  if (!rows.length) return null;
  return <section className="space-y-3 border-t border-border pt-4">
    <h2 className="text-base font-semibold">Case dihapus — kembalikan ke Admin ({rows.length})</h2>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="hidden py-2 pr-4 font-medium sm:table-cell">No. Tiket</th>
          <th className="py-2 pr-4 font-medium">No. Resi</th>
          <th className="py-2 pr-4 font-medium">PIC Dispatched</th>
          <th className="hidden py-2 font-medium sm:table-cell">Keterangan</th>
        </tr></thead>
        <tbody>{rows.map(entry => <tr key={entry.ticket} className="border-b border-border/60">
          <td className="hidden py-3 pr-4 font-medium sm:table-cell">{entry.ticket}</td>
          <td className="py-3 pr-4"><span className="break-all">{entry.trackingNo}</span><div className="mt-1 sm:hidden"><DeletedCaseNotice ticket={entry.ticket} /></div></td>
          <td className="py-3 pr-4">{entry.pic}</td>
          <td className="hidden py-3 sm:table-cell"><DeletedCaseNotice ticket={entry.ticket} /></td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}