import { useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ArrowLeft, CheckCheck, Send, X } from "lucide-react";
import { toast } from "sonner";
import livechatLogo from "@/assets/livechat-logo.webp";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";

type ChatMsg = { id: string; at: string; role: string; actor: string; text: string };
type Thread = { id: string; messages: ChatMsg[]; doneAt?: string | undefined };

/** Jeda sebelum bot menanyakan konfirmasi penutupan chat setelah status Done. */
const BOT_DELAY_MS = 5 * 60 * 1000;

export function ChatBubble() {
  const { requests, role, sendMessage, chatReadAt, markChatRead, chatClosedAt, closeChat, reopenChat, actorName, currentAccount } = useStore();
  const { cases: tfCases, sendTfMessage } = useTaskForce();
  const { cases: heronCases, sendHeronMessage } = useHeron();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [open, setOpen] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [reopenId, setReopenId] = useState<string | null>(null);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const endRef = useRef<HTMLDivElement>(null);

  // Jam internal supaya pertanyaan bot muncul otomatis tanpa reload.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);


  // Chat hanya untuk akun yang terlibat: CS pemilik case, atau admin yang menangani case.
  const mine = useMemo(
    () =>
      (c: {
        createdByName?: string | undefined;
        agentName?: string | undefined;
        adminName?: string | undefined;
      }) => {
        if (role === "cs") return c.createdByName === actorName || c.agentName === actorName;
        return !c.adminName || c.adminName === actorName;
      },
    [role, actorName],
  );

  // Setiap kartu punya live chat sendiri — ditentukan dari halaman yang sedang dibuka.
  const module = useMemo(() => {
    if (pathname.startsWith("/task-force")) {
      return {
        title: "Task Force Follow Up Case",
        // Case selesai tetap tampil sampai bot mengonfirmasi penutupan chat.
        threads: tfCases
          .filter(mine)
          .map((c) => ({
            id: c.id,
            messages: c.chat as ChatMsg[],
            doneAt: c.progress === "Selesai" || c.answeredAt ? (c.answeredAt ?? undefined) : undefined,
          })) as Thread[],
        send: sendTfMessage,
      };
    }
    if (pathname.startsWith("/heron")) {
      return {
        title: "Follow Up Case Heron & CCTV",
        threads: heronCases
          .filter(mine)
          .map((c) => ({
            id: c.id,
            messages: c.chat as ChatMsg[],
            doneAt: c.answeredAt ?? undefined,
          })) as Thread[],
        send: sendHeronMessage,
      };
    }
    return {
      title: "Pengiriman Ulang",
      threads: requests.filter(mine).map((r) => ({
        id: r.ticket,
        messages: (r.chat ?? []) as ChatMsg[],
        doneAt:
          r.status === "Selesai"
            ? ([...r.history].reverse().find((h) => h.status === "Selesai")?.at ?? r.createdAt)
            : undefined,
      })) as Thread[],
      send: sendMessage,
    };
  }, [pathname, tfCases, heronCases, requests, sendTfMessage, sendHeronMessage, sendMessage, mine]);


  const threads = useMemo(
    // Chat yang sudah dikonfirmasi ditutup (tidak ada pertanyaan lagi) otomatis hilang.
    () => module.threads.filter((t) => t.messages.length > 0 && !chatClosedAt[t.id]),
    [module.threads, chatClosedAt],
  );

  // Chat yang sudah ditutup tetap bisa dibuka kembali dengan konfirmasi.
  const closedThreads = useMemo(
    () => module.threads.filter((t) => t.messages.length > 0 && chatClosedAt[t.id]),
    [module.threads, chatClosedAt],
  );

  const unreadOf = (t: Thread) => {
    const readAt = chatReadAt[t.id];
    return t.messages.filter((m) => m.role !== role && (!readAt || m.at > readAt)).length;
  };

  const unread = useMemo(() => {
    let count = 0;
    let latest: { id: string; at: number } | null = null;
    for (const t of threads) {
      const readAt = chatReadAt[t.id];
      for (const m of t.messages) {
        if (m.role !== role && (!readAt || m.at > readAt)) {
          count++;
          const at = new Date(m.at).getTime();
          if (!latest || at > latest.at) latest = { id: t.id, at };
        }
      }
    }
    return { count, latestId: latest?.id ?? null };
  }, [threads, role, chatReadAt]);

  const active = threadId ? (threads.find((t) => t.id === threadId) ?? null) : null;
  const messages = active?.messages ?? [];

  // Bot bertanya 5 menit setelah case berstatus Done.
  const askBot = useMemo(() => {
    if (!active?.doneAt) return false;
    const due = new Date(active.doneAt).getTime() + BOT_DELAY_MS;
    const snooze = snoozed[active.id] ?? 0;
    return now >= Math.max(due, snooze);
  }, [active, now, snoozed]);


  useEffect(() => {
    if (open && active) {
      endRef.current?.scrollIntoView({ block: "nearest" });
      markChatRead(active.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active?.id, messages.length]);

  // Reset saat berpindah modul (kartu).
  useEffect(() => {
    setThreadId(null);
    setOpen(false);
  }, [module.title]);

  // Jika thread aktif ditutup (oleh pihak lain / konfirmasi), kembali ke daftar.
  useEffect(() => {
    if (threadId && chatClosedAt[threadId]) setThreadId(null);
  }, [threadId, chatClosedAt]);

  // Balon chat hanya muncul kalau sudah ada percakapan di modul ini.
  // Live chat tidak muncul sebelum login.
  if (!currentAccount) return null;
  if (pathname === "/" || (threads.length === 0 && closedThreads.length === 0)) return null;

  function confirmCloseChat() {
    if (!active) return;
    closeChat(active.id);
    toast.success(`Percakapan ${active.id} ditutup`, {
      description: "Tidak ada pertanyaan lagi. Chat ini otomatis disembunyikan.",
    });
    setThreadId(null);
  }

  function confirmReopen() {
    const id = reopenId;
    if (!id) return;
    reopenChat(id);
    module.send(id, "Percakapan dibuka kembali — mohon dibantu kembali oleh Admin.");
    setSnoozed((s) => ({ ...s, [id]: Date.now() + BOT_DELAY_MS }));
    setThreadId(id);
    setOpen(true);
    setReopenId(null);
    toast.success(`Chat ${id} dibuka kembali`, { description: "Anda terhubung kembali dengan Admin." });
  }

  function botAnswer(yes: boolean) {
    if (!active) return;
    if (yes) {
      module.send(active.id, "Ya, pertanyaan saya sudah terjawab. Silakan tutup percakapan ini.");
      confirmCloseChat();
      return;
    }
    module.send(active.id, "Belum, saya masih ada pertanyaan.");
    setSnoozed((s) => ({ ...s, [active.id]: Date.now() + BOT_DELAY_MS }));
  }


  function toggle() {
    setOpen((v) => {
      const next = !v;
      if (next && !threadId) setThreadId(unread.latestId ?? threads[0]?.id ?? null);
      if (!next) setText("");
      return next;
    });
  }

  function submit() {
    const value = text.trim();
    if (!value || !active) return;
    module.send(active.id, value);
    setText("");
  }

  return (
    <>
      {open && (
        <div className="fixed inset-x-3 bottom-24 z-50 flex h-[min(32rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-lg border border-border bg-background shadow-2xl sm:inset-x-auto sm:right-5 sm:h-[28rem] sm:w-[22rem]">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-primary px-3 py-2.5 text-primary-foreground">
            <div className="flex min-w-0 items-center gap-2">
              {active && (
                <button
                  type="button"
                  aria-label="Kembali ke daftar chat"
                  onClick={() => setThreadId(null)}
                  className="rounded-md p-1 hover:bg-white/15"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <img src={livechatLogo} alt="Provio Live Chat" className="size-9 shrink-0 rounded-full bg-white object-contain p-0.5" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {active ? `Chat ${active.id}` : `Live Chat — ${module.title}`}
                </p>
                <p className="truncate text-[11px] opacity-80">
                  {module.title} · {role === "cs" ? "Customer Service" : "Tim Operasional"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {active && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      aria-label="Tutup percakapan"
                      title="Tutup percakapan"
                      className="rounded-md p-1 hover:bg-white/15"
                    >
                      <CheckCheck className="size-4" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Tutup percakapan ini?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Jika tidak ada pertanyaan lagi, chat {active.id} akan ditutup dan otomatis
                        disembunyikan dari daftar live chat.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction onClick={confirmCloseChat}>
                        Ya, Tutup Chat
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              <button
                type="button"
                aria-label="Tutup chat"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 hover:bg-white/15"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {!active ? (
            <div className="flex-1 overflow-y-auto p-2">
              {threads.map((t) => {
                const last = t.messages[t.messages.length - 1];
                const n = unreadOf(t);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThreadId(t.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{t.id}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {last ? `${last.actor}: ${last.text}` : "Belum ada percakapan"}
                      </span>
                    </span>
                    {n > 0 && (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
                        {n > 9 ? "9+" : n}
                      </span>
                    )}
                  </button>
                );
              })}
              {threads.length === 0 && (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  Tidak ada percakapan aktif.
                </p>
              )}
              {closedThreads.length > 0 && (
                <div className="mt-2 border-t border-border pt-2">
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    Percakapan ditutup
                  </p>
                  {closedThreads.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setReopenId(t.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left opacity-70 hover:bg-muted hover:opacity-100"
                    >
                      <span className="truncate text-sm">{t.id}</span>
                      <span className="shrink-0 text-xs text-primary">Buka lagi</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-muted/30 px-3 py-3">
                {messages.map((m) => {
                  const mine = m.role === role;
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div className="max-w-[85%]">
                        <div
                          className={cn(
                            "break-words rounded-2xl px-3 py-2 text-sm",
                            mine
                              ? "rounded-br-sm bg-primary text-primary-foreground"
                              : "rounded-bl-sm border border-border bg-background",
                          )}
                        >
                          {m.text}
                        </div>
                        <p
                          className={cn(
                            "mt-1 text-[10px] text-muted-foreground",
                            mine ? "text-right" : "text-left",
                          )}
                        >
                          {m.actor} — {formatDateTime(m.at)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {askBot && (
                  <div className="flex justify-start">
                    <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-primary/30 bg-background px-3 py-2.5">
                      <p className="text-sm">
                        Case ini sudah berstatus <b>Done</b>. Apakah pertanyaan Anda sudah terjawab
                        dan percakapan ini boleh ditutup?
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" onClick={() => botAnswer(true)}>
                          Ya
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => botAnswer(false)}>
                          Tidak
                        </Button>
                      </div>
                      <p className="mt-1.5 text-[10px] text-muted-foreground">Provio Bot</p>
                    </div>
                  </div>
                )}
                <div ref={endRef} />

              </div>

              <div className="flex items-center gap-2 border-t border-border px-2 py-2">
                <Input
                  value={text}
                  placeholder="Tulis pesan..."
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submit();
                    }
                  }}
                />
                <Button size="icon" aria-label="Kirim pesan" onClick={submit} disabled={!text.trim()}>
                  <Send className="size-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <AlertDialog open={!!reopenId} onOpenChange={(v) => !v && setReopenId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buka kembali percakapan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Chat {reopenId} sudah ditutup. Jika dibuka lagi, Anda otomatis terhubung kembali dengan Admin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tidak</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReopen}>Ya, Buka Lagi</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? "Tutup chat" : "Buka chat"}
        className={cn(
          "fixed bottom-20 right-4 z-50 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 md:bottom-5 md:right-5",
          "bg-primary text-primary-foreground",
        )}
      >
        {open ? (
          <X className="size-6" />
        ) : (
          <img src={livechatLogo} alt="Provio Live Chat" className="size-12 rounded-full bg-white object-contain p-1" />
        )}
        {!open && unread.count > 0 && (
          <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
            {unread.count > 9 ? "9+" : unread.count}
          </span>
        )}
      </button>
    </>
  );
}
