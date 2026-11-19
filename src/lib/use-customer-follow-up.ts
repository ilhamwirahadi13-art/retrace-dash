import { useStore } from "./store";
import { useTaskForce } from "./taskforce";
import { useHeron } from "./heron";
import { sortCustomerFollowUp } from "./customer-follow-up";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { updateFollowUpDispatched } from "./follow-up-dispatched.functions";
import { FOLLOW_UP_DISPATCHED, FOLLOW_UP_SESSION_KEY, isFollowUpDispatched } from "./follow-up-dispatched";
import type { HistoryModule } from "./history-search";

export type FollowUpModule = HistoryModule;

export function useCustomerFollowUp() {
  const { requests, confirmRequestFollowUp, currentAccount } = useStore();
  const tf = useTaskForce();
  const heron = useHeron();
  const updateDispatched = useServerFn(updateFollowUpDispatched);
  const record = (module: FollowUpModule, id: string) => module === "task-force" || module === FOLLOW_UP_DISPATCHED ? tf.cases.find(c => c.id === id) : module === "heron" ? heron.cases.find(c => c.id === id) : requests.find(r => r.ticket === id);
  const confirmed = (module: FollowUpModule, id: string) => !!record(module, id)?.customerFollowedUpAt;
  const confirm = (module: FollowUpModule, id: string) => {
    if (!currentAccount || currentAccount.position === "Koordinator") return;
    if (module === FOLLOW_UP_DISPATCHED || (module === "task-force" && tf.cases.some(c => c.id === id && isFollowUpDispatched(c)))) {
      const session = sessionStorage.getItem(FOLLOW_UP_SESSION_KEY);
      if (!session) { toast.error("Silakan masuk kembali untuk konfirmasi Follow Up."); return; }
      void updateDispatched({ data: { id, session, action: { kind: "confirm-follow-up" } } })
        .then(tf.receiveTfCase).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Konfirmasi belum tersimpan."));
    } else if (module === "task-force") tf.confirmTfFollowUp(id);
    else if (module === "heron") heron.confirmHeronFollowUp(id);
    else confirmRequestFollowUp(id);
  };
  return { confirmed, confirm, record, canConfirm: currentAccount?.position === "Customer Service", sort: <T,>(rows: T[], module: FollowUpModule, idOf: (row: T) => string) => sortCustomerFollowUp(rows, row => confirmed(module, idOf(row))) };
}