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

/**
 * Tombol hapus case — hanya tampil untuk akun berposisi Koordinator.
 * Setelah dihapus, pengguna diarahkan kembali ke halaman sebelumnya.
 */
export function DeleteCaseButton({ caseLabel, onDelete }: { caseLabel: string; onDelete: () => void }) {
  const { currentAccount } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  if (currentAccount?.position !== "Koordinator") return null;

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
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
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onDelete();
              toast.success(`Case ${caseLabel} berhasil dihapus.`);
              router.history.back();
            }}
          >
            Hapus Permanen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
