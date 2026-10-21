import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReopenChatButton } from "@/components/ReopenChatButton";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import livechatLogo from "@/assets/livechat-logo.webp";
import { useStore } from "@/lib/store";
import type { ReshipRequest } from "@/lib/types";
import { isExternalWorkAccount } from "@/lib/chat-access";

export function LiveChat({ request, readOnly = false }: { request: ReshipRequest; readOnly?: boolean }) {
  const { role, sendMessage, actorName, chatClosedAt, currentAccount } = useStore();
  const monitoringOnly = readOnly || currentAccount?.position === "Koordinator";
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const messages = request.chat ?? [];
  const closed = !!chatClosedAt[request.ticket];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  function submit() {
    if (monitoringOnly) return;
    const value = text.trim();
    if (!value) return;
    sendMessage(request.ticket, value);
    setText("");
  }

  if (isExternalWorkAccount(currentAccount?.position)) return null;

  return (
    <div className="flex max-w-2xl flex-col rounded-xl border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <img src={livechatLogo} alt="Provio Live Chat" className="size-10 rounded-full border border-border bg-white object-contain p-0.5" />
          <div>
            <h2 className="text-sm font-semibold">Live Chat</h2>
            <p className="text-xs text-muted-foreground">Tiket {request.ticket}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!monitoringOnly && <ReopenChatButton threadId={request.ticket} send={sendMessage} />}
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-status-done" />
             Anda sebagai {(role === "cs" ? request.agentName : request.acceptedByDisplay || request.acceptedBy) || actorName}
          </span>
        </div>
      </div>

      <div className="flex h-80 flex-col gap-3 overflow-y-auto bg-muted/30 px-4 py-4">
        {messages.length === 0 && (
          <p className="m-auto text-sm text-muted-foreground">
            Belum ada percakapan. Mulai koordinasi di sini.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.role === role;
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

      {monitoringOnly ? (
        <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
          Percakapan hanya dapat dilihat oleh akun ini.
        </div>
      ) : closed ? (
        <div className="border-t border-border bg-muted/40 px-4 py-3 text-center text-sm text-muted-foreground">
          Percakapan ini sudah ditutup. Klik <span className="font-semibold text-foreground">Buka Lagi</span> di
          atas untuk bisa mengirim pesan kembali.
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
                submit();
              }
            }}
          />
          <Button onClick={submit} disabled={!text.trim()}>
            <Send className="size-4" />
            Kirim
          </Button>
        </div>
      )}
    </div>
  );
}
