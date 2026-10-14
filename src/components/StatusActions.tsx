import { useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { isCoordinator } from "@/lib/access";
import { statusDesc, statusLabel, type ReshipRequest, type Status } from "@/lib/types";

export function StatusActions({
  request,
  compact = false,
}: {
  request: ReshipRequest;
  compact?: boolean;
}) {
  const { role, updateStatus, currentAccount } = useStore();
  const [openNext, setOpenNext] = useState(false);
  const [openIssue, setOpenIssue] = useState(false);
  const [tracking, setTracking] = useState(request.trackingNo ?? "");
  const [issue, setIssue] = useState("");

  // Koordinator hanya monitoring & hapus case — tidak bisa memproses status.
  if (role !== "gudang" || isCoordinator(currentAccount?.position)) return null;

  // Admin: Proses > Picked > Packed > Dispatched. Delivered & Done otomatis
  // dari tab Update JNE dan update resi JNE.
  type Step = { status: Status; stage?: "Proses" | "Picked" | "Packed"; label: string };
  const step: Step | null = (() => {
    if (request.status === "Menunggu Diproses" || request.status === "Kendala")
      return { status: "Sedang Diproses", stage: "Proses", label: "Sorted" };
    if (request.status === "Sedang Diproses") {
      const st = request.stage ?? "Proses";
      if (st === "Proses") return { status: "Sedang Diproses", stage: "Picked", label: "Picked" };
      if (st === "Picked") return { status: "Sedang Diproses", stage: "Packed", label: "Packed" };
      return { status: "Dispatched", label: "Dispatched" };
    }
    return null;
  })();
  const target = step?.status ?? null;
  const nextButtonClass: Record<string, string> = {
    "Sedang Diproses": "bg-status-process text-primary-foreground hover:bg-status-process/90",
    Dispatched: "bg-status-dispatched text-primary-foreground hover:bg-status-dispatched/90",
    Dikirim: "bg-status-sent text-primary-foreground hover:bg-status-sent/90",
    Selesai: "bg-status-done text-primary-foreground hover:bg-status-done/90",
  };
  const needsTracking = target === "Dispatched";

  const confirmNext = () => {
    if (!target) return;
    if (needsTracking && tracking.trim().length < 5) {
      toast.error("Nomor resi pengiriman ulang wajib diisi");
      return;
    }
    updateStatus(
      request.ticket,
      target,
      needsTracking
        ? { trackingNo: tracking.trim(), note: `Nomor resi: ${tracking.trim()}` }
        : { note: `Tahap ${step?.label}`, ...(step?.stage ? { stage: step.stage } : {}) },
    );
    setOpenNext(false);
    toast.success(`Status ${request.ticket}: ${step?.label}`);
  };

  const confirmIssue = () => {
    if (issue.trim().length < 5) {
      toast.error("Jelaskan alasan kendala terlebih dahulu");
      return;
    }
    updateStatus(request.ticket, "Kendala", { note: issue.trim() });
    setIssue("");
    setOpenIssue(false);
    toast.success("Kendala dicatat pada tiket");
  };

  return (
    <>
      {target && (
        <Button
          size="sm"
          className={nextButtonClass[target] ?? nextButtonClass["Sedang Diproses"]}
          onClick={() => {
            if (needsTracking && !tracking.trim()) {
              setTracking(request.trackingNo ?? request.awb ?? "");
            }
            setOpenNext(true);
          }}
        >
          {step?.label}
          <ArrowRight className="size-4" />
        </Button>
      )}
      {request.status !== "Kendala" && request.status !== "Selesai" && (
        <Button
          size="sm"
          variant="outline"
          className="border-status-issue/40 text-status-issue hover:bg-status-issue-soft hover:text-status-issue"
          onClick={() => setOpenIssue(true)}
        >
          <AlertTriangle className="size-4" />
          {compact ? "" : "Kendala"}
        </Button>
      )}

      <Dialog open={openNext} onOpenChange={setOpenNext}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah ke {step?.label}</DialogTitle>
            <DialogDescription>
              Tiket {request.ticket} — {request.customerName}
              {target && (
                <span className="mt-1 block font-medium text-foreground">
                  {statusLabel(target) === "Sorted" ? "Sorted " : `${statusLabel(target)}: ${statusDesc(target)}`}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {needsTracking && (
            <div>
              <Label htmlFor="tracking">Nomor Resi Pengiriman Ulang *</Label>
              <Input
                id="tracking"
                className="mt-1.5"
                placeholder="Masukkan nomor resi"
                value={tracking}
                onChange={(e) => setTracking(e.target.value)}
              />
              {request.awb && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Otomatis terisi dari AWB ({request.awb}) — kode alasan + PO Number. Ubah jika
                  resi berbeda.
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenNext(false)}>
              Batal
            </Button>
            <Button onClick={confirmNext}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openIssue} onOpenChange={setOpenIssue}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Catat kendala</DialogTitle>
            <DialogDescription>
              Tiket {request.ticket} akan berstatus Kendala sampai diproses kembali.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={4}
            placeholder="Alasan kendala, misalnya stok pengganti kosong..."
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenIssue(false)}>
              Batal
            </Button>
            <Button onClick={confirmIssue}>Simpan Kendala</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
