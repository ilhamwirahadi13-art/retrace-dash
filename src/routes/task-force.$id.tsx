import { createFileRoute, Link } from "@tanstack/react-router";
import livechatLogo from "@/assets/livechat-logo.webp";
import { ArrowLeft, Loader2, Send, Warehouse } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { DeleteCaseButton } from "@/components/DeleteCaseButton";
import { EditCaseButton } from "@/components/EditCaseButton";
import { ProcessBadge } from "@/components/ProcessBadge";
import { ReopenChatButton } from "@/components/ReopenChatButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { canViewCase, canViewCaseDetail, canWorkCase, isCoordinator } from "@/lib/access";
import { followUpDispatchedChatRole, isExternalWorkAccount } from "@/lib/chat-access";
import { CaseLocked } from "@/components/CaseLocked";
import { TF_STATUSES, TF_PENDING_REASONS, tfStatusLabel, useTaskForce } from "@/lib/taskforce";
import { cn } from "@/lib/utils";
import { SlaBadge } from "@/lib/sla";
import { canOpenFollowUpDispatched, canOpenTaskForceList, canWorkFollowUpDispatched, DISPATCHED_CHAT_MAX_LENGTH, DISPATCHED_PENDING_REASONS, FOLLOW_UP_DISPATCHED, isFollowUpDispatched, taskForceWorkPosition } from "@/lib/follow-up-dispatched";
import { useDispatchedWork } from "@/lib/use-dispatched-work";

export const Route = createFileRoute("/task-force/$id")({
  validateSearch: (search: Record<string, unknown>): { antrean?: typeof FOLLOW_UP_DISPATCHED } =>
    search["antrean"] === FOLLOW_UP_DISPATCHED ? { antrean: FOLLOW_UP_DISPATCHED } : {},
  head: () => ({
    meta: [
      { title: "Detail Task Force Follow Up Case" },
      {
        name: "description",
        content:
          "Detail case follow up: data dari Customer Service, jawaban Tim Operasional, dan live chat koordinasi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Detail Task Force Follow Up Case" },
      {
        property: "og:description",
        content: "Lihat data case, jawaban Tim Operasional, dan percakapan live chat.",
      },
    ],
  }),
  component: CaseDetail,
});

function Row({ label, value }: { label: string; value?: string | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-medium">{value?.trim() ? value : "-"}</p>
    </div>
  );
}

