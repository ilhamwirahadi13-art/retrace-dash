import type { CustomerFollowUp } from "./customer-follow-up";

export const STATUSES = [
  "Menunggu Diproses",
  "Sedang Diproses",
  "Dispatched",
  "Dikirim",
  "Selesai",
  "Kendala",
] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  "Menunggu Diproses": "Waiting",
  "Sedang Diproses": "Sorted",
  Dispatched: "Dispatched",
  Dikirim: "Delivered",
  Selesai: "Done",
  Kendala: "Pending",
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status as Status] ?? status;
}

/** Keterangan arti tiap status dalam alur pengiriman ulang. */
export const STATUS_DESC: Record<Status, string> = {
  "Menunggu Diproses": "Belum diterima Admin Fulfillment",
  "Sedang Diproses": "Masih diproses Admin (Proses > Picked > Packed)",
  Dispatched: "Sudah packed dan selesai dikerjakan Admin",
  Dikirim: "Sudah masuk ke tab Update JNE",
  Selesai: "Sudah ada update no resi baru dari JNE",
  Kendala: "Ada kendala — menunggu diproses kembali",
};

export function statusDesc(status: string): string {
  return STATUS_DESC[status as Status] ?? "";
}

export const FLOW: Status[] = [
  "Menunggu Diproses",
  "Sedang Diproses",
  "Dispatched",
  "Dikirim",
  "Selesai",
];

export const ORDER_TYPES = ["Manual Order"] as const;

export const WAREHOUSES = ["DC Ecommerce Tegal"] as const;

export const COURIERS = ["JNE", "J&T", "Anteraja", "Internal Kurir", "SPX"] as const;

export const BUDGET_TYPES = ["Customer Care", "Operasional"] as const;

/** Alasan pengiriman ulang + kode huruf untuk nomor AWB otomatis. */
export const RESHIP_REASONS = ["Produk Kurang", "Produk Salah", "Produk Rusak", "Produk Hilang", "Quality", "Kompensasi"] as const;

export type ReshipReason = (typeof RESHIP_REASONS)[number];

export const REASON_CODE: Record<ReshipReason, string> = {
  "Produk Kurang": "K",
  "Produk Salah": "S",
  "Produk Rusak": "R",
  "Produk Hilang": "H",
  Quality: "Q",
  Kompensasi: "G",
};

/** No. AWB otomatis: kode alasan + PO number awal. */
export function autoAwb(reason: string, poNumber: string): string {
  const code = REASON_CODE[reason as ReshipReason];
  const po = poNumber.trim();
  if (!code || !po) return "";
  return `${code}${po}`;
}

/** Kurir Pengiriman Ulang dikunci ke satu kurir. */
export const LOCKED_COURIER = "JNE";

/** Budget otomatis berdasarkan alasan pengiriman ulang. */
const OPERASIONAL_BUDGET = { budgetType: "Operasional", budgetCode: "ID03407507" } as const;
const CUSTOMER_CARE_BUDGET = { budgetType: "Customer Care", budgetCode: "ID03500106" } as const;
export const REASON_BUDGET: Record<ReshipReason, { budgetType: string; budgetCode: string }> = {
  "Produk Kurang": OPERASIONAL_BUDGET,
  "Produk Salah": OPERASIONAL_BUDGET,
  "Produk Rusak": OPERASIONAL_BUDGET,
  "Produk Hilang": OPERASIONAL_BUDGET,
  Quality: CUSTOMER_CARE_BUDGET,
  Kompensasi: CUSTOMER_CARE_BUDGET,
};
export function budgetForReason(reason: string): { budgetType: string; budgetCode: string } | null {
  return REASON_BUDGET[reason as ReshipReason] ?? null;
}

/** Bagian nomor HP setelah +62 (tanpa 0/62 di depan, hanya angka). */
export function phoneLocalPart(phone: string): string {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("62")) d = d.slice(2);
  while (d.startsWith("0")) d = d.slice(1);
  return d;
}

/** Nomor HP selalu diawali +62 (contoh 0812… / 62812… → +62812…). */
export function formatPhone62(phone: string): string {
  const local = phoneLocalPart(phone);
  return local ? `+62${local}` : "";
}

export type Role = "cs" | "gudang";

export const POSITIONS = [
  "Customer Service",
  "Admin Fulfillment",
  "Dispatched",
  "JNE",
  "Koordinator",
] as const;

export type Position = (typeof POSITIONS)[number];

export function positionToRole(position: Position | undefined | null): Role {
  if (position === "Customer Service") return "cs";
  return "gudang";
}

export type Account = {
  id: string;
  name: string;
  email: string;
  phone?: string | undefined;
  password?: string | undefined;
  position: Position;
  createdAt: string; // ISO
};

export type HistoryEntry = {
  at: string; // ISO
  status: Status | null; // null = catatan saja
  actor: string; // "CS - Rina"
  role: Role;
  note?: string | undefined;
};

