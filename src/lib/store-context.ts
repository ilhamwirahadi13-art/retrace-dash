import { createContext, useContext } from "react";
import type { Account, Position, ReshipRequest, Role, Status } from "./types";
import type { DeletionAudit } from "./deletion-audit";

export type NewRequestInput = {
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  orderType?: string;
  warehouse?: string;
  agentName?: string;
  poNumber?: string;
  email?: string;
  province?: string;
  city?: string;
  district?: string;
  postalCode?: string;
  courier?: string;
  awb?: string;
  sku?: string;
  erpCode?: string;
  budgetType?: string;
  budgetCode?: string;
  reshipReason?: string;
  complaintLink?: string;
  note?: string;
};

export type NewAccountInput = {
  name: string;
  email: string;
  phone?: string | undefined;
  password?: string | undefined;
  position: Position;
};

export type StoreValue = {
  confirmRequestFollowUp: (ticket: string) => void;
  requests: ReshipRequest[];
  deletedRequestIds: string[];
  requestDeletionAudit: Record<string, DeletionAudit>;
  role: Role;
  createRequest: (input: NewRequestInput) => string;
  // Request dengan nomor order (PO number) yang sama — dipakai untuk menolak duplikat.
  findDuplicate: (input: { orderNo?: string; poNumber?: string }) => ReshipRequest | null;
  findByOrderNo: (orderNo: string) => ReshipRequest | null;
  updateStatus: (
    ticket: string,
    status: Status,
    opts?: { note?: string; trackingNo?: string; stage?: "Proses" | "Picked" | "Packed"; picName?: string },
  ) => void;
  saveTracking: (ticket: string, trackingNo: string) => void;
  // Pembaruan dari Tim JNE: resi terbaru, nama penerima, dan ongkir.
  applyJneUpdate: (
    ticket: string,
    input: { receiverName: string; newAwb: string; ongkir: number; by?: string },
  ) => void;
  addNote: (ticket: string, note: string) => void;
  // Hapus case permanen — hanya dipakai oleh Koordinator.
  deleteRequest: (ticket: string) => void;
  // Tim Operasional wajib mencantumkan nama admin saat menerima request.
  acceptRequest: (ticket: string, adminName: string) => void;
  sendMessage: (ticket: string, text: string, picName?: string) => void;
  sendWorkUpdate: (ticket: string, text: string, picName: string) => void;
  // Waktu terakhir chat per tiket dibaca oleh role aktif (key = nomor tiket).
  chatReadAt: Record<string, string>;
  markChatRead: (ticket: string) => void;
  // Chat yang sudah ditutup manual (tidak ada pertanyaan lagi). Key = id thread.
  chatClosedAt: Record<string, string>;
  closeChat: (threadId: string) => void;
  reopenChat: (threadId: string) => void;
  // Waktu terakhir Tim Operasional melihat notifikasi request masuk.
  gudangSeenAt: string | null;
  markGudangSeen: () => void;
  accounts: Account[];
  // True setelah daftar akun pertama selesai dimuat dari server (untuk guard login saat refresh).
  accountsLoaded: boolean;
  currentAccount: Account | null;
  actorName: string;
  addAccount: (input: NewAccountInput) => Promise<Account>;
  removeAccount: (id: string) => Promise<void>;
  resetAccountPassword: (id: string, password: string) => Promise<void>;
  // Ubah posisi/role akun dari halaman Kelola Akun.
  updateAccountPosition: (id: string, position: Position) => Promise<void>;
  setCurrentAccountId: (id: string | null) => void;
  // Dipakai halaman login setelah email & password diverifikasi di server.
  signIn: (account: Account) => void;
  refreshAccounts: () => Promise<void>;
};

// Simpan context di globalThis agar tetap satu identitas walau modul dimuat
// ulang oleh HMR (mencegah "useStore harus dipakai di dalam StoreProvider").
const g = globalThis as typeof globalThis & {
  __reshipStoreContext?: React.Context<StoreValue | null>;
};

export const StoreContext: React.Context<StoreValue | null> = (g.__reshipStoreContext ??=
  createContext<StoreValue | null>(null));

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore harus dipakai di dalam StoreProvider");
  return ctx;
}
