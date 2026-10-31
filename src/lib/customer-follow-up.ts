export type CustomerFollowUp = {
  customerFollowedUpAt?: string | undefined;
  customerFollowedUpBy?: string | undefined;
  customerFollowedUpAccountId?: string | undefined;
};

export function confirmCustomerFollowUp<T extends CustomerFollowUp>(row: T, account: { id: string; name: string }, at = new Date().toISOString()): T {
  if (row.customerFollowedUpAt) return row;
  return { ...row, customerFollowedUpAt: at, customerFollowedUpBy: account.name, customerFollowedUpAccountId: account.id };
}

/** Stable partition: preserve existing date/SLA ordering within each group. */
export function sortCustomerFollowUp<T>(rows: T[], confirmed: (row: T) => boolean): T[] {
  return [...rows].sort((a, b) => Number(confirmed(a)) - Number(confirmed(b)));
}