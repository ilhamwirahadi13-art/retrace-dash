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
import { isFollowUpDispatched, routesToFollowUpDispatched } from "./follow-up-dispatched";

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
  "Light +",
  "Bright Now",
  "DSE Dermascalp Expert",
  "Earth Love Life",
] as const;

export const CASE_CATEGORIES = [
  "Gagal Alokasi",
  "Pending",
  "Pesanan dikonfirmasi",
  "Sudah Kirim",
  "Postponed tp Ready",
  "lost tracking",
  "Postponed",
  "perlu proses",
  "Dispatched",
  "In Dispatch",
  "In Checking",
  "In Picking",
  "Picked",
  "Sorted",
  "Checked",
  "Queued",
  "Dalam Proses",
  "Sudah Diprint",
  "Atur Pengiriman",
] as const;

export const TF_STATUSES = ["Done", "Cancel"] as const;
export const TF_PENDING_REASONS = ["Stok Kosong", "Postponed", "Pergantian GWP"] as const;

export type TfStatus = (typeof TF_STATUSES)[number];

/** Alur progress case: dari dibuat CS sampai selesai diproses Tim Operasional. */
export const TF_PROGRESS = [
  "Menunggu Diterima",
  "Diterima",
  "Sedang Diproses",
  "Selesai",
] as const;

export type TfProgress = (typeof TF_PROGRESS)[number];

export const TF_PROGRESS_LABEL: Record<TfProgress, string> = {
  "Menunggu Diterima": "Waiting",
  Diterima: "On Progress",
  "Sedang Diproses": "On Progress",
  Selesai: "Done",
};

export function tfProgressLabel(progress?: TfProgress | string): string {
  return (progress && TF_PROGRESS_LABEL[progress as TfProgress]) || "Waiting";
}

export function tfProgressClass(progress?: TfProgress | string): string {
  switch (progress as TfProgress) {
    case "Menunggu Diterima":
      return "bg-status-wait-soft text-status-wait";
    case "Diterima":
    case "Sedang Diproses":
      return "bg-status-process-soft text-status-process";
    case "Selesai":
      return "bg-status-done-soft text-status-done";
    default:
      return "bg-status-wait-soft text-status-wait";
  }
}

export const TF_STATUS_LABEL: Record<TfStatus, string> = {
  Done: "Done",
  Cancel: "Cancel",
};

export function tfStatusLabel(status?: TfStatus | TfProgress | string): string {
  if (!status) return "Waiting";
  if (status === "Done" || status === "Cancel") return status;
  return tfProgressLabel(status);
}

export function tfStatusClass(status?: TfStatus | TfProgress | string): string {
  if (status === "Done" || status === "Cancel") return "bg-status-done-soft text-status-done";
  return tfProgressClass(status);
}

export type TfMessage = {
  id: string;
  at: string;
  role: Role;
  actor: string;
  text: string;
};

export type TfCase = CustomerFollowUp & {
  id: string;
  workQueue?: "follow-up-dispatched" | undefined;
  createdByAccountId?: string | undefined;
  handledByAccountId?: string | undefined;
  createdAt: string;
  progress?: TfProgress | undefined;
  adminName?: string | undefined;
  adminDisplayName?: string | undefined;
  priority?: string | undefined;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  caseCategory: string;
  notes?: string | undefined;
  createdByName: string;
  // Jawaban Tim Operasional
  answeredAt?: string | undefined;
  answeredBy?: string | undefined;
  sku?: string | undefined;
  warehouseNotes?: string | undefined;
  status?: TfStatus | undefined;
  pendingReason?: string | undefined;
  chat: TfMessage[];
  /** Waktu chat dibuka lagi — case kembali Waiting sampai Admin Assigned lagi. */
  reopenedAt?: string | undefined;
};

export type NewTfCaseInput = {
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  priority?: string | undefined;
  caseCategory: string;
  notes?: string | undefined;
};

export type TfAnswerInput = {
  sku?: string | undefined;
  notes?: string | undefined;
  status?: TfStatus | undefined;
  pendingReason?: string | undefined;
};

type TfValue = {
  confirmTfFollowUp: (id: string) => void;
  cases: TfCase[];
  hydrated: boolean;
  ready: boolean;
  createCase: (input: NewTfCaseInput) => string;
  receiveTfCase: (item: TfCase) => void;
  answerCase: (id: string, input: TfAnswerInput) => void;
  sendTfMessage: (id: string, text: string) => void;
  /** Tim Operasional menerima case, wajib mencantumkan nama admin. */
  acceptTfCase: (id: string, adminName: string) => void;
  /** Ubah progress case (Sedang Diproses / Selesai) — otomatis masuk live chat. */
  setTfProgress: (id: string, progress: TfProgress) => void;
  /** Chat dibuka lagi pada case Selesai — progress kembali ke Sedang Diproses. */
  reopenTfCase: (id: string) => void;
  findTfByOrderNo: (orderNo: string) => TfCase | null;
  /** Hapus case permanen — hanya untuk Koordinator. */
  deleteTfCase: (id: string) => void;
};

