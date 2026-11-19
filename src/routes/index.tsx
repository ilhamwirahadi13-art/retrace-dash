import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import {
  ClipboardList,
  Cctv,
  Package,
  Truck,
  TruckElectric,
  FileText,
  Search,
  ArrowRight,
  UserRound,
  LogIn,
  LogOut,
  Lock,
  BookOpen,
  MessageCircle,
  CheckCircle2,
  LayoutDashboard,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";
import { useDispatchFlow } from "@/lib/dispatch";
import { dispatchedQueue, jneQueue } from "@/lib/work-queue";
import { useTaskForce } from "@/lib/taskforce";
import { isCaseDone } from "@/lib/types";
import { canOpenFollowUpDispatched, FOLLOW_UP_DISPATCHED, isFollowUpDispatched } from "@/lib/follow-up-dispatched";
import type { Position } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Provio Care — Pusat Layanan" },
      {
        name: "description",
        content:
          "Pusat layanan Provio Care: pilih kategori layanan seperti pengiriman ulang, follow up case, dan pembaruan JNE.",
      },
      { property: "og:title", content: "Provio Care — Pusat Layanan" },
      {
        property: "og:description",
        content: "Pilih kategori layanan: task force follow up, pengiriman ulang, dan lainnya.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

import taskforceLogo from "@/assets/opt/taskforce-logo-square.webp";
import heronLogo from "@/assets/opt/heron-logo-square.webp";
import reshipLogo from "@/assets/opt/reship-logo-square.webp";
import jneLogo from "@/assets/opt/jne-logo-square.webp";
import monitoringLogo from "@/assets/opt/monitoring-logo-square.webp";
import dashboardPenguin from "@/assets/dashboard-penguin.png.asset.json";
import dispatchedReshipLogo from "@/assets/dispatched-pengiriman-ulang.png.asset.json";
import followUpDispatchedLogo from "@/assets/follow-up-dispatched.png.asset.json";

type ServiceCard = {
  key: CardKey;
  title: string;
  description: string;
  icon: LucideIcon;
  image?: string;
  to?: string;
  accent: "brand" | "process" | "ready" | "sent" | "done";
};

const CARDS: ServiceCard[] = [
  {
    title: "Dashboard Monitoring",
    description: "Pantau KPI, SLA & performa tim.",
    icon: LayoutDashboard,
    image: dashboardPenguin.url,
    to: "/dashboard",
    accent: "brand",
    key: "dashboard",
  },
  {
    title: "Follow Up Case Customer",
    description: "Case Belum Close? Yuk follow Up!",
    icon: ClipboardList,
    image: taskforceLogo,
    to: "/task-force",
    accent: "brand",
    key: "task-force",
  },
  {
    title: "Follow Up Dispatched",
    description: "Checked, In Dispatch, Dispatched, dan Sudah Kirim",
    icon: TruckElectric,
    image: followUpDispatchedLogo.url,
    to: "/follow-up-dispatched",
    accent: "sent",
    key: FOLLOW_UP_DISPATCHED,
  },
  {
    title: "Follow Up Case Heron & CCTV",
    description: "Heron Bilang Ada, CCTV Bilang Mana ?",
    icon: Cctv,
    image: heronLogo,
    to: "/heron",
    accent: "process",
    key: "heron",
  },
  {
    title: "Pengiriman Ulang",
    description: "Paket Balik? Kita Balikin Lagi!",
    icon: Package,
    image: reshipLogo,
    to: "/pengiriman-ulang",
    accent: "ready",
    key: "reship",
  },
  {
    title: "Dispatched Pengiriman Ulang",
    description: "Sudah Terdispatch! Jangan Terlewat",
    icon: Truck,
    image: dispatchedReshipLogo.url,
    to: "/dispatched",
    accent: "sent",
    key: "dispatched",
  },
  {
    title: "Update JNE",
    description: "No Update? No Problem, Kita Pantau!",
    icon: FileText,
    image: jneLogo,
    to: "/update-jne",
    accent: "done",
    key: "jne",
  },
  {
    title: "Akun Provio Care",
    description: "Mau buat akun? Disini Aja.",
    icon: UserRound,
    image: monitoringLogo,
    to: "/akun",
    accent: "brand",
    key: "monitoring",
  },
];

type CardKey = "dashboard" | "task-force" | typeof FOLLOW_UP_DISPATCHED | "heron" | "reship" | "dispatched" | "jne" | "monitoring";

const POSITION_ACCESS: Record<Position, CardKey[]> = {
  "Customer Service": ["dashboard", "task-force", "heron", "reship"],
  "Admin Fulfillment": ["dashboard", "task-force", "heron", "reship", "dispatched", "jne"],
  Dispatched: ["dashboard", "dispatched"],
  JNE: ["dashboard", "jne"],
  Koordinator: ["dashboard", "task-force", "heron", "reship", "dispatched", "jne", "monitoring"],
};

const ACCENT_STYLES: Record<
  ServiceCard["accent"],
  { icon: string; glow: string }
> = {
  brand: {
    icon: "bg-brand/10 text-brand",
    glow: "bg-brand/10",
  },
  process: {
    icon: "bg-status-process/10 text-status-process",
    glow: "bg-status-process/10",
  },
  ready: {
    icon: "bg-status-ready/10 text-status-ready",
    glow: "bg-status-ready/10",
  },
  sent: {
    icon: "bg-status-sent/10 text-status-sent",
    glow: "bg-status-sent/10",
  },
  done: {
    icon: "bg-status-done/10 text-status-done",
    glow: "bg-status-done/10",
  },
};

function HomePage() {
  const [query, setQuery] = useState("");
  const { accountsLoaded, currentAccount, setCurrentAccountId, requests } = useStore();
  const { entries } = useDispatchFlow();
  const { cases: followUpCases } = useTaskForce();
  const q = query.trim().toLowerCase();

  // Tunggu daftar akun termuat dulu supaya sesi hasil refresh tidak
  // dilempar ke login sebelum akunnya ketemu.
  if (!currentAccount) {
    if (!accountsLoaded) return null;
    return <Navigate to="/login" />;
  }

  const allowed = POSITION_ACCESS[currentAccount.position];
  const canOpenDispatchedQueue = canOpenFollowUpDispatched(currentAccount.position);
  const cards = q
    ? CARDS.filter(
        (c) => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q),
      )
    : CARDS;

  return (
    <div className="min-h-screen bg-surface pb-16">
      <section className="relative overflow-hidden border-b border-border bg-background px-4 py-10 text-center sm:px-6 md:py-20">
        <div className="pointer-events-none absolute -left-28 -top-28 size-80 rounded-full bg-brand/10 blur-2xl [transform:translateZ(0)]" />
        <div className="pointer-events-none absolute -right-24 top-14 size-72 rounded-full bg-status-ready/10 blur-2xl [transform:translateZ(0)]" />
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="absolute left-3 top-3 z-10 gap-2 bg-background/95 sm:left-4 sm:top-4 md:left-6 md:top-6">
              <BookOpen className="size-4" />
              Guide Book
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex h-full w-[min(100vw,36rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
            <SheetHeader className="shrink-0 border-b border-border px-5 py-5 pr-12 text-left sm:px-7">
              <span className="mb-1 flex size-10 items-center justify-center rounded-md bg-brand-soft text-brand"><BookOpen className="size-5" /></span>
              <SheetTitle className="text-xl">Guide Book Provio Care</SheetTitle>
              <SheetDescription>Panduan singkat penggunaan setiap layanan.</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-6 text-left sm:px-7">
              <section className="space-y-3">
                <h3 className="text-sm font-bold uppercase text-brand">Mulai dari sini</h3>
                <ol className="space-y-2 text-sm leading-relaxed text-foreground">
                  <li><strong>1.</strong> Masuk dengan akun Anda, lalu pilih kartu layanan yang ingin dikerjakan.</li>
                  <li><strong>2.</strong> Buat case melalui tombol <strong>Buat Case</strong> atau <strong>Buat Request</strong>. Isi data yang wajib dan kirim.</li>
                  <li><strong>3.</strong> Cari case dengan nomor order, tiket, atau filter status. Buka <strong>Detail</strong> untuk melihat perkembangan dan percakapan.</li>
                  <li><strong>4.</strong> Buka <strong>Riwayat Saya</strong> untuk pekerjaan pribadi; gunakan filter tanggal dan <strong>Unduh Rekap</strong> bila diperlukan.</li>
                </ol>
              </section>
              <div className="border-t border-border" />
              <section className="space-y-4">
                <h3 className="text-sm font-bold uppercase text-brand">Panduan per layanan</h3>
                <div className="space-y-5 text-sm leading-relaxed">
                  <div><h4 className="font-semibold text-foreground">Follow Up Case Customer</h4><p className="mt-1 text-muted-foreground">Semua kategori masuk Daftar Case. Checked, In Dispatch, Dispatched, dan Sudah Kirim dikerjakan oleh Dispatched; kategori lain ditangani Admin Fulfillment.</p></div>
                  {canOpenDispatchedQueue && <div><h4 className="font-semibold text-foreground">Follow Up Dispatched</h4><p className="mt-1 text-muted-foreground">Petugas Dispatched menerima dan menjawab case. Koordinator memantau progres dan hasil jawaban.</p></div>}
                  <div><h4 className="font-semibold text-foreground">Follow Up Case Heron &amp; CCTV</h4><p className="mt-1 text-muted-foreground">Buat case untuk pengecekan pesanan. Tim Operasional dapat melampirkan tautan History Heron dan video CCTV pada detail case.</p></div>
                  <div><h4 className="font-semibold text-foreground">Pengiriman Ulang</h4><p className="mt-1 text-muted-foreground">Isi data pesanan, pembeli, alamat, kurir, alasan pengiriman ulang, serta SKU, QTY, dan ERP Code jika ada. Tim Operasional klik <strong>Kerjakan</strong>, memproses pengiriman, lalu mengisi resi baru. Template Magpie tersedia pada tiap case bagi tim yang berwenang.</p></div>
                  <div><h4 className="font-semibold text-foreground">FU Taskforce Dispatched</h4><p className="mt-1 text-muted-foreground">Setelah resi baru dari Tim Operasional tersedia, petugas Dispatched mengisi Nama PIC, memindai atau memasukkan resi yang cocok, lalu submit untuk diteruskan ke JNE.</p></div>
                  <div><h4 className="font-semibold text-foreground">Update JNE</h4><p className="mt-1 text-muted-foreground">Petugas JNE mengisi Nama PIC, nama penerima, resi terbaru, dan ongkir melalui Input Manual atau Update Massal. Hasilnya kembali terlihat pada detail Pengiriman Ulang.</p></div>
                </div>
              </section>
              <div className="border-t border-border" />
              <section className="space-y-3 text-sm leading-relaxed">
                <h3 className="text-sm font-bold uppercase text-brand">Komunikasi &amp; pemantauan</h3>
                <p className="flex gap-3 text-muted-foreground"><MessageCircle className="mt-0.5 size-4 shrink-0 text-brand" /><span>Gunakan Live Chat pada detail untuk berdiskusi tentang case tersebut. Chat case yang selesai dapat dibuka lagi dari halaman detail setelah konfirmasi.</span></p>
                <p className="flex gap-3 text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" /><span>Warna SLA menunjukkan waktu pengerjaan: merah saat masih berjalan dan biru setelah selesai. Akses untuk menerima, menjawab, atau memantau case mengikuti posisi akun Anda.</span></p>
              </section>
            </div>
          </SheetContent>
        </Sheet>
         <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2 md:right-6 md:top-6">
          {currentAccount ? (
            <>
              <span className="hidden items-center gap-2 rounded-full border border-input bg-background/90 px-3 py-1.5 text-xs backdrop-blur sm:inline-flex">
                <UserRound className="size-3.5 text-muted-foreground" />
                <span className="font-semibold text-foreground">{currentAccount.name}</span>
                <span className="text-muted-foreground">({currentAccount.position})</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => setCurrentAccountId(null)}>
                <LogOut className="size-4" />
                Keluar
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/login">
                <LogIn className="size-4" />
                Masuk
              </Link>
            </Button>
          )}
        </div>
        <div className="relative">
           <BrandLogo className="mx-auto h-24 w-48 sm:h-32 sm:w-64" />
           <h1 className="mt-6 text-3xl font-extrabold text-foreground sm:mt-8 sm:text-5xl md:text-6xl">
            How Can We Help You ?
          </h1>
           <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground sm:mt-5 sm:text-xl">
            Komplain lagi ? Yukk Tarik Nafas
          </p>
           <label className="mx-auto mt-6 flex w-full max-w-2xl items-center gap-3 rounded-lg border border-input bg-background px-4 py-3 shadow-sm transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 sm:mt-8 sm:gap-4 sm:px-7 sm:py-4">
            <Search className="size-6 shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari layanan atau form"
              className="w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </label>
        </div>
      </section>

       <section className="mx-auto w-full max-w-6xl px-3 pt-6 sm:px-4 sm:pt-10">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const style = ACCENT_STYLES[card.accent];
            const isDispatchedFollowUp = card.key === FOLLOW_UP_DISPATCHED;
            const locked = isDispatchedFollowUp ? !canOpenDispatchedQueue : !allowed.includes(card.key);
             const ownQueue = (currentAccount.position === "Dispatched" && (card.key === "dispatched" || card.key === FOLLOW_UP_DISPATCHED)) ||
               (currentAccount.position === "JNE" && card.key === "jne");
             const pending = currentAccount.position === "Dispatched"
               ? card.key === FOLLOW_UP_DISPATCHED
                 ? followUpCases.filter((c) => isFollowUpDispatched(c) && !isCaseDone(c) && !c.handledByAccountId).length
                 : dispatchedQueue(requests, entries).length
               : currentAccount.position === "JNE"
                 ? jneQueue(requests, entries).length
                 : 0;
            const body = (
               <div className={`group flex min-h-36 flex-row overflow-hidden rounded-lg border border-border bg-card shadow-sm transition-[transform,box-shadow,border-color] duration-200 will-change-transform hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg ${isDispatchedFollowUp ? "sm:min-h-40" : "sm:h-40"}`}>
                <div
                   className={`relative flex w-28 shrink-0 items-center justify-center overflow-hidden sm:w-40 ${style.glow}`}
                >
                  {card.image ? (
                    <img
                      src={card.image}
                      alt={card.title}
                      className={`absolute inset-0 h-full w-full ${card.key === "dashboard" ? "object-contain bg-card" : "object-contain"} transition-transform duration-300 group-hover:scale-105`}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <card.icon className="size-14 text-brand/70" />
                  )}
                </div>
                 <div className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:p-5">
                  <h3 className="text-base font-semibold leading-snug text-foreground">
                    {card.title}
                  </h3>
                   {ownQueue && (
                     <span className={`mt-1.5 w-fit rounded-md px-2 py-0.5 text-xs font-semibold ${pending > 0 ? "bg-status-issue-soft text-status-issue" : "bg-muted text-muted-foreground"}`}>
                       {pending} belum dikerjakan
                     </span>
                   )}
                  <p className={`mt-1.5 text-xs leading-relaxed text-muted-foreground ${isDispatchedFollowUp ? "" : "line-clamp-2"}`}>
                    {card.description}
                  </p>
                  {locked ? (
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground">
                      <Lock className="size-4" />
                      Tidak ada akses
                    </span>
                  ) : (
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                      Buka
                      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  )}
                </div>
              </div>
            );
            if (locked) {
              return (
                <button
                  key={card.title}
                  type="button"
                  className="block w-full cursor-not-allowed text-left opacity-60 grayscale"
                  onClick={() =>
                    toast.warning(`Akses ditolak: ${card.title}`, {
                      description: `Posisi ${currentAccount?.position ?? "Anda"} tidak memiliki akses ke kartu ini.`,
                    })
                  }
                >
                  {body}
                </button>
              );
            }
            return card.to ? (
              <Link key={card.title} to={card.to} className="block">
                {body}
              </Link>
            ) : (
              <div key={card.title} className="block opacity-80">
                {body}
              </div>
            );
          })}
        </div>
        {cards.length === 0 && (
          <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
            Tidak ada layanan yang cocok dengan pencarian.
          </p>
        )}
      </section>

    </div>
  );
}
