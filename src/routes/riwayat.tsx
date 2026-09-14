import { createFileRoute, Link } from "@tanstack/react-router";
import { RequestTable } from "@/components/RequestTable";
import { MetricCards } from "@/components/MetricCards";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/riwayat")({
  head: () => ({
    meta: [
      { title: "Riwayat Akun Saya — Pengiriman Ulang Barang" },
      {
        name: "description",
        content:
          "Riwayat request pengiriman ulang dan aktivitas yang hanya berkaitan dengan akun yang sedang aktif.",
      },
      { property: "og:title", content: "Riwayat Akun Saya — Pengiriman Ulang Barang" },
      {
        property: "og:description",
        content: "Lihat request dan aktivitas milik akun Anda sendiri.",
      },
    ],
  }),
  component: RiwayatPage,
});

function RiwayatPage() {
  const { requests, currentAccount, actorName } = useStore();

  const mine = requests.filter(
    (r) =>
      (currentAccount && r.createdBy === currentAccount.id) || r.createdByName === actorName,
  );

  const activity = requests
    .flatMap((r) =>
      r.history.filter((h) => h.actor === actorName).map((h) => ({ ...h, ticket: r.ticket })),
    )
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Riwayat Akun Saya</h1>
        <p className="text-sm text-muted-foreground">
          Hanya menampilkan request dan aktivitas milik {actorName}
          {currentAccount ? ` (${currentAccount.position})` : ""}.
        </p>
      </div>

      <MetricCards rows={mine} />

      <section className="space-y-3 rounded-xl border border-border bg-background p-4">
        <h2 className="text-base font-semibold">Request yang Saya Buat</h2>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada request dari akun ini.{" "}
            <Link to="/cs/buat-request" className="text-brand underline">
              Buat request
            </Link>
          </p>
        ) : (
          <RequestTable rows={mine} actionLabel="Detail" />
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-background p-5">
        <h2 className="text-base font-semibold">Aktivitas Saya</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada aktivitas tercatat.</p>
        ) : (
          <ol className="space-y-3">
            {activity.map((h, i) => (
              <li key={`${h.ticket}-${i}`} className="relative pl-6">
                <span className="absolute top-1.5 left-0 size-2.5 rounded-full bg-brand" />
                <p className="text-sm font-medium">
                  {h.status ?? "Catatan koordinasi"} —{" "}
                  <Link
                    to="/request/$ticket"
                    params={{ ticket: h.ticket }}
                    className="text-brand underline"
                  >
                    {h.ticket}
                  </Link>
                </p>
                <p className="text-xs text-muted-foreground">{formatDateTime(h.at)}</p>
                {h.note && <p className="mt-1 text-sm text-foreground/80">{h.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
