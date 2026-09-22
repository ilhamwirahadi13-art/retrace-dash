import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";

function playBeep() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1240, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    osc.onended = () => void ctx.close();
  } catch {
    /* browser blokir audio, abaikan */
  }
}

export function ChatNotifier() {
  const { requests, role, actorName, currentAccount } = useStore();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  const seen = useRef<Set<string> | null>(null);
  const seenRequests = useRef<Set<string> | null>(null);


  // Hanya case milik akun ini: CS pembuat case, atau admin yang menangani.
  const active = !!currentAccount;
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


  // Notifikasi request masuk khusus Tim Operasional — otomatis muncul saat
  // halaman dibuka (tanpa harus klik apa pun) untuk semua request yang belum diterima.
  const isAdminFulfillment = currentAccount?.position === "Admin Fulfillment";

  useEffect(() => {
    if (!active) return;
    // Notifikasi kuning request baru hanya untuk akun Admin Fulfillment —
    // akun CS yang baru saja membuat case tidak perlu menerimanya.
    if (!isAdminFulfillment) return;
    const first = seenRequests.current === null;
    if (!seenRequests.current) seenRequests.current = new Set<string>();
    const fresh: { ticket: string; customerName: string }[] = [];
    for (const r of requests) {
      if (seenRequests.current.has(r.ticket)) continue;
      seenRequests.current.add(r.ticket);
      // Saat pertama muat: tampilkan semua yang belum diterima; setelah itu hanya yang baru.
      if (first ? !r.acceptedAt : true) fresh.push({ ticket: r.ticket, customerName: r.customerName });
    }
    if (fresh.length === 0) return;
    playBeep();
    for (const r of fresh) {
      toast.warning(`Request baru masuk: ${r.ticket}`, {
        description: `Pembeli: ${r.customerName}. Segera terima dan proses.`,
        duration: 10000,
        action: {
          label: "Lihat Request",
          onClick: () => {
            window.location.href = `/request/${r.ticket}`;
          },
        },
      });
    }
  }, [requests, isAdminFulfillment, active]);

  useEffect(() => {
    if (!active) return;
    const incoming: { ticket: string; actor: string; text: string; href: string }[] = [];
    const first = seen.current === null;
    if (!seen.current) seen.current = new Set<string>();
    const store = seen.current;

    const collect = (
      key: string,
      href: string,
      chat: { id: string; role: string; actor: string; text: string }[] | undefined,
      owned: boolean,
    ) => {
      for (const m of chat ?? []) {
        if (store.has(m.id)) continue;
        store.add(m.id);
        if (!first && owned && m.role !== role) {
          incoming.push({ ticket: key, actor: m.actor, text: m.text, href });
        }
      }
    };

    for (const r of requests) collect(r.ticket, `/request/${r.ticket}`, r.chat, mine(r));
    for (const c of tfCases) collect(c.id, `/task-force/${c.id}`, c.chat, mine(c));
    for (const c of heronCases) collect(c.id, `/heron/${c.id}`, c.chat, mine(c));

    if (incoming.length === 0) return;
    playBeep();
    for (const m of incoming) {
      toast.message(`Pesan baru dari ${m.actor}`, {
        description: `${m.ticket}: ${m.text}`,
        duration: 6000,
        action: {
          label: "Buka Chat",
          onClick: () => {
            window.location.href = m.href;
          },
        },
      });
    }
  }, [requests, tfCases, heronCases, role, mine, active]);

  return null;
}
