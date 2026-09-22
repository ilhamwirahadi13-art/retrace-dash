import { Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

/**
 * Tombol penerimaan case oleh Tim Operasional.
 * Nama admin otomatis diambil dari akun yang sedang login — tanpa isian manual.
 */
export function AcceptAdminDialog({
  ticket,
  onAccept,
}: {
  ticket: string;
  onAccept: (adminName: string) => void;
  trigger?: never;
  defaultName?: never;
}) {
  const { actorName } = useStore();

  return (
    <Button
      size="sm"
      className="relative"
      onClick={() => {
        onAccept(actorName);
        toast.success(`${ticket} diterima oleh ${actorName}`);
      }}
    >
      <Wrench className="size-4" />
      Kerjakan
      <span className="absolute -top-1 -right-1 flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
        <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
      </span>
    </Button>
  );
}
