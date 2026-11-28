/** ERP Code is mandatory for Pengiriman Ulang requests: one entry per SKU row. */

/** Split a comma-joined list field into trimmed, non-empty items. */
function items(value: unknown): string[] {
  return String(value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Why a request is missing its ERP Code, or null when the ERP Code is complete. */
export function missingErpMessage(data: Record<string, unknown>): string | null {
  const erps = items(data["erpCode"]);
  if (!erps.length) return "ERP Code wajib diisi.";
  if (items(data["sku"]).length > erps.length) return "ERP Code wajib diisi untuk setiap SKU.";
  return null;
}

/** Drop newly created requests whose ERP Code is missing or incomplete. */
export function rejectMissingErpCreates<T extends { id: string; data: Record<string, unknown> }>(
  created: T[],
): { accepted: T[]; rejected: T[] } {
  const accepted: T[] = [];
  const rejected: T[] = [];
  for (const row of created) (missingErpMessage(row.data) ? rejected : accepted).push(row);
  return { accepted, rejected };
}
