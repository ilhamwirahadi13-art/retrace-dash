import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useStore } from "@/lib/store";
import { useServerFn } from "@tanstack/react-start";
import { deleteRecord } from "@/lib/records.functions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Tombol hapus case — hanya tampil untuk akun berposisi Koordinator.
 * Setelah dihapus, pengguna diarahkan kembali ke halaman sebelumnya.
 */
export function DeleteCaseButton({ caseLabel, collection, onDelete }: { caseLabel: string; collection: "requests" | "taskforce" | "heron" | "follow-up-dispatched"; onDelete: () => void }) {
  const { currentAccount } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = useServerFn(deleteRecord);

  if (currentAccount?.position !== "Koordinator") return null;

  return (
    <AlertDialog open={open} onOpenChange={value => { if (!busy) { setOpen(value); setPassword(""); setError(""); } }}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 className="size-4" /> Hapus
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus case {caseLabel}?</AlertDialogTitle>
          <AlertDialogDescription>
            Case beserta riwayat dan live chat-nya akan dihapus permanen dan tidak bisa
            dikembalikan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2">
          <Label htmlFor="delete-password">Konfirmasi kata sandi akun {currentAccount.name}</Label>
          <Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || !password}
            onClick={async e => {
              e.preventDefault();
              setBusy(true); setError("");
              try {
                await remove({ data: { collection, id: caseLabel, email: currentAccount.email, password } });
                setPassword(""); onDelete(); setOpen(false);
                toast.success(`Case ${caseLabel} berhasil dihapus.`);
                router.history.back();
              } catch (err) { setError(err instanceof Error ? err.message : "Penghapusan gagal. Coba kembali."); }
              finally { setBusy(false); }
            }}
          >
            {busy ? "Menghapus…" : "Hapus Permanen"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
