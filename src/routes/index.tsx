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

type ServiceCard = {
  title: string;
  description: string;
  icon: LucideIcon;
  to?: string;
};

const CARDS: ServiceCard[] = [
  {
    title: "Task Force Follow Up Case",
    description: "Tindak lanjut kasus oleh tim task force hingga tuntas.",
    icon: ClipboardList,
    to: "/task-force",
  },
  {
    title: "Follow Up Case Heron & CCTV",
    description: "Penelusuran kasus melalui tim Heron dan bukti rekaman CCTV.",
    icon: Cctv,
    to: "/heron",
  },
  {
    title: "Pengiriman Ulang",
    description: "Ajukan dan pantau pengiriman ulang barang ke pembeli.",
    icon: Package,
    to: "/pengiriman-ulang",
  },
  {
    title: "FU Taskforce Dispatched",
    description: "Request yang sudah dapat nomor resi baru dari Tim Gudang, PIC akun Anda.",
    icon: Truck,
    to: "/dispatched",
  },
  {
    title: "Update JNE",
    description: "Tim JNE mengisi nama penerima, nomor resi terbaru, dan ongkir.",
    icon: FileText,
    to: "/update-jne",
  },
];

function HomePage() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const cards = q
    ? CARDS.filter(
        (c) => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q),
      )
    : CARDS;

  return (
    <div className="space-y-10">
      <section className="-mx-4 -mt-4 flex flex-col items-center gap-6 bg-navy px-6 py-16 text-center md:-mx-6 md:-mt-6 md:py-24">
        <h1 className="text-3xl font-bold text-white md:text-4xl">Ada yang bisa kami bantu?</h1>
        <label className="flex w-full max-w-xl items-center gap-2 rounded-lg bg-background px-4 py-3 shadow-sm">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari layanan atau form"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      </section>

      <section className="mx-auto grid w-full max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const body = (
            <>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <card.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {card.title}
                  {card.to && <ArrowRight className="size-3.5 text-brand" />}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {card.description}
                </span>
              </span>
            </>
          );
          return card.to ? (
            <Link
              key={card.title}
              to={card.to}
              className="flex items-start gap-3 rounded-xl border border-border bg-background p-5 transition-colors hover:border-brand hover:shadow-sm"
            >
              {body}
            </Link>
          ) : (
            <div
              key={card.title}
              className="flex items-start gap-3 rounded-xl border border-border bg-background p-5 opacity-80"
            >
              {body}
            </div>
          );
        })}
        {cards.length === 0 && (
          <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
            Tidak ada layanan yang cocok dengan pencarian.
          </p>
        )}
      </section>
    </div>
  );
}
