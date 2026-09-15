import { createContext, useContext } from "react";
import type { Account, Position, ReshipRequest, Role, Status } from "./types";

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
  courier?: string;
  awb?: string;
  sku?: string;
  erpCode?: string;
  budgetType?: string;
  budgetCode?: string;
};

export type NewAccountInput = {
  name: string;
  email: string;
  phone?: string | undefined;
  position: Position;
};

export type StoreValue = {
  requests: ReshipRequest[];
  role: Role;
  setRole: (role: Role) => void;
  createRequest: (input: NewRequestInput) => string;
  // Mengembalikan request lama yang isinya sama persis (duplikat), jika ada.
  findDuplicate: (input: NewRequestInput) => ReshipRequest | null;
  updateStatus: (
    ticket: string,
    status: Status,
    opts?: { note?: string; trackingNo?: string },
  ) => void;
  saveTracking: (ticket: string, trackingNo: string) => void;
  // Pembaruan dari Tim JNE: resi terbaru, nama penerima, dan ongkir.
  applyJneUpdate: (
    ticket: string,
    input: { receiverName: string; newAwb: string; ongkir: number },
  ) => void;
  addNote: (ticket: string, note: string) => void;
  acceptRequest: (ticket: string) => void;
  sendMessage: (ticket: string, text: string) => void;
  // Waktu terakhir chat per tiket dibaca oleh role aktif (key = nomor tiket).
  chatReadAt: Record<string, string>;
  markChatRead: (ticket: string) => void;
  // Waktu terakhir Tim Gudang melihat notifikasi request masuk.
  gudangSeenAt: string | null;
  markGudangSeen: () => void;
  accounts: Account[];
  currentAccount: Account | null;
  actorName: string;
  addAccount: (input: NewAccountInput) => Account;
  removeAccount: (id: string) => void;
  setCurrentAccountId: (id: string | null) => void;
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
