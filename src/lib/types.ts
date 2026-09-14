export const STATUSES = [
  "Menunggu Diproses",
  "Sedang Diproses",
  "Siap Kirim",
  "Dikirim",
  "Selesai",
  "Kendala",
] as const;

export type Status = (typeof STATUSES)[number];

export const FLOW: Status[] = [
  "Menunggu Diproses",
  "Sedang Diproses",
  "Siap Kirim",
  "Dikirim",
  "Selesai",
];

export const REASONS = [
  "Ukuran salah",
  "Barang rusak",
  "Salah kirim produk",
  "Barang kurang/hilang",
  "Alamat tidak sesuai",
  "Lainnya",
] as const;

export type Role = "cs" | "gudang";

export type HistoryEntry = {
  at: string; // ISO
  status: Status | null; // null = catatan saja
  actor: string; // "CS - Rina"
  role: Role;
  note?: string | undefined;
};

export type ReshipRequest = {
  ticket: string;
  createdAt: string; // ISO
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  reason: string;
  note?: string | undefined;
  status: Status;
  trackingNo?: string | undefined;
  issueReason?: string | undefined;
  history: HistoryEntry[];
};

export const ACTOR: Record<Role, string> = {
  cs: "CS - Rina",
  gudang: "Gudang - Andi",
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
    case "Siap Kirim":
      return "bg-status-ready-soft text-status-ready";
    case "Dikirim":
      return "bg-status-sent-soft text-status-sent";
    case "Selesai":
      return "bg-status-done-soft text-status-done";
    case "Kendala":
      return "bg-status-issue-soft text-status-issue";
  }
}
