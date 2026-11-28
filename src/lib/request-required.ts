/** ERP Code and QTY are mandatory for Pengiriman Ulang requests. */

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

/** Why a request QTY is invalid, or null when it is a positive whole number. */
export function missingQtyMessage(data: Record<string, unknown>): string | null {
  const raw = data["qty"];
  if (raw == null || String(raw).trim() === "") return "QTY wajib diisi.";
  const qty = Number(raw);
  if (!Number.isInteger(qty) || qty < 1) return "QTY harus berupa angka bulat minimal 1.";
  return null;
}

/** Drop newly created requests whose required ERP Code or QTY is incomplete. */
export function rejectIncompleteRequestCreates<T extends { id: string; data: Record<string, unknown> }>(
  created: T[],
): { accepted: T[]; rejected: T[] } {
  const accepted: T[] = [];
  const rejected: T[] = [];
  for (const row of created) {
    (missingErpMessage(row.data) || missingQtyMessage(row.data) ? rejected : accepted).push(row);
  }
  return { accepted, rejected };
}
