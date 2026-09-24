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
}: {
  ticket: string;
  onAccept: (adminName: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) {
      toast.error("Nama admin wajib diisi");
      return;
    }
    setOpen(false);
    onAccept(n);
    toast.success(`${ticket} diterima oleh ${n}`);
  };

  return (
    <>
      <Button size="sm" className="relative" onClick={() => setOpen(true)}>
        <Wrench className="size-4" />
        Kerjakan
        <span className="absolute -top-1 -right-1 flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
          <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
        </span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Kerjakan {ticket}</DialogTitle>
              <DialogDescription>Isi nama admin yang mengerjakan case ini.</DialogDescription>
            </DialogHeader>
            <div>
              <Label htmlFor="adminName">Nama Admin *</Label>
              <Input id="adminName" className="mt-1.5" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit">Kerjakan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
