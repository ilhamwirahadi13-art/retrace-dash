import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClipboardList,
  Cctv,
  Package,
  Truck,
  FileText,
  Search,
  ArrowRight,
} from "lucide-react";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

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
    ],
  }),
  component: HomePage,
});

import taskforceLogo from "@/assets/taskforce-logo.png.asset.json";
import heronLogo from "@/assets/heron-cctv-logo.png.asset.json";

type ServiceCard = {
  title: string;
  description: string;
  icon: LucideIcon;
  image?: string;
  to?: string;
  accent: "brand" | "process" | "ready" | "sent" | "done";
};

const CARDS: ServiceCard[] = [
  {
    title: "Task Force Follow Up Case",
    description: "Tindak lanjut kasus oleh tim task force hingga tuntas.",
    icon: ClipboardList,
    image: taskforceLogo.url,
    to: "/task-force",
    accent: "brand",
  },
  {
    title: "Follow Up Case Heron & CCTV",
    description: "Penelusuran kasus melalui tim Heron dan bukti rekaman CCTV.",
    icon: Cctv,
    image: heronLogo.url,
    to: "/heron",
    accent: "process",
  },
  {
    title: "Pengiriman Ulang",
    description: "Ajukan dan pantau pengiriman ulang barang ke pembeli.",
    icon: Package,
    to: "/pengiriman-ulang",
    accent: "ready",
  },
  {
    title: "FU Taskforce Dispatched",
    description: "Request yang sudah dapat nomor resi baru dari Tim Gudang, PIC akun Anda.",
    icon: Truck,
    to: "/dispatched",
    accent: "sent",
  },
  {
    title: "Update JNE",
    description: "Tim JNE mengisi nama penerima, nomor resi terbaru, dan ongkir.",
    icon: FileText,
    to: "/update-jne",
    accent: "done",
  },
];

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
  const q = query.trim().toLowerCase();
  const cards = q
    ? CARDS.filter(
        (c) => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q),
      )
    : CARDS;

  return (
    <div className="min-h-screen bg-surface pb-16">
      <section className="relative overflow-hidden border-b border-border bg-background px-6 py-12 text-center md:py-20">
        <div className="absolute -left-24 -top-24 size-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="absolute -right-20 top-12 size-64 rounded-full bg-status-ready/10 blur-3xl" />
        <div className="relative">
          <BrandLogo className="mx-auto h-36 w-72 md:h-48 md:w-[26rem]" />
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-foreground md:text-5xl">
            How Can We Help You ?
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
            Komplain lagi ? Yukk Tarik Nafas
          </p>
          <label className="mx-auto mt-10 flex w-full max-w-2xl items-center gap-4 rounded-2xl border border-input bg-background px-6 py-4 shadow-sm transition-shadow focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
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

      <section className="mx-auto w-full max-w-7xl px-4 pt-12">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {cards.map((card) => {
            const style = ACCENT_STYLES[card.accent];
            const body = (
              <>
                <div
                  className={`absolute -right-10 -top-10 size-40 rounded-full ${style.glow} blur-2xl transition-opacity duration-500 opacity-0 group-hover:opacity-100`}
                />
                <span
                  className={`relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl ${style.icon} shadow-sm transition-transform duration-300 group-hover:scale-110`}
                >
                  {card.image ? (
                    <img
                      src={card.image}
                      alt={card.title}
                      className="size-full object-contain p-1"
                      loading="lazy"
                    />
                  ) : (
                    <card.icon className="size-10" />
                  )}
                </span>
                <div className="relative mt-7 min-w-0 flex-1">
                  <h3 className="text-xl font-semibold text-card-foreground leading-snug">
                    {card.title}
                  </h3>
                  <p className="mt-3 line-clamp-2 text-base text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <span className="relative mt-6 flex items-center gap-2 text-base font-medium text-primary opacity-80 transition-all group-hover:opacity-100">
                  Buka
                  <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </>
            );
            return card.to ? (
              <Link
                key={card.title}
                to={card.to}
                className="group relative flex min-h-72 flex-col rounded-3xl border border-border bg-card p-8 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/20 hover:shadow-xl"
              >
                {body}
              </Link>
            ) : (
              <div
                key={card.title}
                className="group relative flex min-h-72 flex-col rounded-3xl border border-border bg-card p-8 opacity-80"
              >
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
