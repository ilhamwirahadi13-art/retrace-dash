/** Order-number keys of a case; Pengiriman Ulang also matches its PO number. */
export function orderKeys(data: Record<string, unknown>): string[] {
  return [data["orderNo"], data["poNumber"]]
    .map((v) => String(v ?? "").trim().toLowerCase())
    .filter(Boolean);
}

/** Drop newly created cases whose order number is already used (or repeated in the same batch). */
export function rejectDuplicateCreates<T extends { id: string; data: Record<string, unknown> }>(
  created: T[],
  usedKeys: Set<string>,
): { accepted: T[]; rejected: T[] } {
  const used = new Set(usedKeys);
  const accepted: T[] = [];
  const rejected: T[] = [];
  for (const row of created) {
    const keys = orderKeys(row.data);
    if (keys.some((k) => used.has(k))) { rejected.push(row); continue; }
    keys.forEach((k) => used.add(k));
    accepted.push(row);
  }
  return { accepted, rejected };
}
