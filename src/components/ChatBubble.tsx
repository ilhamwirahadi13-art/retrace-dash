import { useMemo } from "react";
import { MessageCircle } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";

export function ChatBubble() {
  const { requests, role } = useStore();
  const navigate = useNavigate();

  const unread = useMemo(() => {
    let count = 0;
    let latest: { ticket: string; at: number } | null = null;
    for (const r of requests) {
      for (const m of r.chat ?? []) {
        if (m.role !== role) {
          count++;
          const t = new Date(m.at).getTime();
          if (!latest || t > latest.at) {
            latest = { ticket: r.ticket, at: t };
          }
        }
      }
    }
    return { count, latestTicket: latest?.ticket ?? null };
  }, [requests, role]);

  function handleClick() {
    if (unread.latestTicket) {
      navigate({ to: "/request/$ticket", params: { ticket: unread.latestTicket } });
    } else {
      navigate({ to: "/pengiriman-ulang" });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Buka chat"
      className={cn(
        "fixed bottom-5 right-5 z-50 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95",
        "bg-primary text-primary-foreground",
      )}
    >
      <MessageCircle className="size-6" />
      {unread.count > 0 && (
        <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
          {unread.count > 9 ? "9+" : unread.count}
        </span>
      )}
    </button>
  );
}
