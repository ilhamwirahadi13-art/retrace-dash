export type TaskForceStatusGroup = "waiting" | "pending" | "progress" | "done" | "cancel";

/** Explicit outcomes take precedence over legacy progress values. */
export function taskForceStatusGroup(c: {
  status?: string | undefined;
  progress?: string | undefined;
  adminName?: string | undefined;
  pendingReason?: string | undefined;
}): TaskForceStatusGroup {
  if (c.status === "Done") return "done";
  if (c.status === "Cancel") return "cancel";
  if (!c.status && c.progress === "Selesai") return "done";
  if (c.pendingReason) return "pending";
  if (c.adminName || c.progress === "Diterima" || c.progress === "Sedang Diproses") return "progress";
  return "waiting";
}