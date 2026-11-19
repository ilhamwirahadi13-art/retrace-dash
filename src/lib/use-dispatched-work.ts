import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { FOLLOW_UP_SESSION_KEY, type DispatchedWorkAction } from "./follow-up-dispatched";
import { updateFollowUpDispatched } from "./follow-up-dispatched.functions";
import { useTaskForce } from "./taskforce";

export function useDispatchedWork() {
  const { receiveTfCase } = useTaskForce();
  const updateDispatched = useServerFn(updateFollowUpDispatched);
  const [saving, setSaving] = useState(false);

  async function saveDispatched(id: string, action: DispatchedWorkAction) {
    const session = sessionStorage.getItem(FOLLOW_UP_SESSION_KEY);
    if (!session) {
      toast.error("Silakan masuk kembali untuk mengerjakan Follow Up Dispatched.");
      return false;
    }
    setSaving(true);
    try {
      receiveTfCase(await updateDispatched({ data: { id, action, session } }));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Perubahan belum tersimpan. Coba lagi.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { saveDispatched, saving };
}