export type ChatMessage = {
  id: string;
  at: string; // ISO
  role: Role;
  actor: string;
  text: string;
};

export type ReshipRequest = CustomerFollowUp & {
  ticket: string;
  createdAt: string; // ISO
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  status: Status;
  /** Tahapan On Progress di Admin: Proses > Picked > Packed. */
  stage?: "Proses" | "Picked" | "Packed" | undefined;
  trackingNo?: string | undefined;
  issueReason?: string | undefined;
  history: HistoryEntry[];
  acceptedAt?: string | undefined;
  acceptedBy?: string | undefined;
  acceptedByAccountId?: string | undefined; // akun yang menerima case, terpisah dari nama PIC
  acceptedByDisplay?: string | undefined; // nama admin diisi manual
  priority?: string | undefined;
  dispatchedAt?: string | undefined;
  dispatchedBy?: string | undefined; // PIC dispatched = akun yang login
  chat?: ChatMessage[] | undefined;
  // Data tambahan formulir request
  orderType?: string | undefined;
  warehouse?: string | undefined;
  agentName?: string | undefined;
  poNumber?: string | undefined;
  email?: string | undefined;
  province?: string | undefined;
  city?: string | undefined;
  district?: string | undefined;
  postalCode?: string | undefined;
  courier?: string | undefined;
  awb?: string | undefined;
  sku?: string | undefined;
  erpCode?: string | undefined;
  budgetType?: string | undefined;
  budgetCode?: string | undefined;
  reshipReason?: string | undefined; // Produk Kurang / Produk Salah / Produk Rusak / Produk Hilang / Quality
  complaintLink?: string | undefined; // Link bukti komplain customer (Google Drive dll)
  note?: string | undefined; // Catatan opsional dari pembuat request
  createdBy?: string | undefined; // id akun pembuat
  createdByName?: string | undefined;
};

export const ACTOR: Record<Role, string> = {
  cs: "Customer Service",
  gudang: "Tim Operasional",
};

export function nextStatus(status: Status): Status | null {
  const i = FLOW.indexOf(status);
  if (i === -1 || i === FLOW.length - 1) return null;
  return FLOW[i + 1] ?? null;
}

export function statusClass(status: Status): string {
  switch (status) {
    case "Menunggu Diproses":
      return "bg-status-wait-soft text-status-wait";
    case "Sedang Diproses":
      return "bg-status-process-soft text-status-process";
    case "Dispatched":
      return "bg-status-dispatched-soft text-status-dispatched";
    case "Dikirim":
      return "bg-status-sent-soft text-status-sent";
    case "Selesai":
      return "bg-status-done-soft text-status-done";
    case "Kendala":
      return "bg-status-issue-soft text-status-issue";
  }
}

/** Prioritas case — Urgent tampil paling atas di daftar Tim Operasional. */
export const PRIORITIES = ["Urgent", "Medium", "Low"] as const;
export type Priority = (typeof PRIORITIES)[number];
export function priorityRank(p?: string): number {
  return p === "Urgent" ? 0 : p === "Low" ? 2 : 1;
}
/** SLA: semua case 6 jam, kecuali tahap Dispatched 8 jam. */
export const SLA_HOURS = 6;
export const SLA_DISPATCHED_HOURS = 8;
export function slaHoursFor(status?: string): number {
  return status === "Dispatched" ? SLA_DISPATCHED_HOURS : SLA_HOURS;
}
type Sortable = { priority?: string | undefined; createdAt: string; status?: string | undefined; progress?: string | undefined; answeredAt?: string | undefined };
export function isCaseDone(r: Sortable): boolean {
  return r.status === "Selesai" || r.status === "Done" || r.status === "Cancel" || r.progress === "Selesai" || !!r.answeredAt;
}
/** Sisa waktu SLA (ms); negatif = sudah lewat. */
export function slaRemainingMs(r: Sortable, now = Date.now(), slaStatus = r.status): number {
  return new Date(r.createdAt).getTime() + slaHoursFor(slaStatus) * 3_600_000 - now;
}
/**
 * Urutkan: case yang paling mendekati (atau sudah lewat) SLA paling atas,
 * request terbaru di bawahnya; prioritas hanya pemecah seri; case Done paling bawah.
 */
export function sortByPriority<T extends Sortable>(rows: T[], now = Date.now(), slaStatus: (row: T) => string | undefined = (row) => row.status): T[] {
  return [...rows].sort((a, b) => {
    const da = isCaseDone(a) ? 1 : 0, db = isCaseDone(b) ? 1 : 0;
    if (da !== db) return da - db;
    return slaRemainingMs(a, now, slaStatus(a)) - slaRemainingMs(b, now, slaStatus(b)) || priorityRank(a.priority) - priorityRank(b.priority);
  });
}