function CaseDetail() {
  const { id } = Route.useParams();
  const { antrean } = Route.useSearch();
  const { cases, ready, answerCase, sendTfMessage, acceptTfCase, setTfProgress, reopenTfCase, deleteTfCase } =
    useTaskForce();
  const { saveDispatched, saving } = useDispatchedWork();
  const { role, actorName, currentAccount, chatClosedAt } = useStore();
  const item = cases.find((c) => c.id === id);

  const [sku, setSku] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<string>("");
  const [pendingReason, setPendingReason] = useState<string>("");
  const [draft, setDraft] = useState({ id, text: "" });
  const text = draft.id === id ? draft.text : "";
  const endRef = useRef<HTMLDivElement>(null);
  const chatLen = item?.chat.length ?? 0;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [chatLen]);

  if (!ready) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
        <Loader2 className="size-4 animate-spin" />
        Memuat data case...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Case {id} tidak ditemukan.</p>
        <Button asChild variant="outline">
          <Link to="/task-force">Kembali ke Daftar Case</Link>
        </Button>
      </div>
    );
  }

  const owner = { createdByName: item.createdByName, handledBy: item.adminName };
  const access = { role, actorName, position: currentAccount?.position };
  const dispatchedFollowUp = isFollowUpDispatched(item);
  if (!canViewCaseDetail(currentAccount?.position)) {
    return <CaseLocked caseLabel={item.id} backTo="/login" />;
  }
  if (!dispatchedFollowUp && !canOpenTaskForceList(currentAccount?.position)) {
    return <CaseLocked caseLabel={item.id} backTo="/" />;
  }
  const monitoringOnly = isCoordinator(currentAccount?.position) || !canViewCase(owner, access) || !canWorkCase(owner, access);
  const isDone = item.status === "Done" || item.status === "Cancel" || item.progress === "Selesai";
  const canWorkDispatched = dispatchedFollowUp && canWorkFollowUpDispatched(currentAccount?.position) && !isDone;
  const canRespond = dispatchedFollowUp
    ? canWorkDispatched && !!currentAccount && item.handledByAccountId === currentAccount.id
    : currentAccount?.position === "Admin Fulfillment" && !!item.adminName && !monitoringOnly && !isDone;
  const caseChatRole = dispatchedFollowUp ? followUpDispatchedChatRole(item, currentAccount) : undefined;
  const canManageChat = dispatchedFollowUp ? !!caseChatRole : !monitoringOnly;
  const chatClosed = !dispatchedFollowUp && !!chatClosedAt[item.id];
  const showChat = !!caseChatRole || !isExternalWorkAccount(currentAccount?.position);
  const responseTeam = dispatchedFollowUp ? "tim Dispatched" : "Tim Operasional";
  const backTo = antrean === FOLLOW_UP_DISPATCHED && dispatchedFollowUp && canOpenFollowUpDispatched(currentAccount?.position) ? "/follow-up-dispatched" : "/task-force";

  const submitAnswer = async () => {
    if (!canRespond || saving) return;
    if (!status && !pendingReason) {
      toast.error("Pilih Status atau Status Pending");
      return;
    }
    if (!item.adminName) {
      toast.error("Terima case dulu dan cantumkan nama admin");
      return;
    }
    const finalStatus = TF_STATUSES.find((value) => value === status);
    if (dispatchedFollowUp) {
      const pending = DISPATCHED_PENDING_REASONS.find((value) => value === pendingReason);
      if (!await saveDispatched(id, { kind: "answer", notes, status: finalStatus, pendingReason: pending })) return;
    } else {
      answerCase(item.id, { sku, notes, status: finalStatus, pendingReason });
    }
    setPendingReason("");
    setSku("");
    setNotes("");
    setStatus("");
    toast.success(status ? `Jawaban ${responseTeam} terkirim` : "Case ditandai Pending");
  };

  const submitChat = async () => {
    if (!canManageChat || chatClosed || saving) return;
    const value = text.trim();
    if (!value) return;
    if (dispatchedFollowUp) {
      if (!await saveDispatched(id, { kind: "chat", text: value })) return;
    } else {
      sendTfMessage(item.id, value);
    }
    setDraft(previous => previous.id === id ? { id, text: "" } : previous);
  };

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to={backTo}>
          <ArrowLeft className="size-4" />
          Kembali ke Daftar Case
        </Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Case {item.id}</h1>
          {dispatchedFollowUp && <p className="text-sm font-medium text-status-process">Follow Up Dispatched</p>}
          <p className="text-sm text-muted-foreground">
            Dibuat {formatDateTime(item.createdAt)} oleh {item.agentName || item.createdByName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ProcessBadge
            kind="tf-status"
            status={item.status ?? item.progress ?? "Menunggu Diterima"}
            className="px-3 py-1"
          />
          {item.pendingReason && (
            <span className="rounded-full border border-status-wait/40 bg-status-wait-soft px-3 py-1 text-xs font-medium text-status-wait">
              Pending: {item.pendingReason}
            </span>
          )}
          <SlaBadge createdAt={item.createdAt} doneAt={item.answeredAt} priority={item.priority} status={dispatchedFollowUp ? "Dispatched" : undefined} />
          {canWorkDispatched && !item.handledByAccountId && (
            <AcceptAdminDialog ticket={item.id} dispatched onAccept={(assigneeName) => saveDispatched(id, { kind: "assign", assigneeName })} />
          )}
          {!dispatchedFollowUp && currentAccount?.position === "Admin Fulfillment" && !item.adminName && !monitoringOnly && !isDone && (
            <AcceptAdminDialog
              ticket={item.id}
              onAccept={(admin) => acceptTfCase(item.id, admin)}
            />
          )}
          <DeleteCaseButton collection={dispatchedFollowUp ? FOLLOW_UP_DISPATCHED : "taskforce"} caseLabel={item.id} onDelete={() => deleteTfCase(item.id)} />
          <EditCaseButton collection={dispatchedFollowUp ? FOLLOW_UP_DISPATCHED : "taskforce"} caseId={item.id} record={item} />
          {canRespond && item.progress === "Diterima" && (
            <Button size="sm" variant="outline" disabled={saving} onClick={() => {
              if (dispatchedFollowUp) void saveDispatched(id, { kind: "start" });
              else setTfProgress(item.id, "Sedang Diproses");
            }}>
              Mulai Proses
            </Button>
          )}
        </div>
      </div>

      <section className="grid gap-4 rounded-xl border border-border bg-background p-5 sm:grid-cols-3">
        <Row label="No. Order" value={item.orderNo} />
        <Row label="Marketplace" value={item.marketplace} />
        <Row label="Brand" value={item.brand} />
        <Row label="Priority" value={item.priority || "Medium"} />
        <Row label="Kategori Case" value={item.caseCategory} />
        <Row label="Tim Pengerjaan" value={taskForceWorkPosition(item)} />
        <Row label="Notes CS" value={item.notes} />
        <Row label="Tanggal Request" value={formatDateTime(item.createdAt)} />
        <Row label={dispatchedFollowUp ? "Petugas Dispatched" : "Admin"} value={dispatchedFollowUp ? item.adminDisplayName || item.adminName : item.adminName} />
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-background p-5">
        <div className="flex items-center gap-2 text-brand">
          <Warehouse className="size-5" />
          <h2 className="text-base font-semibold text-foreground">{dispatchedFollowUp ? "Jawaban Dispatched" : "Operasional Response"}</h2>
        </div>

        {(item.answeredAt || (dispatchedFollowUp && item.pendingReason)) && (
          <div className="grid gap-4 rounded-lg bg-muted/40 p-4 sm:grid-cols-3">
            {!dispatchedFollowUp && <Row label="SKU" value={item.sku} />}
            <Row label={dispatchedFollowUp ? "Catatan Dispatched" : "Notes Gudang"} value={item.warehouseNotes} />
            <Row
              label="Status"
              value={item.pendingReason ? `Pending: ${item.pendingReason}` : tfStatusLabel(item.status)}
            />
            {item.answeredAt && <Row
              label="Dijawab"
              value={`${formatDateTime(item.answeredAt)} — ${item.answeredBy ?? "-"}`}
            />}
          </div>
        )}

        {canRespond ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              {!dispatchedFollowUp && (
                <div>
                  <Label htmlFor="sku">SKU (opsional)</Label>
                  <Input
                    id="sku"
                    className="mt-1.5"
                    placeholder="SKU-001"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                  />
                </div>
              )}
              <div>
                <Label>Status (Done/Cancel)</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger aria-label="Status (Done/Cancel)" className="mt-1.5 w-full">
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    {TF_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status Pending (opsional)</Label>
                <Select value={pendingReason || "none"} onValueChange={(v) => setPendingReason(v === "none" ? "" : v)}>
                  <SelectTrigger aria-label="Status Pending" className="mt-1.5 w-full">
                    <SelectValue placeholder="Pilih status pending" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tidak ada</SelectItem>
                    {(dispatchedFollowUp ? DISPATCHED_PENDING_REASONS : TF_PENDING_REASONS).map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="whNotes">Notes (opsional)</Label>
              <Textarea
                id="whNotes"
                rows={3}
                className="mt-1.5"
                placeholder={`Keterangan dari ${responseTeam}`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button onClick={submitAnswer} disabled={saving}>{saving ? "Menyimpan…" : "Submit Attachment"}</Button>
            </div>
          </div>
        ) : (
          !item.answeredAt && !item.pendingReason && (
            <p className="text-sm text-muted-foreground">
              Menunggu jawaban dari {responseTeam} untuk case ini.
            </p>
          )
        )}
      </section>

      {showChat && <section className="flex max-w-2xl flex-col rounded-xl border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src={livechatLogo} alt="Provio Live Chat" className="size-10 rounded-full border border-border bg-white object-contain p-0.5" />
            <div>
              <h2 className="text-sm font-semibold">Live Chat</h2>
              <p className="text-xs text-muted-foreground">Case {item.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canManageChat && !dispatchedFollowUp && <ReopenChatButton threadId={item.id} send={sendTfMessage} onReopen={reopenTfCase} />}
            {(!dispatchedFollowUp || caseChatRole) && <span className="flex items-center gap-1.5 break-words text-xs text-muted-foreground">
              <span className="size-2 rounded-full bg-status-done" />
                Anda sebagai {((caseChatRole ?? role) === "cs" ? item.agentName : item.adminDisplayName || item.adminName) || actorName}
            </span>}
          </div>
        </div>

        <div className="flex h-80 flex-col gap-3 overflow-y-auto bg-muted/30 px-4 py-4">
          {item.chat.length === 0 && (
            <p className="m-auto text-sm text-muted-foreground">
              Belum ada percakapan. Mulai koordinasi di sini.
            </p>
          )}
          {item.chat.map((m) => {
            const mine = m.role === (caseChatRole ?? role);
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className="max-w-[80%]">
                  <div
                    className={cn(
                      "break-words rounded-2xl px-3.5 py-2 text-sm",
                      mine
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : "rounded-bl-sm border border-border bg-background",
                    )}
                  >
                    {m.text}
                  </div>
                  <p
                    className={cn(
                      "mt-1 text-[11px] text-muted-foreground",
                      mine ? "text-right" : "text-left",
                    )}
                  >
                    {m.actor} — {formatDateTime(m.at)}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {!canManageChat ? (
          <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
            Percakapan hanya dapat dilihat oleh akun ini.
          </div>
        ) : chatClosed ? (
          <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
            Percakapan ini sudah ditutup. Klik <span className="font-semibold text-foreground">Buka Lagi</span>{" "}
            di atas untuk bisa mengirim pesan kembali.
          </div>
        ) : (
          <div className="flex items-center gap-2 border-t border-border px-3 py-3">
            <Input
              value={text}
              placeholder="Tulis pesan..."
              aria-label="Tulis pesan"
              maxLength={dispatchedFollowUp ? DISPATCHED_CHAT_MAX_LENGTH : undefined}
              disabled={saving}
              onChange={(e) => setDraft({ id, text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void submitChat();
                }
              }}
            />
            <Button onClick={submitChat} disabled={saving || !text.trim()}>
              <Send className="size-4" />
              Kirim
            </Button>
          </div>
        )}
      </section>}
    </div>
  );
}
