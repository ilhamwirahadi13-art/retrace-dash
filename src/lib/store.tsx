import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { seedRequests } from "./dummy";
import { ACTOR, type ReshipRequest, type Role, type Status } from "./types";

const STORAGE_KEY = "reship-requests-v1";
const ROLE_KEY = "reship-role-v1";

type NewRequestInput = {
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  reason: string;
  note?: string;
};

type StoreValue = {
  requests: ReshipRequest[];
  role: Role;
  setRole: (role: Role) => void;
  createRequest: (input: NewRequestInput) => string;
  updateStatus: (
    ticket: string,
    status: Status,
    opts?: { note?: string; trackingNo?: string },
  ) => void;
  saveTracking: (ticket: string, trackingNo: string) => void;
  addNote: (ticket: string, note: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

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

  const value = useMemo(
    () => ({ requests, role, setRole, createRequest, updateStatus, saveTracking, addNote }),
    [requests, role, setRole, createRequest, updateStatus, saveTracking, addNote],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore harus dipakai di dalam StoreProvider");
  return ctx;
}
