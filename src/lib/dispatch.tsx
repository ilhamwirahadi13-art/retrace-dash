import { useCloudSync } from "./cloud-sync";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "./store";
import { jneCompletionNeeded } from "./jne-completion";

export type JneUpdate = {
  receiverName: string;
  newAwb: string;
  ongkir: number;
  at: string; // ISO
  by: string;
  accountId?: string | undefined;
};

export type DispatchEntry = {
  ticket: string;
  pic: string; // pemilik akun yang submit
  accountId?: string | undefined; // akun yang melakukan submit
  trackingNo: string; // resi baru dari Tim Operasional
  status: "Done";
  submittedAt: string; // ISO — waktu submit ke Update JNE
  jne?: JneUpdate | undefined;
};

type DispatchValue = {
  entries: DispatchEntry[];
  entryOf: (ticket: string) => DispatchEntry | undefined;
  submitDispatch: (input: { ticket: string; trackingNo: string; pic: string }) => void;
  submitJne: (
    ticket: string,
    input: { receiverName: string; newAwb: string; ongkir: number; by?: string },
  ) => void;
};

const STORAGE_KEY = "dispatch-jne-v1";

const g = globalThis as typeof globalThis & {
  __dispatchContext?: React.Context<DispatchValue | null>;
};

const DispatchContext: React.Context<DispatchValue | null> = (g.__dispatchContext ??=
  createContext<DispatchValue | null>(null));

export function DispatchProvider({ children }: { children: ReactNode }) {
  const { actorName, currentAccount, requests, applyJneUpdate } = useStore();
  const [entries, setEntries] = useState<DispatchEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setEntries(JSON.parse(raw) as DispatchEntry[]);
    } catch {
      /* abaikan data rusak */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }, [entries, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        setEntries(JSON.parse(e.newValue) as DispatchEntry[]);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useCloudSync("dispatch", entries, setEntries, hydrated, (e) => e.ticket);

  // JNE work and request snapshots arrive independently. Repair a Delivered
  // snapshot even when the immediate completion was overwritten by an older pull.
  useEffect(() => {
    if (!hydrated) return;
    const byTicket = new Map(entries.map((entry) => [entry.ticket, entry]));
    for (const request of requests) {
      const entry = byTicket.get(request.ticket);
      if (!entry?.jne || !jneCompletionNeeded(request, entry)) continue;
      applyJneUpdate(request.ticket, entry.jne);
    }
  }, [hydrated, entries, requests, applyJneUpdate]);

  const entryOf = useCallback(
    (ticket: string) => entries.find((e) => e.ticket === ticket),
    [entries],
  );

  const submitDispatch = useCallback<DispatchValue["submitDispatch"]>((input) => {
    const now = new Date().toISOString();
    setEntries((prev) => {
      if (prev.some((e) => e.ticket === input.ticket)) return prev;
      const entry: DispatchEntry = {
        ticket: input.ticket,
        pic: input.pic,
        accountId: currentAccount?.id,
        trackingNo: input.trackingNo,
        status: "Done",
        submittedAt: now,
      };
      return [entry, ...prev];
    });
  }, [currentAccount?.id]);

  const submitJne = useCallback<DispatchValue["submitJne"]>(
    (ticket, input) => {
      const now = new Date().toISOString();
      setEntries((prev) =>
        prev.map((e) =>
          e.ticket === ticket
            ? { ...e, jne: { ...input, at: now, by: input.by?.trim() || actorName, accountId: currentAccount?.id } }
            : e,
        ),
      );
      // Kirim balik ke Customer Service pembuat request.
      applyJneUpdate(ticket, { ...input, by: input.by?.trim() || actorName });
    },
    [actorName, currentAccount?.id, applyJneUpdate],
  );

  const value = useMemo<DispatchValue>(
    () => ({ entries, entryOf, submitDispatch, submitJne }),
    [entries, entryOf, submitDispatch, submitJne],
  );

  return <DispatchContext.Provider value={value}>{children}</DispatchContext.Provider>;
}

export function useDispatchFlow() {
  const ctx = useContext(DispatchContext);
  if (!ctx) throw new Error("useDispatchFlow harus dipakai di dalam DispatchProvider");
  return ctx;
}
