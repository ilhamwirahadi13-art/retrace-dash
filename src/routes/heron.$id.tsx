import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import livechatLogo from "@/assets/livechat-logo.webp";
import { ArrowLeft, ExternalLink, Loader2, Send, Upload, Warehouse } from "lucide-react";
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
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { canViewCase, canViewCaseDetail, canWorkCase, isCoordinator } from "@/lib/access";
import { isExternalWorkAccount } from "@/lib/chat-access";
import { CaseLocked } from "@/components/CaseLocked";
import { heronStatusOf, useHeron } from "@/lib/heron";
import { cn } from "@/lib/utils";
import { SlaBadge } from "@/lib/sla";
import { cctvUploadError, uploadCctvVideo, validateCctvSize } from "@/lib/cctv-upload";
import { backupSavedCctv } from "@/lib/cctv-backup-transfer";

export const Route = createFileRoute("/heron/$id")({
  head: () => ({
    meta: [
      { title: "Detail Case Heron & CCTV" },
      {
        name: "description",
        content:
          "Detail follow up case Heron & CCTV: data Customer Service, history Heron, rekaman CCTV, dan live chat.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Detail Case Heron & CCTV" },
      {
        property: "og:description",
        content: "Lihat data case, hasil penelusuran Tim Operasional, dan percakapan live chat.",
      },
    ],
  }),
  component: HeronDetail,
});


function Row({ label, value }: { label: string; value?: string | undefined }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium break-words">{value?.trim() ? value : "-"}</p>
    </div>
  );
}

function HeronDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const { cases, hydrated, answerCase, sendHeronMessage, acceptHeronCase, reopenHeronCase, deleteHeronCase } =
    useHeron();
  const { role, actorName, currentAccount, chatClosedAt } = useStore();
  const item = cases.find((c) => c.id === id);

  const [link, setLink] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [backup, setBackup] = useState<{ path: string; phase: "copying" | "done" | "failed"; percent?: number; message?: string } | null>(null);
  const backupInFlight = useRef(false);
  const uploadPath = useRef<string | undefined>(undefined);
  const [text, setText] = useState("");
  const [video, setVideo] = useState<{ path: string; status: "ready" | "waiting" | "missing" | "unavailable"; url?: string }>();
  const [videoAttempt, setVideoAttempt] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const chatLen = item?.chat.length ?? 0;
  const cctvPath = item?.cctvPath;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [chatLen]);

  useEffect(() => {
    if (!cctvPath || !currentAccount?.id) return;
    const path = cctvPath;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load(attempt: number) {
      const result = await import("@/lib/cctv.functions")
        .then(({ getCctvViewUrl }) => getCctvViewUrl({ data: { path } }))
        .catch(() => ({ status: "unavailable" as const }));
      if (!active) return;
      // A fresh local answer can render before the server saves its attachment path.
      if (result.status !== "ready" && result.status !== "missing" && attempt < 4) {
        timer = setTimeout(() => void load(attempt + 1), 2000);
        return;
      }
      setVideo({ path, ...result });
    }
    setVideo(undefined);
    void load(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cctvPath, currentAccount?.id, videoAttempt]);

  if (!hydrated) {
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
          <Link to="/heron">Kembali ke Daftar Case</Link>
        </Button>
      </div>
    );
  }

  const owner = { createdByName: item.createdByName, handledBy: item.adminName };
  const access = { role, actorName, position: currentAccount?.position };
  if (!canViewCaseDetail(currentAccount?.position)) {
    return <CaseLocked caseLabel={item.id} backTo="/login" />;
  }
  const monitoringOnly = isCoordinator(currentAccount?.position) || !canViewCase(owner, access) || !canWorkCase(owner, access);
  const canRespond = role === "gudang" && !!item.adminName && !monitoringOnly;
  const canBackUp = canRespond && currentAccount?.position === "Admin Fulfillment";
  const currentBackup = backup?.path === cctvPath ? backup : null;
  const currentVideo = video?.path === cctvPath ? video : undefined;

  const backupVideo = async (path: string) => {
    if (backupInFlight.current || !canBackUp) return;
    backupInFlight.current = true;
    setBackup({ path, phase: "copying", percent: 0 });
    try {
      await backupSavedCctv(path, percent => setBackup({ path, phase: "copying", percent }));
      setBackup({ path, phase: "done" });
      toast.success("Cadangan CCTV tersimpan di Google Drive");
    } catch (error) {
      const message = error instanceof Error && error.message.startsWith("Google Drive menolak penyimpanan")
        ? "Google Drive menolak cadangan. Coba lagi atau hubungi Koordinator."
        : error instanceof Error ? error.message : "Cadangan CCTV gagal. Coba lagi.";
      setBackup({ path, phase: "failed", message });
    } finally {
      backupInFlight.current = false;
    }
  };

  const submitAnswer = async () => {
    if (!canRespond || backupInFlight.current) return;
    const sizeError = file ? validateCctvSize(file.size) : null;
    if (sizeError) {
      toast.error(sizeError);
      return;
    }
    const trimmed = link.trim();
    if (!item.adminName) {
      toast.error("Terima case dulu dan cantumkan nama admin");
      return;
    }
    if (!trimmed && !file) {
      toast.error("Isi history Heron atau unggah video CCTV terlebih dahulu");
      return;
    }
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      toast.error("Link history Heron harus diawali http:// atau https://");
      return;
    }
    setSaving(true);
    setUploadProgress(0);
    try {
      let path: string | undefined;
      let name: string | undefined;
      if (file) {
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        path = uploadPath.current ?? `${item.id}/${Date.now()}-${safe}`;
        uploadPath.current = path;
        await uploadCctvVideo(file, path, setUploadProgress);
        name = file.name;
      }
      answerCase(item.id, {
        heronLink: trimmed || undefined,
        cctvPath: path,
        cctvName: name,
        adminName: item.adminName,
      });
      setLink("");
      setFile(null);
      uploadPath.current = undefined;
      toast.success("Jawaban Tim Operasional terkirim");
      if (path) void backupVideo(path);
    } catch (error) {
      toast.error(cctvUploadError(error));
    } finally {
      setSaving(false);
    }
  };

  const submitChat = () => {
    if (monitoringOnly) return;
    const value = text.trim();
    if (!value) return;
    sendHeronMessage(item.id, value);
    setText("");
  };

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/heron">
          <ArrowLeft className="size-4" />
          Kembali ke Daftar Case
        </Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Case {item.id}</h1>
          <p className="text-sm text-muted-foreground">
            Dibuat {formatDateTime(item.createdAt)} oleh {item.agentName || item.createdByName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ProcessBadge
            kind="heron"
            status={heronStatusOf(item)}
            className="px-3 py-1"
          />
          <SlaBadge createdAt={item.createdAt} doneAt={item.answeredAt} priority={item.priority} />
          {role === "gudang" && !item.adminName && !monitoringOnly && (
            <AcceptAdminDialog ticket={item.id} onAccept={(admin) => acceptHeronCase(item.id, admin)} />
          )}
          <DeleteCaseButton collection="heron" caseLabel={item.id} onDelete={() => deleteHeronCase(item.id)} />
          <EditCaseButton collection="heron" caseId={item.id} record={item} />
        </div>
      </div>

      <section className="grid gap-4 rounded-xl border border-border bg-background p-5 sm:grid-cols-4">
        <Row label="No. Order" value={item.orderNo} />
        <Row label="Marketplace" value={item.marketplace} />
        <Row label="Brand" value={item.brand} />
        <Row label="Priority" value={item.priority || "Medium"} />
        <Row label="Kendala Case" value={item.issueType || "-"} />
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-background p-5">
        <div className="flex items-center gap-2 text-brand">
          <Warehouse className="size-5" />
          <h2 className="text-base font-semibold text-foreground">Operational Response</h2>
        </div>

        {item.answeredAt && (
          <div className="space-y-4 rounded-lg bg-muted/40 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">History Heron</p>
                {item.heronLink ? (
                  <a
                    href={item.heronLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-brand underline underline-offset-2 break-all"
                  >
                    {item.heronLink}
                    <ExternalLink className="size-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-sm font-medium">-</p>
                )}
              </div>
              <Row
                label="Dijawab"
                value={`${formatDateTime(item.answeredAt)} — ${item.answeredBy ?? "-"}`}
              />
            </div>
            {item.cctvPath && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  Rekaman CCTV {item.cctvName ? `— ${item.cctvName}` : ""}
                </p>
                {currentVideo?.status === "ready" ? (
                  <video src={currentVideo.url} controls preload="none" className="w-full max-w-xl rounded-lg border border-border" onError={() => setVideo({ path: currentVideo.path, status: "unavailable" })} />
                ) : currentVideo?.status === "missing" ? (
                  <p className="text-sm text-destructive">File video tidak ditemukan di penyimpanan. Minta Admin mengunggah ulang rekaman CCTV untuk case ini.</p>
                ) : currentVideo ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p role="status" className="text-sm text-muted-foreground">{currentVideo.status === "waiting" ? "Video belum tersinkron." : "Video belum bisa dibuka."}</p>
                    <Button size="sm" variant="outline" onClick={() => setVideoAttempt((attempt) => attempt + 1)}>Coba Muat Video Lagi</Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Memuat video...</p>
                )}
                {canBackUp && currentVideo?.status !== "missing" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
                    {currentBackup?.phase === "copying" ? (
                      <p role="status" className="text-muted-foreground">Mencadangkan ke Google Drive… {currentBackup.percent}%</p>
                    ) : currentBackup?.phase === "done" ? (
                      <p role="status" className="text-status-done">Cadangan CCTV tersimpan di Google Drive.</p>
                    ) : (
                      <>
                        {currentBackup?.message && <p role="alert" className="text-destructive">{currentBackup.message}</p>}
                        <Button variant="outline" size="sm" disabled={saving || backup?.phase === "copying"} onClick={() => void backupVideo(item.cctvPath ?? "")}>
                          {currentBackup?.phase === "failed" ? "Coba Cadangkan Lagi" : "Cadangkan Video ke Drive"}
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {canRespond ? (
          <div className="space-y-4">
            {item.answeredAt && (
              <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                Isi ulang jawaban di bawah jika perlu. Jawaban terbaru akan menggantikan jawaban sebelumnya.
              </p>
            )}
            <div className="rounded-lg bg-muted/50 px-3 py-2">
              <p className="text-xs text-muted-foreground">Admin Gudang</p>
              <p className="text-sm font-medium">{item.adminName}</p>
            </div>
            <div>
              <Label htmlFor="heronLink">History Heron (link)</Label>
              <Input
                id="heronLink"
                className="mt-1.5"
                placeholder="https://heron.example.com/order/..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="cctv">CCTV (unggah video, maks 200 MB)</Label>
              <Input
                id="cctv"
                type="file"
                accept="video/*"
                disabled={saving}
                className="mt-1.5"
                onChange={(e) => {
                  uploadPath.current = undefined;
                  const selected = e.target.files?.[0] ?? null;
                  const sizeError = selected ? validateCctvSize(selected.size) : null;
                  if (sizeError) {
                    toast.error(sizeError);
                    e.target.value = "";
                    setFile(null);
                    return;
                  }
                  setFile(selected);
                }}
              />
              {file && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Dipilih: {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
                </p>
              )}
              {saving && file && (
                <div className="mt-2 space-y-1" aria-live="polite">
                  <progress aria-label="Progres unggah CCTV" value={uploadProgress} max={100} className="h-2 w-full accent-primary" />
                  <p className="text-xs text-muted-foreground">{uploadProgress === 100 ? "Memeriksa video di penyimpanan…" : `Mengunggah ${uploadProgress}%`}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={submitAnswer} disabled={saving || backup?.phase === "copying"}>
                <Upload className="size-4" />
                {saving ? (uploadProgress === 100 ? "Memeriksa Video…" : "Menyimpan…") : "Submit Attachment"}
              </Button>
            </div>
          </div>
        ) : (
          !item.answeredAt && (
            <p className="text-sm text-muted-foreground">
              Menunggu history Heron dan rekaman CCTV dari Tim Operasional.
            </p>
          )
        )}
      </section>

      {!isExternalWorkAccount(currentAccount?.position) && <section className="flex max-w-2xl flex-col rounded-xl border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src={livechatLogo} alt="Provio Live Chat" className="size-10 rounded-full border border-border bg-white object-contain p-0.5" />
            <div>
              <h2 className="text-sm font-semibold">Live Chat</h2>
              <p className="text-xs text-muted-foreground">Case {item.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!monitoringOnly && <ReopenChatButton threadId={item.id} send={sendHeronMessage} onReopen={reopenHeronCase} />}
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-full bg-status-done" />
               Anda sebagai {(role === "cs" ? item.agentName : item.adminDisplayName || item.adminName) || actorName}
            </span>
          </div>
        </div>

        <div className="flex h-80 flex-col gap-3 overflow-y-auto bg-muted/30 px-4 py-4">
          {item.chat.length === 0 && (
            <p className="m-auto text-sm text-muted-foreground">
              Belum ada percakapan. Mulai koordinasi di sini.
            </p>
          )}
          {item.chat.map((m) => {
            const mine = m.role === role;
            return (
              <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className="max-w-[80%]">
                  <div
                    className={cn(
                      "rounded-2xl px-3.5 py-2 text-sm break-words",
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

        {monitoringOnly ? (
          <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
            Percakapan hanya dapat dilihat oleh akun ini.
          </div>
        ) : chatClosedAt[item.id] ? (
          <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
            Percakapan ini sudah ditutup. Klik <span className="font-semibold text-foreground">Buka Lagi</span>{" "}
            di atas untuk bisa mengirim pesan kembali.
          </div>
        ) : (
          <div className="flex items-center gap-2 border-t border-border px-3 py-3">
            <Input
              value={text}
              placeholder="Tulis pesan..."
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitChat();
                }
              }}
            />
            <Button onClick={submitChat} disabled={!text.trim()}>
              <Send className="size-4" />
              Kirim
            </Button>
          </div>
        )}
      </section>}
    </div>
  );
}
