import { AlertTriangle } from "lucide-react";

export function DeletedCaseNotice() {
  return <p role="status" className="flex items-start gap-1.5 text-xs font-medium text-status-issue">
    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
    <span>Case sudah dihapus, tolong kembalikan ke Admin.</span>
  </p>;
}