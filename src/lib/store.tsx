import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { seedRequests } from "./dummy";
import { ACTOR, type ChatMessage, type ReshipRequest, type Role } from "./types";
import { StoreContext, type NewRequestInput, type StoreValue } from "./store-context";

export { useStore } from "./store-context";

const STORAGE_KEY = "reship-requests-v1";
const ROLE_KEY = "reship-role-v1";

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

function makeTicket(existing: ReshipRequest[], now: Date) {
  const key = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const count = existing.filter((r) => r.ticket.startsWith(`RU-${key}-`)).length;
  return `RU-${key}-${pad(count + 1, 3)}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [requests, setRequests] = useState<ReshipRequest[]>(() => seedRequests());
  const [role, setRoleState] = useState<Role>("cs");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRequests(JSON.parse(raw) as ReshipRequest[]);
      const savedRole = localStorage.getItem(ROLE_KEY);
      if (savedRole === "cs" || savedRole === "gudang") setRoleState(savedRole);
    } catch {
      /* abaikan data rusak */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  }, [requests, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        setRequests(JSON.parse(e.newValue) as ReshipRequest[]);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    try {
      localStorage.setItem(ROLE_KEY, next);
    } catch {
      /* noop */
    }
  }, []);

  const createRequest = useCallback((input: NewRequestInput) => {
    const now = new Date();
    let ticket = "";
    setRequests((prev) => {
      ticket = makeTicket(prev, now);
      const item: ReshipRequest = {
        ...input,
        ticket,
        createdAt: now.toISOString(),
        status: "Menunggu Diproses",
        history: [
          {
            at: now.toISOString(),
            status: "Menunggu Diproses",
            actor: ACTOR.cs,
            role: "cs",
            note: "Request dibuat oleh CS",
          },
        ],
      };
      return [item, ...prev];
    });
    return ticket;
  }, []);

  const updateStatus = useCallback<StoreValue["updateStatus"]>(
    (ticket, status, opts) => {
      setRequests((prev) =>
        prev.map((r) =>
          r.ticket === ticket
            ? {
                ...r,
                status,
                trackingNo: opts?.trackingNo ?? r.trackingNo,
                issueReason: status === "Kendala" ? opts?.note : r.issueReason,
                history: [
                  ...r.history,
                  {
                    at: new Date().toISOString(),
                    status,
                    actor: ACTOR[role],
                    role,
                    note: opts?.note,
                  },
                ],
              }
            : r,
        ),
      );
    },
    [role],
  );

  const saveTracking = useCallback<StoreValue["saveTracking"]>(
    (ticket, trackingNo) => {
      setRequests((prev) =>
        prev.map((r) =>
          r.ticket === ticket
            ? {
                ...r,
                trackingNo,
                history: [
                  ...r.history,
                  {
                    at: new Date().toISOString(),
                    status: null,
                    actor: ACTOR[role],
                    role,
                    note: `Nomor resi pengiriman ulang disimpan: ${trackingNo}`,
                  },
                ],
              }
            : r,
        ),
      );
    },
    [role],
  );

  const addNote = useCallback<StoreValue["addNote"]>(
    (ticket, note) => {
      setRequests((prev) =>
        prev.map((r) =>
          r.ticket === ticket
            ? {
                ...r,
                history: [
                  ...r.history,
                  {
                    at: new Date().toISOString(),
                    status: null,
                    actor: ACTOR[role],
                    role,
                    note,
                  },
                ],
              }
            : r,
        ),
      );
    },
    [role],
  );

  const acceptRequest = useCallback<StoreValue["acceptRequest"]>((ticket) => {
    const now = new Date().toISOString();
    setRequests((prev) =>
      prev.map((r) =>
        r.ticket === ticket && !r.acceptedAt
          ? {
              ...r,
              acceptedAt: now,
              acceptedBy: ACTOR.gudang,
              history: [
                ...r.history,
                {
                  at: now,
                  status: null,
                  actor: ACTOR.gudang,
                  role: "gudang" as Role,
                  note: "Request diterima Tim Gudang",
                },
              ],
              chat: [
                ...(r.chat ?? []),
                {
                  id: `${Date.now()}-accept`,
                  at: now,
                  role: "gudang" as Role,
                  actor: ACTOR.gudang,
                  text: "Request sudah kami terima dan akan segera diproses.",
                },
              ],
            }
          : r,
      ),
    );
  }, []);

  const sendMessage = useCallback<StoreValue["sendMessage"]>(
    (ticket, text) => {
      const now = new Date().toISOString();
      const msg: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        at: now,
        role,
        actor: ACTOR[role],
        text,
      };
      setRequests((prev) =>
        prev.map((r) => (r.ticket === ticket ? { ...r, chat: [...(r.chat ?? []), msg] } : r)),
      );
    },
    [role],
  );

  const value = useMemo(
    () => ({
      requests,
      role,
      setRole,
      createRequest,
      updateStatus,
      saveTracking,
      addNote,
      acceptRequest,
      sendMessage,
    }),
    [
      requests,
      role,
      setRole,
      createRequest,
      updateStatus,
      saveTracking,
      addNote,
      acceptRequest,
      sendMessage,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

