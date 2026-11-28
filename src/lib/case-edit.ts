import { z } from "zod";
import { autoAwb, budgetForReason, formatPhone62, LOCKED_COURIER, RESHIP_REASONS } from "./types";

export type EditableCollection = "requests" | "taskforce" | "heron";
export type EditField = { key: string; label: string; required?: boolean; options?: readonly string[]; multiline?: boolean; numeric?: boolean };
const common: EditField[] = [
  { key: "orderNo", label: "No. Order", required: true },
  { key: "marketplace", label: "Marketplace", required: true, options: ["Shopee", "Lazada", "TikTok", "Tokopedia"] },
  { key: "brand", label: "Brand", required: true },
  { key: "priority", label: "Priority", options: ["Urgent", "Medium", "Low"] },
];
export const editFields: Record<EditableCollection, EditField[]> = {
  requests: [
    { key: "customerName", label: "Nama Pembeli", required: true },
    { key: "phone", label: "No. HP (+62)", required: true },
    { key: "email", label: "Email" },
    { key: "address", label: "Alamat", required: true, multiline: true },
    { key: "province", label: "Provinsi" }, { key: "city", label: "Kota/Kabupaten" },
    { key: "district", label: "Kecamatan" }, { key: "postalCode", label: "Kode Pos" },
    { key: "orderNo", label: "No. Order", required: true }, { key: "poNumber", label: "PO Number" },
    { key: "reshipReason", label: "Alasan Pengiriman Ulang", options: RESHIP_REASONS },
    { key: "product", label: "Produk", required: true }, { key: "sku", label: "SKU" },
    { key: "erpCode", label: "ERP Code", required: true }, { key: "qty", label: "QTY", required: true, numeric: true },
    { key: "priority", label: "Priority", options: ["Urgent", "Medium", "Low"] },
    { key: "complaintLink", label: "Link Bukti Komplain" }, { key: "note", label: "Note", multiline: true },
  ],
  taskforce: [...common, { key: "caseCategory", label: "Kategori Case", required: true }, { key: "notes", label: "Notes CS", multiline: true }],
  heron: [...common, { key: "issueType", label: "Kendala Case", options: ["Kurang", "Salah", "Rusak", "Hilang"] }],
};
export function canEditCase(position?: string | null): boolean { return position === "Koordinator"; }

export function validateCasePatch(collection: EditableCollection, input: Record<string, unknown>): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(input)) {
    const field = editFields[collection].find(f => f.key === key);
    if (!field) throw new Error("Kolom tidak boleh diedit.");
    if (field.numeric) { result[key] = z.number().int().positive().parse(value); continue; }
    const text = z.string().max(key === "note" ? 300 : 4000).parse(value).trim();
    if (field.required && !text) throw new Error(`${field.label} wajib diisi.`);
    if (field.options && text && !field.options.includes(text)) throw new Error(`${field.label} tidak valid.`);
    if (key === "postalCode" && text && !/^\d{5}$/.test(text)) throw new Error("Kode Pos harus 5 digit.");
    if (key === "email" && text && !z.string().email().safeParse(text).success) throw new Error("Email tidak valid.");
    if (key === "phone" && !/^\+62\d{6,14}$/.test(formatPhone62(text))) throw new Error("No. HP tidak valid.");
    if (key === "complaintLink" && text && !/^https?:\/\//i.test(text)) throw new Error("Link harus diawali http:// atau https://.");
    result[key] = key === "phone" ? formatPhone62(text) : text;
  }
  if (!Object.keys(result).length) throw new Error("Tidak ada perubahan.");
  return result;
}

export function applyCaseEdit(collection: EditableCollection, existing: Record<string, unknown>, patch: Record<string, unknown>, account: { id: string; name: string; position_name: string }, at: string) {
  if (!canEditCase(account.position_name)) throw new Error("Hanya Koordinator yang dapat mengedit case.");
  if (existing["__deleted"]) throw new Error("Case sudah dihapus, tidak dapat diedit.");
  const next = { ...existing, ...validateCasePatch(collection, patch) };
  if (collection === "requests") {
    next["courier"] = LOCKED_COURIER;
    const budget = budgetForReason(String(next["reshipReason"] ?? ""));
    if (budget) Object.assign(next, budget);
    if ("reshipReason" in patch || "poNumber" in patch) next["awb"] = autoAwb(String(next["reshipReason"] ?? ""), String(next["poNumber"] ?? ""));
  }
  const previous = Array.isArray(existing["editHistory"]) ? existing["editHistory"] : [];
  next["editHistory"] = [...previous, { at, accountId: account.id, name: account.name, fields: Object.keys(patch) }];
  return next;
}

/** Ordinary work sync cannot change request inputs or forge coordinator edit attribution. */
export function preserveCaseInputs(collection: string, incoming: Record<string, unknown>, existing: Record<string, unknown>) {
  const fields = editFields[collection as EditableCollection];
  if (!fields) return incoming;
  const next = { ...incoming };
  for (const key of [...fields.map(f => f.key), "courier", "budgetType", "budgetCode", "awb", "editHistory"]) {
    if (key in existing) next[key] = existing[key]; else delete next[key];
  }
  return next;
}