import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  UserRound,
  Bell,
  Users,
  History,
  Home,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { BrandLogo } from "@/components/BrandLogo";

import type { Role } from "@/lib/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MENUS: Record<Role, { label: string; to: string; icon: typeof LayoutDashboard }[]> = {
  cs: [
    { label: "Halaman Utama", to: "/", icon: Home },
    { label: "Riwayat Saya", to: "/riwayat", icon: History },
    { label: "Kelola Akun", to: "/akun", icon: Users },
  ],
  gudang: [
    { label: "Halaman Utama", to: "/", icon: Home },
    { label: "Riwayat Saya", to: "/riwayat", icon: History },
    { label: "Kelola Akun", to: "/akun", icon: Users },
  ],
};

export function AppShell({ children }: { children: ReactNode }) {
  const { role, setRole, requests, actorName, currentAccount, gudangSeenAt, markGudangSeen } =
    useStore();
  // Tim Gudang: badge lonceng hanya menghitung request masuk yang belum dilihat;
  // begitu lonceng diklik, notifikasi dianggap sudah dibaca.
  const notifCount = useMemo(
    () =>
      role === "gudang"
        ? requests.filter((r) => !gudangSeenAt || r.createdAt > gudangSeenAt).length
        : requests.filter((r) => r.acceptedAt && r.status === "Menunggu Diproses").length,
    [role, requests, gudangSeenAt],
  );
  const notifTarget = role === "gudang" ? "/gudang" : "/pengiriman-ulang";

  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const menu = MENUS[role];

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-4 py-4">
          <BrandLogo className="h-16 w-40 object-left" />
          <p className="mt-1 pl-2 text-xs font-medium text-muted-foreground">
            {role === "cs" ? "Customer Service" : "Admin Fulfillment"}
          </p>
        </div>
        <nav className="flex flex-col gap-1 px-3 py-2">
          {menu.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-brand-soft hover:text-brand",
                  active && "bg-brand-soft font-medium text-brand hover:bg-brand-soft",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-background px-4 py-3 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <BrandLogo className="h-11 w-28 object-left" />
          </div>
          <span className="hidden text-sm text-muted-foreground md:block">
            Web Customer Service — Pengiriman Ulang Barang
          </span>
          <div className="flex items-center gap-3">
            <Link
              to={notifTarget}
              aria-label="Notifikasi"
              onClick={() => {
                if (role === "gudang") markGudangSeen();
              }}
              className="relative flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <Bell className="size-4" />
              {notifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-status-issue px-1 text-[10px] leading-4 font-semibold text-white">
                  {notifCount}
                </span>
              )}
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                <UserRound className="size-4" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{actorName}</p>
                <p className="text-[11px] text-muted-foreground">
                  {currentAccount?.position ?? (role === "cs" ? "Customer Service" : "Tim Gudang")}
                </p>
              </div>
            </div>
            <Select
              value={role}
              onValueChange={(v) => {
                const next = v as Role;
                setRole(next);
                // Tetap di halaman utama jika sedang di sana; selain itu arahkan ke dashboard peran.
                const target = pathname === "/" ? "/" : next === "cs" ? "/pengiriman-ulang" : "/gudang";
                navigate({ to: target });
              }}
            >
              <SelectTrigger className="w-[170px]">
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
