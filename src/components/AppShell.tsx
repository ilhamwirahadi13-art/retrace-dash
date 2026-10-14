import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { UserRound, Bell, Users, History, Home, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { useDispatchFlow } from "@/lib/dispatch";
import { useTaskForce } from "@/lib/taskforce";
import { useHeron } from "@/lib/heron";
import { dispatchedQueue, jneQueue } from "@/lib/work-queue";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/types";

const MENUS: Record<Role, { label: string; to: string; icon: typeof Home }[]> = {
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
  const navigate = useNavigate();
  const { role, requests, actorName, currentAccount, setCurrentAccountId } = useStore();
  const { entries } = useDispatchFlow();
  const { cases: tfCases } = useTaskForce();
  const { cases: heronCases } = useHeron();
  const position = currentAccount?.position;
  // Admin Fulfillment: badge lonceng kuning menghitung semua case yang belum di-assign
  // (Assigned) di ketiga modul — muncul otomatis tanpa perlu klik lonceng, dan baru
  // hilang setelah case-nya diterima/di-assign.
  const notifCount = useMemo(
    () =>
      position === "Dispatched"
        ? dispatchedQueue(requests, entries).length
        : position === "JNE"
          ? jneQueue(requests, entries).length
          : position === "Admin Fulfillment"
        ? requests.filter((r) => !r.acceptedAt).length +
          tfCases.filter((c) => !c.adminName).length +
          heronCases.filter((c) => !c.adminName).length
        : 0,
    [position, requests, entries, tfCases, heronCases],
  );
  const notifTarget = position === "Dispatched" ? "/dispatched" : position === "JNE" ? "/update-jne" : role === "gudang" ? "/gudang" : "/pengiriman-ulang";

  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Riwayat Saya menyesuaikan kartu/halaman yang sedang dibuka.
  const riwayatModul =
    pathname.startsWith("/task-force")
      ? ("task-force" as const)
      : pathname.startsWith("/heron")
        ? ("heron" as const)
        : pathname.startsWith("/dispatched")
          ? ("dispatched" as const)
          : pathname.startsWith("/update-jne")
            ? ("jne" as const)
        : pathname.startsWith("/pengiriman-ulang") ||
            pathname.startsWith("/request") ||
            pathname.startsWith("/cs") ||
            pathname.startsWith("/gudang")
          ? ("pengiriman-ulang" as const)
          : position === "Dispatched" ? ("dispatched" as const) : position === "JNE" ? ("jne" as const) : undefined;

  const isKoordinator = currentAccount?.position === "Koordinator";
  const menu = useMemo(
    () => MENUS[role].filter((item) => item.to !== "/akun" || isKoordinator),
    [role, isKoordinator],
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex min-h-screen bg-surface">
      {sidebarOpen && (
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-4 py-4">
          <BrandLogo className="h-16 w-40 object-left" />
          <p className="mt-1 pl-2 text-xs font-medium text-muted-foreground">
            {role === "cs" ? "Customer Care" : "Admin Fulfillment"}
          </p>
        </div>
        <nav className="flex flex-col gap-1 px-3 py-2">
          {menu.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.label}
                to={item.to}
                {...(item.to === "/riwayat"
                  ? { search: riwayatModul ? { modul: riwayatModul } : {} }
                  : {})}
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
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background/95 px-3 py-2.5 backdrop-blur md:flex md:justify-between md:px-6 md:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label={sidebarOpen ? "Tutup menu" : "Buka menu"}
              title={sidebarOpen ? "Tutup menu" : "Buka menu"}
              className="hidden md:inline-flex"
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            </Button>
            <BrandLogo className="h-10 w-24 object-left md:hidden" />
          </div>
          <span className="hidden text-sm text-muted-foreground md:block">
            PROVIO - CUSTOMER CARE
          </span>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {position === "Admin Fulfillment" ? (
              notifCount > 0 ? (
                <Link
                  to={notifTarget}
                  aria-label={`${notifCount} case belum di-assign — buka daftar`}
                  title={`${notifCount} case belum di-assign`}
                  className="flex min-h-8 items-center justify-center rounded-full bg-status-wait px-3 text-xs font-semibold text-white"
                >
                  {notifCount}
                </Link>
              ) : null
            ) : (
              <Link
                to={notifTarget}
                aria-label={position === "Dispatched" || position === "JNE" ? `${notifCount} pekerjaan belum dikerjakan — buka daftar` : "Notifikasi"}
                className="relative flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted md:size-9"
              >
                <Bell className="size-4" />
                {notifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-status-issue px-1 text-[10px] leading-4 font-semibold text-primary-foreground">
                    {notifCount}
                  </span>
                )}
              </Link>
            )}
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                <UserRound className="size-4" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{actorName}</p>
                <p className="text-[11px] text-muted-foreground">
                  {currentAccount?.position ?? (role === "cs" ? "Customer Service" : "Admin Fulfillment")}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Keluar"
              title="Keluar"
              onClick={() => {
                setCurrentAccountId(null);
                navigate({ to: "/login", replace: true });
              }}
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3 pb-24 sm:p-4 sm:pb-24 md:p-6 md:pb-6">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_16px_oklch(0_0_0/0.06)] backdrop-blur md:hidden">
          {menu.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.label}
                to={item.to}
                {...(item.to === "/riwayat"
                  ? { search: riwayatModul ? { modul: riwayatModul } : {} }
                  : {})}
                className={cn(
                  "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-2 text-[11px] font-medium text-muted-foreground",
                  active && "bg-brand-soft text-brand",
                )}
              >
                <item.icon className="size-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
