import { useCloudSync } from "./cloud-sync";
import { confirmCustomerFollowUp, type CustomerFollowUp } from "./customer-follow-up";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "./store";
import { makeTicketNo } from "./ticket";
import type { Role } from "./types";
import { canSendManualChat } from "./chat-access";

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
  "Light +",
  "Bright Now",
  "DSE Dermascalp Expert",
  "Earth Love Life",
] as const;

export type HeronMessage = {
  id: string;
  at: string;
  role: Role;
  actor: string;
  text: string;
};

export type HeronCase = CustomerFollowUp & {
  id: string;
  createdAt: string;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  createdByName: string;
  adminName?: string | undefined;
  adminDisplayName?: string | undefined;
  priority?: string | undefined;
  issueType?: string | undefined;
  // Jawaban Tim Operasional
  answeredAt?: string | undefined;
  answeredBy?: string | undefined;
  heronLink?: string | undefined;
  cctvPath?: string | undefined;
  cctvName?: string | undefined;
  chat: HeronMessage[];
  reopenedAt?: string | undefined;
};

export const HERON_ISSUE_TYPES = ["Kurang", "Salah", "Rusak", "Hilang"] as const;

export type NewHeronCaseInput = {
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  priority?: string | undefined;
  issueType?: string | undefined;
};

export type HeronAnswerInput = {
  heronLink?: string | undefined;
  cctvPath?: string | undefined;
  cctvName?: string | undefined;
  /** Nama admin gudang yang menangani case — wajib. */
  adminName: string;
};

export type HeronDisplayStatus = "waiting" | "progress" | "done";

export function heronStatusOf(c: { answeredAt?: string | undefined; adminName?: string | undefined }): HeronDisplayStatus {
  if (c.answeredAt) return "done";
  if (c.adminName) return "progress";
  return "waiting";
}

export const HERON_STATUS_LABEL: Record<HeronDisplayStatus, string> = {
  waiting: "Waiting",
  progress: "On Progress",
  done: "Done",
};

export function heronStatusLabel(status: HeronDisplayStatus): string {
  return HERON_STATUS_LABEL[status];
}

export function heronStatusClass(status: HeronDisplayStatus): string {
  switch (status) {
    case "waiting":
      return "bg-status-wait-soft text-status-wait";
    case "progress":
      return "bg-status-process-soft text-status-process";
    case "done":
      return "bg-status-done-soft text-status-done";
  }
}

type HeronValue = {
  confirmHeronFollowUp: (id: string) => void;
  cases: HeronCase[];
  hydrated: boolean;
  createCase: (input: NewHeronCaseInput) => string;
  answerCase: (id: string, input: HeronAnswerInput) => void;
  sendHeronMessage: (id: string, text: string) => void;
  /** Tim Operasional menerima case, wajib mencantumkan nama admin. */
  acceptHeronCase: (id: string, adminName: string) => void;
  findHeronByOrderNo: (orderNo: string) => HeronCase | null;
  /** Chat dibuka lagi pada case Done — status kembali ke On Progress. */
  reopenHeronCase: (id: string) => void;
  /** Hapus case permanen — hanya untuk Koordinator. */
  deleteHeronCase: (id: string) => void;
};

const STORAGE_KEY = "heron-cases-v1";

const g = globalThis as typeof globalThis & {
  __heronContext?: React.Context<HeronValue | null>;
};

const HeronContext: React.Context<HeronValue | null> = (g.__heronContext ??=
  createContext<HeronValue | null>(null));

function makeId(existing: HeronCase[], now: Date, agentName: string) {
  return makeTicketNo(
    agentName,
    "HC",
    now,
    existing.map((c) => c.id),
  );
}

