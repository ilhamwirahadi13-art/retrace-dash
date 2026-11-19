export type DeletionAudit = {
  deletedAt?: string;
  deletedByAccountId?: string;
  deletedByName?: string;
  deletedByPosition?: string;
  orderNo?: string;
  workQueue?: string;
};

/** Preserve the first deletion and never attribute legacy markers retroactively. */
export function deletionMarker(existing: Record<string, unknown> | null, account: { id: string; name: string; position_name: string }, at: string): DeletionAudit & { __deleted: boolean } {
  if (existing?.["__deleted"] === true) return existing as DeletionAudit & { __deleted: boolean };
  return {
    __deleted: true,
    deletedAt: at,
    deletedByAccountId: account.id,
    deletedByName: account.name,
    deletedByPosition: account.position_name,
    ...(typeof existing?.["orderNo"] === "string" ? { orderNo: existing["orderNo"] } : {}),
    ...(typeof existing?.["workQueue"] === "string" ? { workQueue: existing["workQueue"] } : {}),
  };
}