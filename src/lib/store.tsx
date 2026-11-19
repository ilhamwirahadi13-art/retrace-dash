import { useCloudSync } from "./cloud-sync";
import { confirmCustomerFollowUp } from "./customer-follow-up";
import type { DeletionAudit } from "./deletion-audit";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  statusLabel,
  type Status,
  ACTOR,
  positionToRole,
  type Account,
  type ChatMessage,
  type Position,
  type ReshipRequest,
  type Role,
} from "./types";
import { StoreContext, type NewRequestInput, type StoreValue } from "./store-context";
import { canSendManualChat } from "./chat-access";
import { makeTicketNo } from "./ticket";
import { CCTV_BACKUP_SESSION_KEY } from "./cctv-backup";
import { FOLLOW_UP_SESSION_KEY } from "./follow-up-dispatched";
import {
  createAccount as createAccountFn,
  deleteAccount as deleteAccountFn,
  resetAccountPassword as resetAccountPasswordFn,
  updateAccountPosition as updateAccountPositionFn,
  listAccounts as listAccountsFn,
} from "./accounts.functions";

export { useStore } from "./store-context";

const STORAGE_KEY = "reship-requests-v2";
const CURRENT_ACCOUNT_KEY = "reship-current-account-v2";
const CHAT_READ_KEY = "reship-chat-read-v1";
const GUDANG_SEEN_KEY = "reship-gudang-seen-v1";
const CHAT_CLOSED_KEY = "reship-chat-closed-v1";

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