export function HeronProvider({ children }: { children: ReactNode }) {
  const { role, actorName, currentAccount } = useStore();
  const [cases, setCases] = useState<HeronCase[]>([]);
  const casesRef = useRef<HeronCase[]>([]);
  casesRef.current = cases;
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

  useCloudSync("heron", cases, setCases, hydrated, (c) => c.id);

  const msg = useCallback(
    (text: string, msgRole: Role, picName: string): HeronMessage => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      role: msgRole,
      actor: picName,
      text,
    }),
    [],
  );

  const createCase = useCallback<HeronValue["createCase"]>(
    (input) => {
      const now = new Date();
      const id = makeId(casesRef.current, now, input.agentName || actorName);
      setCases((prev) => {
        if (prev.some((c) => c.id === id)) return prev;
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

  const acceptHeronCase = useCallback<HeronValue["acceptHeronCase"]>((id, adminName) => {
    const admin = adminName.trim() || actorName;
    setCases((prev) =>
      prev.map((c) =>
        c.id === id && !c.adminName
          ? {
              ...c,
              adminName: actorName,
              adminDisplayName: admin,
              chat: [
                ...c.chat,
                {
                  id: `${Date.now()}-accept`,
                  at: new Date().toISOString(),
                  role: "gudang" as Role,
                  actor: admin,
                  text: `On progres by ${admin}`,
                },
              ],
            }
          : c,
      ),
    );
  }, [actorName]);

  const reopenHeronCase = useCallback<HeronValue["reopenHeronCase"]>((id) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === id && c.answeredAt
          ? {
              ...c,
              answeredAt: undefined,
              answeredBy: undefined,
              adminName: undefined,
              adminDisplayName: undefined,
              reopenedAt: new Date().toISOString(),
            }
          : c,
      ),
    );
  }, []);

  const answerCase = useCallback<HeronValue["answerCase"]>(
    (id, input) => {
      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const admin = input.adminName.trim();
          const text =
            `Operational Response oleh Admin ${admin}` +
            (input.heronLink?.trim() ? ` | History Heron: ${input.heronLink.trim()}` : "") +
            (input.cctvName ? ` | Video CCTV: ${input.cctvName}` : "") +
            ` — Last Update By ${admin}`;
          return {
            ...c,
            answeredAt: now,
            answeredBy: admin,
            heronLink: input.heronLink ?? c.heronLink,
            cctvPath: input.cctvPath ?? c.cctvPath,
            cctvName: input.cctvName ?? c.cctvName,
            chat: [
              ...c.chat,
              {
                id: `${Date.now()}-answer`,
                at: now,
                role: "gudang" as Role,
                actor: admin,
                text,
              },
            ],
          };
        }),
      );
    },
    [actorName, msg],
  );

  const sendHeronMessage = useCallback<HeronValue["sendHeronMessage"]>(
    (id, text) => {
      if (!canSendManualChat(currentAccount?.position)) return;
      setCases((prev) =>
        prev.map((c) => (c.id === id ? { ...c, chat: [...c.chat, msg(text, role, (role === "cs" ? c.agentName : c.adminDisplayName || c.adminName) || actorName)] } : c)),
      );
    },
    [msg, role, actorName, currentAccount?.position],
  );

  const findHeronByOrderNo = useCallback<HeronValue["findHeronByOrderNo"]>(
    (orderNo) => {
      const key = orderNo.trim().toLowerCase();
      if (!key) return null;
      return cases.find((c) => c.orderNo.trim().toLowerCase() === key) ?? null;
    },
    [cases],
  );

  const deleteHeronCase = useCallback((id: string) => {
    setCases((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const confirmHeronFollowUp = useCallback((id: string) => {
    if (!currentAccount || currentAccount.position === "Koordinator") return;
    setCases(prev => prev.map(c => c.id === id ? confirmCustomerFollowUp(c, currentAccount) : c));
  }, [currentAccount]);

  const value = useMemo<HeronValue>(
    () => ({ cases, confirmHeronFollowUp, hydrated, createCase, answerCase, sendHeronMessage, acceptHeronCase, findHeronByOrderNo, reopenHeronCase, deleteHeronCase }),
    [cases, confirmHeronFollowUp, hydrated, createCase, answerCase, sendHeronMessage, acceptHeronCase, findHeronByOrderNo, reopenHeronCase, deleteHeronCase],
  );

  return <HeronContext.Provider value={value}>{children}</HeronContext.Provider>;
}

export function useHeron() {
  const ctx = useContext(HeronContext);
  if (!ctx) throw new Error("useHeron harus dipakai di dalam HeronProvider");
  return ctx;
}
