import { AlertTriangle } from "lucide-react";
import { useStore } from "@/lib/store";
import { formatDateTime } from "@/lib/format";

export function DeletedCaseNotice({ ticket }: { ticket: string }) {
  const { requestDeletionAudit } = useStore();
  const audit = requestDeletionAudit[ticket];
  return <p role="status" className="flex items-start gap-1.5 text-xs font-medium text-status-issue">
    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
    <span>Case sudah dihapus, tolong kembalikan ke Admin.<span className="mt-1 block text-muted-foreground">Dihapus oleh: {audit?.deletedByName || "Belum tercatat (penghapusan lama)"}{audit?.deletedAt && <> · {formatDateTime(audit.deletedAt)}</>}</span></span>
  </p>;
}