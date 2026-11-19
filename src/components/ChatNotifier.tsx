import { useEffect, useMemo, useRef } from "react";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";
import { isFollowUpDispatched } from "@/lib/follow-up-dispatched";
import { isCaseDone } from "@/lib/types";
import { followUpDispatchedChatRole } from "@/lib/chat-access";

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
  const isDispatched = currentAccount?.position === "Dispatched";
  const dispatchedSeen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!isDispatched) { dispatchedSeen.current = null; return; }
    const waiting = new Set(tfCases.filter(c => isFollowUpDispatched(c) && !c.handledByAccountId && !isCaseDone(c)).map(c => c.id));
    const previous = dispatchedSeen.current;
    dispatchedSeen.current = waiting;
    if ([...waiting].some(id => !previous?.has(id))) playBeep();
  }, [tfCases, isDispatched]);

  useEffect(() => {
    if (!active) return;
    // Notifikasi kuning request baru hanya untuk akun Admin Fulfillment —
    // akun CS yang baru saja membuat case tidak perlu menerimanya.
    if (!isAdminFulfillment) return;
    const first = seenRequests.current === null;
    if (!seenRequests.current) seenRequests.current = new Set<string>();
    const fresh: { ticket: string; customerName: string; href: string; label: string }[] = [];
    const push = (key: string, pending: boolean, item: { ticket: string; customerName: string; href: string; label: string }) => {
      if (seenRequests.current!.has(key)) return;
      seenRequests.current!.add(key);
      // Saat pertama muat: tampilkan semua yang belum diterima; setelah itu hanya yang baru.
      if (first ? pending : true) fresh.push(item);
    };
    for (const r of requests)
      push(`pu:${r.ticket}`, !r.acceptedAt, { ticket: r.ticket, customerName: `Pembeli: ${r.customerName}`, href: `/request/${r.ticket}`, label: "Pengiriman Ulang" });
    for (const c of tfCases.filter(c => !isFollowUpDispatched(c)))
      push(`tf:${c.id}:${c.reopenedAt ?? ""}`, !c.adminName, { ticket: c.id, customerName: `No Order: ${c.orderNo}`, href: `/task-force/${c.id}`, label: "Task Force" });
    for (const c of heronCases)
      push(`he:${c.id}:${c.reopenedAt ?? ""}`, !c.adminName, { ticket: c.id, customerName: `No Order: ${c.orderNo}`, href: `/heron/${c.id}`, label: "Heron & CCTV" });
    if (fresh.length === 0) return;
    playBeep();
  }, [requests, tfCases, heronCases, isAdminFulfillment, active]);

  useEffect(() => {
    if (!active) return;
    const ordinaryChat = role === "cs" || isAdminFulfillment;
    if (!ordinaryChat && !isDispatched) return;
    const incoming: { ticket: string; actor: string; text: string; href: string }[] = [];
    const first = seen.current === null;
    if (!seen.current) seen.current = new Set<string>();
    const store = seen.current;

    const collect = (
      key: string,
      href: string,
      chat: { id: string; role: string; actor: string; text: string }[] | undefined,
      recipientRole?: typeof role,
    ) => {
      for (const m of chat ?? []) {
        if (store.has(m.id)) continue;
        store.add(m.id);
        if (!first && recipientRole && m.role !== recipientRole) {
          incoming.push({ ticket: key, actor: m.actor, text: m.text, href });
        }
      }
    };

    if (ordinaryChat) {
      for (const r of requests) collect(r.ticket, `/request/${r.ticket}`, r.chat, mine(r) ? role : undefined);
      for (const c of heronCases) collect(c.id, `/heron/${c.id}`, c.chat, mine(c) ? role : undefined);
    }
    for (const c of tfCases) {
      const recipient = isFollowUpDispatched(c) ? followUpDispatchedChatRole(c, currentAccount) : ordinaryChat && mine(c) ? role : undefined;
      collect(c.id, `/task-force/${c.id}`, c.chat, recipient);
    }

    if (incoming.length === 0) return;
    playBeep();
  }, [requests, tfCases, heronCases, role, mine, active, isAdminFulfillment, isDispatched, currentAccount]);

  return null;
}
