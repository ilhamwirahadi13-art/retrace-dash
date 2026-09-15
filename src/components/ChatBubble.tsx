import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";

export function ChatBubble() {
  const { requests, role, sendMessage, chatReadAt, markChatRead } = useStore();
  const [open, setOpen] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const unreadCountFor = useMemo(
    () =>
      (r: (typeof requests)[number]) => {
        const readAt = chatReadAt[r.ticket];
        return (r.chat ?? []).filter((m) => m.role !== role && (!readAt || m.at > readAt)).length;
      },
    [role, chatReadAt],
  );

  const unread = useMemo(() => {
    let count = 0;
    let latest: { ticket: string; at: number } | null = null;
    for (const r of requests) {
      const readAt = chatReadAt[r.ticket];
      for (const m of r.chat ?? []) {
        if (m.role !== role && (!readAt || m.at > readAt)) {
          count++;
          const t = new Date(m.at).getTime();
          if (!latest || t > latest.at) latest = { ticket: r.ticket, at: t };
        }
      }
    }
    return { count, latestTicket: latest?.ticket ?? null };
  }, [requests, role, chatReadAt]);

  const active = ticket ? (requests.find((r) => r.ticket === ticket) ?? null) : null;
  const messages = active?.chat ?? [];

  useEffect(() => {
    if (open && active) {
      endRef.current?.scrollIntoView({ block: "nearest" });
      // Tandai chat sudah dibaca saat jendela chat tiket ini sedang terbuka.
      markChatRead(active.ticket);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active?.ticket, messages.length]);

  function toggle() {
    setOpen((v) => {
      const next = !v;
      if (next && !ticket) setTicket(unread.latestTicket);
      if (!next) setText("");
      return next;
    });
  }

  function submit() {
    const value = text.trim();
    if (!value || !active) return;
    sendMessage(active.ticket, value);
    setText("");
  }

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-primary px-3 py-2.5 text-primary-foreground">
            <div className="flex min-w-0 items-center gap-2">
              {active && (
                <button
                  type="button"
                  aria-label="Kembali ke daftar chat"
                  onClick={() => setTicket(null)}
                  className="rounded-md p-1 hover:bg-white/15"
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {active ? `Chat ${active.ticket}` : "Live Chat"}
                </p>
                <p className="truncate text-[11px] opacity-80">
                  Anda sebagai {role === "cs" ? "Customer Service" : "Tim Gudang"}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup chat"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 hover:bg-white/15"
            >
              <X className="size-4" />
            </button>
          </div>

          {!active ? (
            <div className="flex-1 overflow-y-auto p-2">
              {requests.length === 0 && (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  Belum ada request untuk dichat.
                </p>
              )}
              {requests.map((r) => {
                const last = (r.chat ?? [])[(r.chat ?? []).length - 1];
                const unreadFor = unreadCountFor(r);
                return (
                  <button
                    key={r.ticket}
                    type="button"
                    onClick={() => setTicket(r.ticket)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-muted"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{r.ticket}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {last ? `${last.actor}: ${last.text}` : "Belum ada percakapan"}
                      </span>
                    </span>
                    {unreadFor > 0 && (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
                        {unreadFor > 9 ? "9+" : unreadFor}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-muted/30 px-3 py-3">
                {messages.length === 0 && (
                  <p className="m-auto text-sm text-muted-foreground">Mulai koordinasi di sini.</p>
                )}
                {messages.map((m) => {
                  const mine = m.role === role;
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div className="max-w-[85%]">
                        <div
                          className={cn(
                            "rounded-2xl px-3 py-2 text-sm",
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

      <button
        type="button"
        onClick={toggle}
        aria-label={open ? "Tutup chat" : "Buka chat"}
        className={cn(
          "fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95",
          "bg-primary text-primary-foreground",
        )}
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
        {!open && unread.count > 0 && (
          <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
            {unread.count > 9 ? "9+" : unread.count}
          </span>
        )}
      </button>
    </>
  );
}
