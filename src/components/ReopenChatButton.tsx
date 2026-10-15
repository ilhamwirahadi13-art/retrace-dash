import { MessageCircleReply } from "lucide-react";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { canSendManualChat } from "@/lib/chat-access";

/**
 * Tombol "Buka Lagi" di halaman detail case untuk membuka kembali live chat
 * yang sudah ditutup. Hanya tampil jika chat memang sudah ditutup.
 */
export function ReopenChatButton({
  threadId,
  send,
  onReopen,
}: {
  threadId: string;
  send: (threadId: string, text: string) => void;
  /** Dipanggil saat chat dibuka lagi — misalnya mengembalikan status case ke diproses. */
  onReopen?: (threadId: string) => void;
}) {
  const { chatClosedAt, reopenChat, currentAccount } = useStore();
  if (!canSendManualChat(currentAccount?.position) || !chatClosedAt[threadId]) return null;

  function confirmReopen() {
    reopenChat(threadId);
    onReopen?.(threadId);
    send(threadId, "Percakapan dibuka kembali — mohon dibantu kembali oleh Admin.");
    toast.success(`Chat ${threadId} dibuka kembali`, {
      description: "Anda terhubung kembali dengan Admin.",
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline">
          <MessageCircleReply className="size-4" />
          Buka Lagi
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Buka kembali percakapan ini?</AlertDialogTitle>
          <AlertDialogDescription>
            Chat {threadId} sudah ditutup. Jika dibuka lagi, Anda otomatis terhubung kembali
            dengan Admin.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Tidak</AlertDialogCancel>
          <AlertDialogAction onClick={confirmReopen}>Ya, Buka Lagi</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
