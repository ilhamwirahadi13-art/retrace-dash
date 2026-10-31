import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { useCustomerFollowUp, type FollowUpModule } from "@/lib/use-customer-follow-up";

export function CustomerFollowUpCheckbox({ module, id, orderNo }: { module: FollowUpModule; id: string; orderNo: string }) {
  const [open, setOpen] = useState(false);
  const followUp = useCustomerFollowUp();
  const checked = followUp.confirmed(module, id);
  const record = followUp.record(module, id);
  return <>
    <label className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium" title={checked ? `Follow Up oleh ${record?.customerFollowedUpBy ?? "-"}` : undefined}>
      <Checkbox aria-label={`Follow Up Customer ${id}`} checked={checked} disabled={checked || !followUp.canConfirm || !record} onCheckedChange={(value) => { if (value === true) setOpen(true); }} />
      {checked ? "Sudah Follow Up" : "Follow Up Customer"}
    </label>
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Konfirmasi Follow Up Customer</AlertDialogTitle>
          <AlertDialogDescription>Apakah nomor order {orderNo || id} sudah di-Follow Up ke Customer?</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={() => followUp.confirm(module, id)}>Ya, Sudah Follow Up</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}