function makeTicket(existing: ReshipRequest[], now: Date, agentName: string) {
  return makeTicketNo(
    agentName,
    "PU",
    now,
    existing.map((r) => r.ticket),
  );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [requests, setRequests] = useState<ReshipRequest[]>([]);
  const requestsRef = useRef<ReshipRequest[]>([]);
  requestsRef.current = requests;
  const [locallyDeletedRequestIds, setLocallyDeletedRequestIds] = useState<string[]>([]);
  const [requestDeletionAudit, setRequestDeletionAudit] = useState<Record<string, DeletionAudit>>({});
  // Daftar akun disimpan di database Lovable Cloud supaya bisa dipakai
  // dari perangkat/browser mana pun.
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currentAccountId, setCurrentAccountIdState] = useState<string | null>(null);
  // Key = `${role}:${ticket}` -> ISO waktu terakhir dibaca.
  const [readMap, setReadMap] = useState<Record<string, string>>({});
  const [closedMap, setClosedMap] = useState<Record<string, string>>({});
  const [gudangSeenAt, setGudangSeenAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRequests(JSON.parse(raw) as ReshipRequest[]);
      // Pulihkan sesi hanya dari tab ini. Jangan gunakan localStorage karena
      // login pada tab/perangkat lain tidak boleh mengganti akun aktif di sini.
      const rawAcc = sessionStorage.getItem(CURRENT_ACCOUNT_KEY);
      if (rawAcc) {
        const acc = JSON.parse(rawAcc) as { id?: string };
        if (acc?.id) {
          // Jangan panggil setter publik saat daftar akun belum termuat.
          // Setter itu memvalidasi melalui `accounts` yang masih kosong dan
          // sebelumnya justru menghapus sesi ketika halaman di-refresh.
          setCurrentAccountIdState(acc.id);
        }
      }
      const rawRead = localStorage.getItem(CHAT_READ_KEY);
      if (rawRead) setReadMap(JSON.parse(rawRead) as Record<string, string>);
      const rawClosed = localStorage.getItem(CHAT_CLOSED_KEY);
      if (rawClosed) setClosedMap(JSON.parse(rawClosed) as Record<string, string>);
      setGudangSeenAt(localStorage.getItem(GUDANG_SEEN_KEY));
    } catch {
      /* abaikan data rusak */
    }
    setHydrated(true);
  }, []);

  const [accountsLoaded, setAccountsLoaded] = useState(false);

  const refreshAccounts = useCallback(async () => {
    try {
      const list = await listAccountsFn();
      setAccounts((prev) => {
        const cur = prev.find((a) => a.id === currentAccountId);
        return cur && !list.some((a) => a.id === cur.id) ? [cur, ...list] : list;
      });
    } catch {
      /* offline / gagal ambil daftar akun */
    } finally {
      setAccountsLoaded(true);
    }
  }, [currentAccountId]);

  useEffect(() => {
    let inFlight = false;
    const tick = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        await refreshAccounts();
      } finally {
        inFlight = false;
      }
    };
    void tick();
    // Sinkronkan daftar akun berkala supaya akun baru / reset sandi
    // langsung terlihat di semua perangkat tanpa buka ulang aplikasi.
    // Lewati saat tab tersembunyi agar tidak ada request yang terputus.
    const t = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void tick();
    }, 3000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  }, [requests, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CHAT_READ_KEY, JSON.stringify(readMap));
  }, [readMap, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CHAT_CLOSED_KEY, JSON.stringify(closedMap));
  }, [closedMap, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (!e.newValue) return;
      try {
        if (e.key === STORAGE_KEY) setRequests(JSON.parse(e.newValue) as ReshipRequest[]);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const serverDeletedRequestIds = useCloudSync("requests", requests, setRequests, hydrated, (r) => r.ticket, setRequestDeletionAudit);
  // A local deletion only counts while the case is absent here; a restored case is live again.
  const deletedRequestIds = useMemo(() => {
    const live = new Set(requests.map((r) => r.ticket));
    return [...new Set([...serverDeletedRequestIds, ...locallyDeletedRequestIds.filter((id) => !live.has(id))])];
  }, [serverDeletedRequestIds, locallyDeletedRequestIds, requests]);

  const currentAccount = useMemo(
    () => accounts.find((a) => a.id === currentAccountId) ?? null,
    [accounts, currentAccountId],
  );

  const role = useMemo<Role>(() => positionToRole(currentAccount?.position), [currentAccount]);

  const actorName = currentAccount?.name ?? ACTOR[role];

  const setCurrentAccountId = useCallback(
    (id: string | null) => {
      setCurrentAccountIdState(id);
      try {
        if (id !== currentAccountId) {
          sessionStorage.removeItem(CCTV_BACKUP_SESSION_KEY);
          sessionStorage.removeItem(FOLLOW_UP_SESSION_KEY);
        }
        const acc = id ? accounts.find((a) => a.id === id) : null;
        if (acc) {
          const raw = JSON.stringify(acc);
          sessionStorage.setItem(CURRENT_ACCOUNT_KEY, raw);
        } else {
          sessionStorage.removeItem(CURRENT_ACCOUNT_KEY);
        }
      } catch {
        /* noop */
      }
    },
    [accounts, currentAccountId],
  );

  // Dipakai halaman login setelah email & password diverifikasi di server.
  const signIn = useCallback((account: Account) => {
    setAccounts((prev) => [account, ...prev.filter((a) => a.id !== account.id)]);
    setCurrentAccountIdState(account.id);
    try {
      sessionStorage.removeItem(CCTV_BACKUP_SESSION_KEY);
      sessionStorage.removeItem(FOLLOW_UP_SESSION_KEY);
      const raw = JSON.stringify(account);
      sessionStorage.setItem(CURRENT_ACCOUNT_KEY, raw);
    } catch {
      /* noop */
    }
  }, []);

  const addAccount = useCallback<StoreValue["addAccount"]>(async (input) => {
    const account = await createAccountFn({
      data: {
        name: input.name,
        email: input.email,
        password: input.password ?? "",
        position: input.position,
      },
    });
    setAccounts((prev) => [account, ...prev.filter((a) => a.id !== account.id)]);
    return account;
  }, []);

  const resetAccountPassword = useCallback(async (id: string, password: string) => {
    await resetAccountPasswordFn({ data: { id, password } });
  }, []);

  const updateAccountPosition = useCallback(async (id: string, position: Position) => {
    await updateAccountPositionFn({ data: { id, position } });
    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, position } : a)));
  }, []);

  const removeAccount = useCallback(async (id: string) => {
    await deleteAccountFn({ data: { id } });
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setCurrentAccountIdState((cur) => {
      if (cur !== id) return cur;
      try {
        sessionStorage.removeItem(CURRENT_ACCOUNT_KEY);
        sessionStorage.removeItem(CCTV_BACKUP_SESSION_KEY);
        sessionStorage.removeItem(FOLLOW_UP_SESSION_KEY);
      } catch {
        /* noop */
      }
      return null;
    });
  }, []);

  // Nomor order (PO number) yang sama otomatis ditolak.
  const findByOrderNo = useCallback<StoreValue["findByOrderNo"]>(
    (orderNo) => {
      const key = String(orderNo ?? "")
        .trim()
        .toLowerCase();
      if (!key) return null;
      return (
        requests.find(
          (r) =>
            r.orderNo.trim().toLowerCase() === key ||
            (r.poNumber ?? "").trim().toLowerCase() === key,
        ) ?? null
      );
    },
    [requests],
  );

  const findDuplicate = useCallback<StoreValue["findDuplicate"]>(
    (input) =>
      findByOrderNo(input.poNumber ?? input.orderNo ?? "") ??
      findByOrderNo(input.orderNo ?? ""),
    [findByOrderNo],
  );

  const createRequest = useCallback(
    (input: NewRequestInput) => {
      const now = new Date();
      // Hitung tiket secara sinkron: updater setState bisa berjalan belakangan
      // sehingga tiket kosong dan halaman detail menampilkan 404.
      const ticket = makeTicket(requestsRef.current, now, input.agentName ?? actorName);
      setRequests((prev) => {
        if (prev.some((r) => r.ticket === ticket)) return prev;
        const item: ReshipRequest = {
          ...input,
          ticket,
          createdAt: now.toISOString(),
          status: "Menunggu Diproses",
          createdBy: currentAccount?.id,
          createdByName: actorName,
          history: [
            {
              at: now.toISOString(),
              status: "Menunggu Diproses",
              actor: actorName,
              role: "cs",
              note: "Request dibuat oleh Tim CC",
            },
          ],
        };
        return [item, ...prev];
      });
      return ticket;
    },
    [currentAccount, actorName],
  );

  // Update dari Tim Operasional otomatis dikirim juga sebagai pesan live chat
  // supaya CS langsung melihatnya tanpa membuka riwayat.
  const gudangChatMsg = useCallback(
    (text: string, picName: string): ChatMessage => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      role: "gudang",
      actor: picName,
      text,
    }),
    [],
  );

  const updateStatus = useCallback<StoreValue["updateStatus"]>(
    (ticket, status, opts) => {
      setRequests((prev) =>
        prev.map((r) => {
          if (r.ticket !== ticket) return r;
          const picName = opts?.picName?.trim() || r.acceptedByDisplay || r.acceptedBy || actorName;
          const chatText =
            role === "gudang"
              ? `Update Status : ${statusLabel(status)}` +
                (opts?.note && status !== "Dikirim"
                  ? ` — ${opts.note === "Masuk ke tab Update JNE" ? "Menunggu Update JNE" : opts.note === "stok kosong" ? "stok kosong" : opts.note === "Tahap Proses" ? "Sorted" : opts.note}`
                  : "") +
                ` — Last Update By ${picName}`
              : null;
          return {
            ...r,
            status,
            stage: status === "Sedang Diproses" ? (opts?.stage ?? r.stage ?? "Proses") : r.stage,
            dispatchedAt: status === "Dispatched" ? new Date().toISOString() : r.dispatchedAt,
            dispatchedBy: status === "Dispatched" ? actorName : r.dispatchedBy,
            trackingNo: opts?.trackingNo ?? r.trackingNo,
            issueReason: status === "Kendala" ? opts?.note : r.issueReason,
            history: [
              ...r.history,
              {
                at: new Date().toISOString(),
                status,
                actor: actorName,
                role,
                note: opts?.note,
              },
            ],
            chat: chatText ? [...(r.chat ?? []), gudangChatMsg(chatText, picName)] : r.chat,
          };
        }),
      );
    },
    [role, actorName, gudangChatMsg],
  );

  const saveTracking = useCallback<StoreValue["saveTracking"]>(
    (ticket, trackingNo) => {
      setRequests((prev) =>
        prev.map((r) => {
          const picName = r.acceptedByDisplay || r.acceptedBy || actorName;
          return r.ticket === ticket
            ? {
                ...r,
                trackingNo,
                history: [
                  ...r.history,
                  {
                    at: new Date().toISOString(),
                    status: null,
                    actor: actorName,
                    role,
                    note: `Nomor resi pengiriman ulang disimpan: ${trackingNo}`,
                  },
                ],
                chat:
                  role === "gudang"
                    ? [
                        ...(r.chat ?? []),
                        gudangChatMsg(
                          `Nomor resi pengiriman ulang disimpan: ${trackingNo} — Last Update By ${picName}`,
                          picName,
                        ),
                      ]
                    : r.chat,
              }
            : r;
        }),
      );
    },
    [role, actorName, gudangChatMsg],
  );

  const applyJneUpdate = useCallback<StoreValue["applyJneUpdate"]>(
    (ticket, input) => {
      const now = new Date().toISOString();
      const text =
        ` No. resi terbaru: ${input.newAwb}`;
      setRequests((prev) =>
        prev.map((r) =>
          r.ticket === ticket
            ? {
                ...r,
                trackingNo: input.newAwb,
                customerName: r.customerName,
                status: "Selesai" as Status,
                history: [
                  ...r.history,
                  { at: now, status: "Selesai" as Status, actor: actorName, role: "gudang" as Role, note: text },
                ],
                chat: [...(r.chat ?? []), gudangChatMsg(text, input.by?.trim() || actorName)],
              }
            : r,
        ),
      );
    },
    [actorName, gudangChatMsg],
  );

  const addNote = useCallback<StoreValue["addNote"]>(
    (ticket, note) => {
      setRequests((prev) =>
        prev.map((r) => {
          const picName = r.acceptedByDisplay || r.acceptedBy || actorName;
          return r.ticket === ticket
            ? {
                ...r,
                history: [
                  ...r.history,
                  {
                    at: new Date().toISOString(),
                    status: null,
                    actor: actorName,
                    role,
                    note,
                  },
                ],
                chat:
                  role === "gudang"
                    ? [...(r.chat ?? []), gudangChatMsg(`Catatan: ${note}`, picName)]
                    : r.chat,
              }
            : r;
        }),
      );
    },
    [role, actorName, gudangChatMsg],
  );

  const acceptRequest = useCallback<StoreValue["acceptRequest"]>((ticket, adminName) => {
    const now = new Date().toISOString();
    const admin = adminName.trim() || actorName;
    setRequests((prev) =>
      prev.map((r) =>
        r.ticket === ticket && !r.acceptedAt
          ? {
              ...r,
              acceptedAt: now,
              acceptedBy: actorName,
               acceptedByAccountId: currentAccount?.id,
              acceptedByDisplay: admin,
              history: [
                ...r.history,
                {
                  at: now,
                  status: null,
                  actor: admin,
                  role: "gudang" as Role,
                  note: `Request diterima Oleh Admin ${admin}`,
                },
              ],
              chat: [
                ...(r.chat ?? []),
                {
                  id: `${Date.now()}-accept`,
                  at: now,
                  role: "gudang" as Role,
                  actor: admin,
                  text: `On progres by ${admin}`,
                },
              ],
            }
          : r,
      ),
    );
  }, [actorName, currentAccount]);

  const appendMessage = useCallback<StoreValue["sendMessage"]>(
    (ticket, text, picName) => {
      const now = new Date().toISOString();
      setRequests((prev) =>
        prev.map((r) => r.ticket === ticket ? {
          ...r,
          chat: [...(r.chat ?? []), {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            at: now,
            role,
            actor: picName?.trim() || (role === "cs" ? r.agentName : r.acceptedByDisplay || r.acceptedBy) || actorName,
            text,
          }],
        } : r),
      );
    },
    [role, actorName],
  );

  const sendMessage = useCallback<StoreValue["sendMessage"]>((ticket, text, picName) => {
    if (!canSendManualChat(currentAccount?.position)) return;
    appendMessage(ticket, text, picName);
  }, [appendMessage, currentAccount?.position]);

  // Automatic work results remain available even when the submitting account cannot chat.
  const sendWorkUpdate = useCallback<StoreValue["sendWorkUpdate"]>((ticket, text, picName) => {
    if (!currentAccount) return;
    appendMessage(ticket, text, picName);
  }, [appendMessage, currentAccount]);

  const chatReadAt = useMemo(() => {
    const prefix = `${role}:`;
    const out: Record<string, string> = {};
    for (const [key, at] of Object.entries(readMap)) {
      if (key.startsWith(prefix)) out[key.slice(prefix.length)] = at;
    }
    return out;
  }, [readMap, role]);

  const markChatRead = useCallback(
    (ticket: string) => {
      const now = new Date().toISOString();
      setReadMap((prev) => ({ ...prev, [`${role}:${ticket}`]: now }));
    },
    [role],
  );

  const closeChat = useCallback((threadId: string) => {
    if (!canSendManualChat(currentAccount?.position)) return;
    const now = new Date().toISOString();
    setClosedMap((prev) => ({ ...prev, [threadId]: now }));
  }, [currentAccount?.position]);

  const reopenChat = useCallback((threadId: string) => {
    if (!canSendManualChat(currentAccount?.position)) return;
    setClosedMap((prev) => {
      const next = { ...prev };
      delete next[threadId];
      return next;
    });
    // Case yang sudah Selesai kembali ke Sedang Diproses saat chat dibuka lagi,
    // sampai Admin menyelesaikannya kembali.
    setRequests((prev) =>
      prev.map((r) =>
        r.ticket === threadId && r.status === "Selesai"
          ? {
              ...r,
              status: "Sedang Diproses" as const,
              history: [
                ...r.history,
                {
                  at: new Date().toISOString(),
                  status: "Sedang Diproses" as const,
                  actor: actorName,
                  role,
                  note: "Chat dibuka kembali — case diproses ulang",
                },
              ],
            }
          : r,
      ),
    );
  }, [currentAccount?.position, actorName, role]);

  const markGudangSeen = useCallback(() => {
    const now = new Date().toISOString();
    setGudangSeenAt(now);
    try {
      localStorage.setItem(GUDANG_SEEN_KEY, now);
    } catch {
      /* noop */
    }
  }, []);

  const deleteRequest = useCallback((ticket: string) => {
    setLocallyDeletedRequestIds(prev => prev.includes(ticket) ? prev : [...prev, ticket]);
    setRequests((prev) => prev.filter((r) => r.ticket !== ticket));
  }, []);

  const confirmRequestFollowUp = useCallback((ticket: string) => {
    if (!currentAccount || currentAccount.position === "Koordinator") return;
    setRequests(prev => prev.map(r => r.ticket === ticket ? confirmCustomerFollowUp(r, currentAccount) : r));
  }, [currentAccount]);

  const value = useMemo<StoreValue>(
    () => ({
      requests,
      deletedRequestIds,
      requestDeletionAudit,
      confirmRequestFollowUp,
      role,
      createRequest,
      findDuplicate,
      findByOrderNo,
      updateStatus,
      deleteRequest,
      saveTracking,
      applyJneUpdate,
      addNote,
      acceptRequest,
      sendMessage,
      sendWorkUpdate,
      chatReadAt,
      markChatRead,
      chatClosedAt: closedMap,
      closeChat,
      reopenChat,
      gudangSeenAt,
      markGudangSeen,
      accounts,
      accountsLoaded,
      currentAccount,
      actorName,
      addAccount,
      removeAccount,
      resetAccountPassword,
      updateAccountPosition,
      setCurrentAccountId,
      signIn,
      refreshAccounts,
    }),
    [
      requests,
      deletedRequestIds,
      requestDeletionAudit,
      confirmRequestFollowUp,
      role,
      createRequest,
      updateStatus,
      deleteRequest,
      saveTracking,
      applyJneUpdate,
      addNote,
      acceptRequest,
      sendMessage,
      sendWorkUpdate,
      chatReadAt,
      markChatRead,
      closedMap,
      closeChat,
      reopenChat,
      gudangSeenAt,
      markGudangSeen,
      accounts,
      accountsLoaded,
      currentAccount,
      actorName,
      addAccount,
      removeAccount,
      resetAccountPassword,
      updateAccountPosition,
      setCurrentAccountId,
      signIn,
      refreshAccounts,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
