import { useState } from "react";
import { Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Tombol Kerjakan: nama admin diisi manual sebelum case diterima. */
export function AcceptAdminDialog({
  ticket,
  onAccept,
  dispatched = false,
}: {
  ticket: string;
  onAccept: (adminName: string) => void | Promise<boolean>;
  dispatched?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const worker = dispatched ? "petugas Dispatched" : "admin";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const n = name.trim();
    if (n.length < 2) {
      toast.error(`Nama ${worker} wajib diisi`);
      return;
    }
    setSaving(true);
    try {
      if (await onAccept(n) === false) return;
      setOpen(false);
      toast.success(`${ticket} diterima oleh ${n}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button size="sm" className="relative" onClick={() => setOpen(true)}>
        <Wrench className="size-4" />
        Assigned
        <span className="absolute -top-1 -right-1 flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
          <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
        </span>
      </Button>
      <Dialog open={open} onOpenChange={(next) => { if (!saving) setOpen(next); }}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Kerjakan {ticket}</DialogTitle>
              <DialogDescription>Isi nama {worker} yang mengerjakan case ini.</DialogDescription>
            </DialogHeader>
            <div>
              <Label htmlFor="adminName">{dispatched ? "Nama Petugas Dispatched" : "Nama Admin"} *</Label>
              <Input id="adminName" className="mt-1.5" autoFocus value={name} maxLength={dispatched ? 100 : undefined} disabled={saving} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving}>{saving ? "Menyimpan…" : "Kerjakan"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
