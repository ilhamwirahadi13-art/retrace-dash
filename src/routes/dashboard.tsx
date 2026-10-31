import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard Pengiriman Ulang — Provio Care" },
      { name: "description", content: "Pantau case pengiriman ulang dan konfirmasi Follow Up Customer di Provio Care." },
      { property: "og:title", content: "Dashboard Pengiriman Ulang — Provio Care" },
      { property: "og:description", content: "Pantau case pengiriman ulang dan konfirmasi Follow Up Customer di Provio Care." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardRedirect,
});

function DashboardRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate({ to: "/pengiriman-ulang", replace: true });
  }, [navigate]);
  return null;
}
