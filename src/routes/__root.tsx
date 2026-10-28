import type { ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { StoreProvider } from "@/lib/store";
import { TaskForceProvider } from "@/lib/taskforce";
import { HeronProvider } from "@/lib/heron";
import { DispatchProvider } from "@/lib/dispatch";

import { AppShell } from "@/components/AppShell";
import { Toaster } from "@/components/ui/sonner";
import { ChatNotifier } from "@/components/ChatNotifier";
import { ChatBubble } from "@/components/ChatBubble";
import { Button } from "@/components/ui/button";
import { isChunkLoadError, recoverBrowserChunk } from "@/lib/chunk-recovery";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const chunkFailure = isChunkLoadError(error);
  useEffect(() => {
    if (recoverBrowserChunk(error)) return;
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Halaman belum berhasil dimuat
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {chunkFailure ? "File halaman tidak tersedia atau koneksi terputus. Muat ulang untuk mencoba kembali." : "Terjadi kendala saat membuka halaman. Silakan coba lagi."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              if (chunkFailure) {
                window.location.reload();
                return;
              }
              router.invalidate();
              reset();
            }}
          >
            Muat ulang
          </Button>
          <Button variant="outline" asChild>
            <a href="/">Ke halaman utama</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { name: "google", content: "notranslate" },
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Web Customer Service — Pengiriman Ulang Barang" },
      {
        name: "description",
        content:
          "Aplikasi internal untuk mengelola request pengiriman ulang barang antara Customer Service dan Tim Operasional.",
      },
      { property: "og:title", content: "Web Customer Service — Pengiriman Ulang Barang" },
      {
        property: "og:description",
        content:
          "Kelola request pengiriman ulang barang secara cepat, terkontrol, dan terdokumentasi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id" translate="no" className="notranslate">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Halaman Utama & Login tampil polos tanpa sidebar/header.
  const bare = pathname === "/" || pathname === "/login";

  return (
    <QueryClientProvider client={queryClient}>
      <StoreProvider>
        <TaskForceProvider>
          <HeronProvider>
            <DispatchProvider>
            {bare ? (
              /* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */
              <Outlet />
            ) : (
              <AppShell>
                <Outlet />
              </AppShell>
            )}
            <ChatBubble />
            <ChatNotifier />
            <Toaster richColors position="bottom-right" />
            </DispatchProvider>
          </HeronProvider>
        </TaskForceProvider>
      </StoreProvider>
    </QueryClientProvider>
  );
}
