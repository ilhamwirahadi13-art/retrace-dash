import { useState, type ReactNode } from "react";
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
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * Dialog penerimaan case oleh Tim Operasional.
 * Nama admin wajib diisi dan akan tercatat di riwayat serta live chat.
 */
export function AcceptAdminDialog({
  ticket,
  onAccept,
  trigger,
  defaultName = "",
}: {
  ticket: string;
  onAccept: (adminName: string) => void;
  trigger?: ReactNode;
  defaultName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);

  const submit = () => {
    const value = name.trim();
    if (!value) {
      toast.error("Nama admin wajib diisi");
      return;
    }
    onAccept(value);
    setOpen(false);
    toast.success(`${ticket} diterima oleh Admin ${value}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="relative">
            <Wrench className="size-4" />
            Kerjakan
            <span className="absolute -top-1 -right-1 flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
            </span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Terima Case {ticket}</DialogTitle>
          <DialogDescription>
            Cantumkan nama admin gudang yang menerima case ini. Nama akan muncul di live chat.
          </DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor={`admin-${ticket}`}>Nama Admin *</Label>
          <Input
            id={`admin-${ticket}`}
            className="mt-1.5"
            placeholder="Contoh: Rizky"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Batal
          </Button>
          <Button onClick={submit}>Terima Case</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
