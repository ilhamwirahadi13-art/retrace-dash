import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CaseLocked({
  caseLabel,
  handledBy,
  backTo,
  reason,
}: {
  caseLabel: string;
  handledBy?: string | undefined;
  backTo: string;
  reason?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <div className="rounded-xl border border-status-issue/30 bg-status-issue-soft px-6 py-5 text-sm text-status-issue">
        <p className="flex items-center justify-center gap-2 font-semibold">
          <Lock className="size-4" /> Case {caseLabel} tidak bisa dibuka.
        </p>
        <p className="mt-1">
          {reason ??
            (handledBy
              ? `Case ini sedang dikerjakan ${handledBy} sampai selesai.`
              : "Anda tidak punya akses ke case ini.")}
        </p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link to={backTo}>Kembali</Link>
      </Button>
    </div>
  );
}
