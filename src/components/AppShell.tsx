import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  PackageCheck,
  PackagePlus,
  Package,
  Warehouse,
  UserRound,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { ACTOR, type Role } from "@/lib/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MENUS: Record<Role, { label: string; to: string; icon: typeof LayoutDashboard }[]> = {
  cs: [
    { label: "Dashboard", to: "/", icon: LayoutDashboard },
    { label: "Buat Request", to: "/cs/buat-request", icon: PackagePlus },
    { label: "Daftar Request", to: "/cs/request", icon: ClipboardList },
    { label: "Laporan", to: "/laporan", icon: FileBarChart },
  ],
  gudang: [
    { label: "Dashboard", to: "/gudang", icon: LayoutDashboard },
    { label: "Proses Barang", to: "/gudang", icon: PackageCheck },
    { label: "Daftar Request", to: "/cs/request", icon: ClipboardList },
    { label: "Laporan", to: "/laporan", icon: FileBarChart },
  ],
};

export function AppShell({ children }: { children: ReactNode }) {
  const { role, setRole, requests } = useStore();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const pending = requests.filter((r) =>
    role === "cs"
      ? r.status === "Kendala" || r.status === "Dikirim"
      : r.status === "Menunggu Diproses" || r.status === "Sedang Diproses",
  ).length;

  const menu = MENUS[role];

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="hidden w-60 shrink-0 flex-col bg-navy text-white md:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand">
            {role === "cs" ? <Package className="size-5" /> : <Warehouse className="size-5" />}
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">{role === "cs" ? "CS" : "Gudang"}</p>
            <p className="text-[11px] text-white/60">Pengiriman Ulang</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1 px-3 py-2">
          {menu.map((item, i) => {
            const active = pathname === item.to && i !== 1;
            return (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75 transition-colors hover:bg-navy-light hover:text-white",
                  active && "bg-brand text-white hover:bg-brand",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/75">
            <Bell className="size-4" />
            Notifikasi
            {pending > 0 && (
              <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-status-issue text-[11px] font-semibold text-white">
                {pending}
              </span>
            )}
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-background px-4 py-3 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
              <Package className="size-4" />
            </span>
            <span className="text-sm font-semibold">Pengiriman Ulang</span>
          </div>
          <nav className="hidden gap-1 text-sm md:flex">
            {menu.slice(0, 1).map(() => null)}
            <span className="text-muted-foreground">
              Web Customer Service — Pengiriman Ulang Barang
            </span>
          </nav>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                <UserRound className="size-4" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{ACTOR[role]}</p>
                <p className="text-[11px] text-muted-foreground">
                  {role === "cs" ? "Customer Service" : "Tim Gudang"}
                </p>
              </div>
            </div>
            <Select
              value={role}
              onValueChange={(v) => {
                const next = v as Role;
                setRole(next);
                navigate({ to: next === "cs" ? "/" : "/gudang" });
              }}
            >
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cs">Customer Service</SelectItem>
                <SelectItem value="gudang">Tim Gudang</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
