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
import { makeTicketNo } from "./ticket";
import type { Role } from "./types";

export const HERON_MARKETPLACES = ["Shopee", "Lazada", "TikTok", "Tokopedia"] as const;

export const HERON_BRANDS = [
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

export type HeronMessage = {
  id: string;
  at: string;
  role: Role;
  actor: string;
  text: string;
};

export type HeronCase = {
  id: string;
  createdAt: string;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  createdByName: string;
  // Jawaban Tim Gudang
  answeredAt?: string | undefined;
  answeredBy?: string | undefined;
  heronLink?: string | undefined;
  cctvPath?: string | undefined;
  cctvName?: string | undefined;
  chat: HeronMessage[];
};

export type NewHeronCaseInput = {
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
};

export type HeronAnswerInput = {
  heronLink?: string | undefined;
  cctvPath?: string | undefined;
  cctvName?: string | undefined;
};

type HeronValue = {
  cases: HeronCase[];
  createCase: (input: NewHeronCaseInput) => string;
  answerCase: (id: string, input: HeronAnswerInput) => void;
  sendHeronMessage: (id: string, text: string) => void;
};

const STORAGE_KEY = "heron-cases-v1";

const g = globalThis as typeof globalThis & {
  __heronContext?: React.Context<HeronValue | null>;
};

const HeronContext: React.Context<HeronValue | null> = (g.__heronContext ??=
  createContext<HeronValue | null>(null));

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

function makeId(existing: HeronCase[], now: Date) {
  const key = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const count = existing.filter((c) => c.id.startsWith(`HC-${key}-`)).length;
  return `HC-${key}-${pad(count + 1, 3)}`;
}

export function HeronProvider({ children }: { children: ReactNode }) {
  const { role, actorName } = useStore();
  const [cases, setCases] = useState<HeronCase[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCases(JSON.parse(raw) as HeronCase[]);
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
        setCases(JSON.parse(e.newValue) as HeronCase[]);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const msg = useCallback(
    (text: string, msgRole: Role): HeronMessage => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      role: msgRole,
      actor: actorName,
      text,
    }),
    [actorName],
  );

  const createCase = useCallback<HeronValue["createCase"]>(
    (input) => {
      const now = new Date();
      let id = "";
      setCases((prev) => {
        id = makeId(prev, now);
        const item: HeronCase = {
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

  const answerCase = useCallback<HeronValue["answerCase"]>(
    (id, input) => {
      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const text =
            "Jawaban Tim Gudang" +
            (input.heronLink?.trim() ? ` | History Heron: ${input.heronLink.trim()}` : "") +
            (input.cctvName ? ` | Video CCTV: ${input.cctvName}` : "");
          return {
            ...c,
            answeredAt: now,
            answeredBy: actorName,
            heronLink: input.heronLink ?? c.heronLink,
            cctvPath: input.cctvPath ?? c.cctvPath,
            cctvName: input.cctvName ?? c.cctvName,
            chat: [...c.chat, msg(text, "gudang")],
          };
        }),
      );
    },
    [actorName, msg],
  );

  const sendHeronMessage = useCallback<HeronValue["sendHeronMessage"]>(
    (id, text) => {
      setCases((prev) =>
        prev.map((c) => (c.id === id ? { ...c, chat: [...c.chat, msg(text, role)] } : c)),
      );
    },
    [msg, role],
  );

  const value = useMemo<HeronValue>(
    () => ({ cases, createCase, answerCase, sendHeronMessage }),
    [cases, createCase, answerCase, sendHeronMessage],
  );

  return <HeronContext.Provider value={value}>{children}</HeronContext.Provider>;
}

export function useHeron() {
  const ctx = useContext(HeronContext);
  if (!ctx) throw new Error("useHeron harus dipakai di dalam HeronProvider");
  return ctx;
}
