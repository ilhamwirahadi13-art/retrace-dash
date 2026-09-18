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
import type { Role } from "./types";

export const MARKETPLACES = ["Shopee", "Lazada", "TikTok", "Tokopedia"] as const;

export const BRANDS = [
  "Wardah",
  "Make Over",
  "Emina",
  "Kahf",
  "Biodef",
  "Putri",
  "Instaperfect",
  "OMG!",
  "Crystallure",
  "Labore",
  "Tavi",
  "Beyondly",
] as const;

export const CASE_CATEGORIES = [
  "queued",
  "sorted",
  "in picking",
  "picked",
  "in checking",
  "Checked",
  "In Dispatched",
  "Dispatched",
  "Postponed",
] as const;

export const TF_STATUSES = ["Done", "Kirim"] as const;

export type TfStatus = (typeof TF_STATUSES)[number];

/** Alur progress case: dari dibuat CS sampai selesai diproses Tim Gudang. */
export const TF_PROGRESS = [
  "Menunggu Diterima",
  "Diterima",
  "Sedang Diproses",
  "Selesai",
] as const;

export type TfProgress = (typeof TF_PROGRESS)[number];

export type TfMessage = {
  id: string;
  at: string;
  role: Role;
  actor: string;
  text: string;
};

export type TfCase = {
  id: string;
  createdAt: string;
  progress?: TfProgress | undefined;
  adminName?: string | undefined;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  caseCategory: string;
  notes?: string | undefined;
  createdByName: string;
  // Jawaban Tim Gudang
  answeredAt?: string | undefined;
  answeredBy?: string | undefined;
  sku?: string | undefined;
  warehouseNotes?: string | undefined;
  status?: TfStatus | undefined;
  chat: TfMessage[];
};

export type NewTfCaseInput = {
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  caseCategory: string;
  notes?: string | undefined;
};

export type TfAnswerInput = {
  sku?: string | undefined;
  notes?: string | undefined;
  status: TfStatus;
};

type TfValue = {
  cases: TfCase[];
  createCase: (input: NewTfCaseInput) => string;
  answerCase: (id: string, input: TfAnswerInput) => void;
  sendTfMessage: (id: string, text: string) => void;
  /** Tim Gudang menerima case, wajib mencantumkan nama admin. */
  acceptTfCase: (id: string, adminName: string) => void;
  /** Ubah progress case (Sedang Diproses / Selesai) — otomatis masuk live chat. */
  setTfProgress: (id: string, progress: TfProgress) => void;
  findTfByOrderNo: (orderNo: string) => TfCase | null;
};

const STORAGE_KEY = "taskforce-cases-v1";

const g = globalThis as typeof globalThis & {
  __taskForceContext?: React.Context<TfValue | null>;
};

const TfContext: React.Context<TfValue | null> = (g.__taskForceContext ??=
  createContext<TfValue | null>(null));

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

function makeId(existing: TfCase[], now: Date) {
  const key = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const count = existing.filter((c) => c.id.startsWith(`TF-${key}-`)).length;
  return `TF-${key}-${pad(count + 1, 3)}`;
}

export function TaskForceProvider({ children }: { children: ReactNode }) {
  const { role, actorName } = useStore();
  const [cases, setCases] = useState<TfCase[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCases(JSON.parse(raw) as TfCase[]);
    } catch {
      /* abaikan data rusak */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
  }, [cases, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        setCases(JSON.parse(e.newValue) as TfCase[]);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const msg = useCallback(
    (text: string, msgRole: Role): TfMessage => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      role: msgRole,
      actor: actorName,
      text,
    }),
    [actorName],
  );

  const createCase = useCallback<TfValue["createCase"]>(
    (input) => {
      const now = new Date();
      let id = "";
      setCases((prev) => {
        id = makeId(prev, now);
        const item: TfCase = {
          ...input,
          id,
          createdAt: now.toISOString(),
          createdByName: actorName,
          chat: [],
        };
        return [item, ...prev];
      });
      return id;
    },
    [actorName],
  );

  const answerCase = useCallback<TfValue["answerCase"]>(
    (id, input) => {
      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const text =
            `Jawaban Tim Gudang — Status: ${input.status}` +
            (input.sku?.trim() ? ` | SKU: ${input.sku.trim()}` : "") +
            (input.notes?.trim() ? ` | Catatan: ${input.notes.trim()}` : "");
          return {
            ...c,
            answeredAt: now,
            answeredBy: actorName,
            sku: input.sku,
            warehouseNotes: input.notes,
            status: input.status,
            chat: [...c.chat, msg(text, "gudang")],
          };
        }),
      );
    },
    [actorName, msg],
  );

  const sendTfMessage = useCallback<TfValue["sendTfMessage"]>(
    (id, text) => {
      setCases((prev) => prev.map((c) => (c.id === id ? { ...c, chat: [...c.chat, msg(text, role)] } : c)));
    },
    [msg, role],
  );

  const value = useMemo<TfValue>(
    () => ({ cases, createCase, answerCase, sendTfMessage }),
    [cases, createCase, answerCase, sendTfMessage],
  );

  return <TfContext.Provider value={value}>{children}</TfContext.Provider>;
}

export function useTaskForce() {
  const ctx = useContext(TfContext);
  if (!ctx) throw new Error("useTaskForce harus dipakai di dalam TaskForceProvider");
  return ctx;
}