const STORAGE_KEY = "taskforce-cases-v1";

const g = globalThis as typeof globalThis & {
  __taskForceContext?: React.Context<TfValue | null>;
};

const TfContext: React.Context<TfValue | null> = (g.__taskForceContext ??=
  createContext<TfValue | null>(null));

function makeId(existing: TfCase[], now: Date, agentName: string) {
  return makeTicketNo(
    agentName,
    "FU",
    now,
    existing.map((c) => c.id),
  );
}

export function TaskForceProvider({ children }: { children: ReactNode }) {
  const { role, actorName, currentAccount } = useStore();
  const [ordinaryCases, setCases] = useState<TfCase[]>([]);
  const [dispatchedCases, setDispatchedCases] = useState<TfCase[]>([]);
  const cases = useMemo(() => [...ordinaryCases, ...dispatchedCases], [ordinaryCases, dispatchedCases]);
  const casesRef = useRef<TfCase[]>([]);
  const serverRevision = useRef(0);
  const ordinaryRevision = useRef(0);
  const updateCases = useCallback<typeof setCases>((update) => {
    ordinaryRevision.current++;
    setCases(update);
  }, []);
  casesRef.current = cases;
  const [hydrated, setHydrated] = useState(false);
  const [ordinaryReady, setOrdinaryReady] = useState(false);
  const [dispatchedReady, setDispatchedReady] = useState(false);
  const ready = ordinaryReady && dispatchedReady;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setCases((JSON.parse(raw) as TfCase[]).filter(c => !isFollowUpDispatched(c)));
    } catch {
      /* abaikan data rusak */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ordinaryCases));
  }, [ordinaryCases, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const ordinary = (JSON.parse(e.newValue) as TfCase[]).filter(c => !isFollowUpDispatched(c));
        setCases(ordinary);
      } catch {
        /* abaikan */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useCloudSync("taskforce", ordinaryCases, setCases, hydrated, (c) => c.id, undefined, ordinaryRevision, setOrdinaryReady);
  useCloudSync("follow-up-dispatched", dispatchedCases, setDispatchedCases, hydrated, (c) => c.id, undefined, serverRevision, setDispatchedReady);

  const msg = useCallback(
    (text: string, msgRole: Role, picName: string): TfMessage => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      role: msgRole,
      actor: picName,
      text,
    }),
    [],
  );

  const createCase = useCallback<TfValue["createCase"]>(
    (input) => {
      if (routesToFollowUpDispatched(input.caseCategory)) throw new Error("Kirim case ini melalui Follow Up Dispatched.");
      const now = new Date();
      const id = makeId(casesRef.current, now, input.agentName || actorName);
      updateCases((prev) => {
        if (prev.some((c) => c.id === id)) return prev;
        const item: TfCase = {
          ...input,
          id,
          createdAt: now.toISOString(),
          createdByName: actorName,
          progress: "Menunggu Diterima",
          chat: [],
        };
        return [item, ...prev];
      });
      return id;
    },
    [actorName, updateCases],
  );

  const receiveTfCase = useCallback((item: TfCase) => {
    serverRevision.current++;
    setDispatchedCases((prev) => [item, ...prev.filter((c) => c.id !== item.id)]);
  }, []);

  const acceptTfCase = useCallback<TfValue["acceptTfCase"]>((id, adminName) => {
    const admin = adminName.trim() || actorName;
    updateCases((prev) =>
      prev.map((c) =>
        c.id === id && !isFollowUpDispatched(c) && !c.adminName
          ? {
              ...c,
              adminName: actorName,
              adminDisplayName: admin,
              progress: "Diterima" as TfProgress,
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
  }, [actorName, updateCases]);

  const setTfProgress = useCallback<TfValue["setTfProgress"]>((id, progress) => {
    updateCases((prev) =>
      prev.map((c) =>
        c.id === id && !isFollowUpDispatched(c)
          ? {
              ...c,
              progress,
              chat: [
                ...c.chat,
                {
                  id: `${Date.now()}-progress`,
                  at: new Date().toISOString(),
                  role: "gudang" as Role,
                  actor: c.adminDisplayName || c.adminName || "Tim Operasional",
                  text: `Status case diperbarui menjadi ${progress} — Last Update By ${c.adminDisplayName || c.adminName || "Tim Operasional"}`,
                },
              ],
            }
          : c,
      ),
    );
  }, [updateCases]);

  const reopenTfCase = useCallback<TfValue["reopenTfCase"]>((id) => {
    updateCases((prev) =>
      prev.map((c) =>
        c.id === id && !isFollowUpDispatched(c) && (c.progress === "Selesai" || c.answeredAt || c.status)
          ? {
              ...c,
              progress: "Menunggu Diterima" as TfProgress,
              adminName: undefined,
              adminDisplayName: undefined,
              answeredAt: undefined,
              answeredBy: undefined,
              status: undefined,
              reopenedAt: new Date().toISOString(),
            }
          : c,
      ),
    );
  }, [updateCases]);

  const findTfByOrderNo = useCallback<TfValue["findTfByOrderNo"]>(
    (orderNo) => {
      const key = orderNo.trim().toLowerCase();
      if (!key) return null;
      return cases.find((c) => c.orderNo.trim().toLowerCase() === key) ?? null;
    },
    [cases],
  );

  const answerCase = useCallback<TfValue["answerCase"]>(
    (id, input) => {
      const now = new Date().toISOString();
      updateCases((prev) =>
        prev.map((c) => {
          if (c.id !== id || isFollowUpDispatched(c)) return c;
          const by = c.adminDisplayName || c.adminName || actorName;
          if (!input.status && input.pendingReason) {
            const pText =
              `Jawaban Tim Operasional — Status: Pending (${input.pendingReason})` +
              (input.sku?.trim() ? ` | SKU: ${input.sku.trim()}` : "") +
              (input.notes?.trim() ? ` | Catatan: ${input.notes.trim()}` : "");
            return {
              ...c,
              sku: input.sku,
              warehouseNotes: input.notes,
              pendingReason: input.pendingReason,
              progress: "Sedang Diproses" as TfProgress,
              chat: [
                ...c.chat,
                { id: `${Date.now()}-pending`, at: now, role: "gudang" as Role, actor: by, text: `${pText} | Status case: Pending — Last Update By ${by}` },
              ],
            };
          }
          const text =
            `Jawaban Tim Operasional — Status: ${input.status}` +
            
            (input.sku?.trim() ? ` | SKU: ${input.sku.trim()}` : "") +
            (input.notes?.trim() ? ` | Catatan: ${input.notes.trim()}` : "");
          return {
            ...c,
            answeredAt: now,
            answeredBy: c.adminDisplayName || c.adminName || actorName,
            sku: input.sku,
            warehouseNotes: input.notes,
            status: input.status,
            pendingReason: undefined,
            progress: "Selesai" as TfProgress,
            chat: [
              ...c.chat,
              {
                id: `${Date.now()}-answer`,
                at: now,
                role: "gudang" as Role,
                actor: c.adminDisplayName || c.adminName || actorName,
                text: `${text} | Status case: Selesai — Last Update By ${c.adminDisplayName || c.adminName || actorName}`,
              },
            ],
          };
        }),
      );
    },
    [actorName, updateCases],
  );

  const sendTfMessage = useCallback<TfValue["sendTfMessage"]>(
    (id, text) => {
      if (!canSendManualChat(currentAccount?.position)) return;
      updateCases((prev) => prev.map((c) => (c.id === id && !isFollowUpDispatched(c) ? { ...c, chat: [...c.chat, msg(text, role, (role === "cs" ? c.agentName : c.adminDisplayName || c.adminName) || actorName)] } : c)));
    },
    [msg, role, actorName, currentAccount?.position, updateCases],
  );

  const deleteTfCase = useCallback((id: string) => {
    updateCases((prev) => prev.filter((c) => c.id !== id));
    serverRevision.current++;
    setDispatchedCases((prev) => prev.filter((c) => c.id !== id));
  }, [updateCases]);

  const confirmTfFollowUp = useCallback((id: string) => {
    if (!currentAccount || currentAccount.position === "Koordinator") return;
    updateCases(prev => prev.map(c => c.id === id && !isFollowUpDispatched(c) ? confirmCustomerFollowUp(c, currentAccount) : c));
  }, [currentAccount, updateCases]);

  const value = useMemo<TfValue>(
    () => ({
      cases,
      confirmTfFollowUp,
      hydrated,
      ready,
      createCase,
      receiveTfCase,
      answerCase,
      sendTfMessage,
      acceptTfCase,
      setTfProgress,
      reopenTfCase,
      findTfByOrderNo,
      deleteTfCase,
    }),
    [
      cases,
      confirmTfFollowUp,
      hydrated,
      ready,
      createCase,
      receiveTfCase,
      answerCase,
      sendTfMessage,
      acceptTfCase,
      setTfProgress,
      reopenTfCase,
      findTfByOrderNo,
      deleteTfCase,
    ],
  );

  return <TfContext.Provider value={value}>{children}</TfContext.Provider>;
}

export function useTaskForce() {
  const ctx = useContext(TfContext);
  if (!ctx) throw new Error("useTaskForce harus dipakai di dalam TaskForceProvider");
  return ctx;
}
