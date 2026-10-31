import { useStore } from "./store";
import { useTaskForce } from "./taskforce";
import { useHeron } from "./heron";
import { sortCustomerFollowUp } from "./customer-follow-up";

export type FollowUpModule = "pengiriman-ulang" | "task-force" | "heron" | "dispatched" | "jne";

export function useCustomerFollowUp() {
  const { requests, confirmRequestFollowUp, currentAccount } = useStore();
  const tf = useTaskForce();
  const heron = useHeron();
  const record = (module: FollowUpModule, id: string) => module === "task-force" ? tf.cases.find(c => c.id === id) : module === "heron" ? heron.cases.find(c => c.id === id) : requests.find(r => r.ticket === id);
  const confirmed = (module: FollowUpModule, id: string) => !!record(module, id)?.customerFollowedUpAt;
  const confirm = (module: FollowUpModule, id: string) => {
    if (!currentAccount || currentAccount.position === "Koordinator") return;
    if (module === "task-force") tf.confirmTfFollowUp(id);
    else if (module === "heron") heron.confirmHeronFollowUp(id);
    else confirmRequestFollowUp(id);
  };
  return { confirmed, confirm, record, canConfirm: !!currentAccount && currentAccount.position !== "Koordinator", sort: <T,>(rows: T[], module: FollowUpModule, idOf: (row: T) => string) => sortCustomerFollowUp(rows, row => confirmed(module, idOf(row))) };
}