import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BellRing, Plus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { ProcessBadge } from "@/components/ProcessBadge";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { PriorityBadge } from "@/components/PriorityBadge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { canViewCase } from "@/lib/access";
import { heronStatusOf, useHeron } from "@/lib/heron";

export const Route = createFileRoute("/heron/")({
  head: () => ({
    meta: [
      { title: "Follow Up Case Heron & CCTV" },
      {
        name: "description",
        content:
          "Daftar follow up case Heron & CCTV: nomor order, marketplace, brand, agent, history Heron, dan rekaman CCTV.",
      },
      { property: "og:title", content: "Follow Up Case Heron & CCTV" },
      {
        property: "og:description",
        content: "Koordinasi Customer Service dan Tim Operasional untuk penelusuran Heron dan CCTV.",
      },
    ],
  }),
  component: HeronList,
});

function HeronList() {
  const { cases, acceptHeronCase } = useHeron();
  const { role, actorName, currentAccount } = useStore();
  const navigate = useNavigate();
  const showIncomingNotice = currentAccount?.position === "Admin Fulfillment";
  const visible = cases.filter((c) =>
    canViewCase(
      { createdByName: c.createdByName, handledBy: c.adminName },
      { role, actorName, position: currentAccount?.position },
    ),
  );
  const incoming = visible.filter((c) => !c.adminName);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Kembali ke Halaman Awal
        </Link>
      </Button>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold">Follow Up Case Heron &amp; CCTV</h1>
          <p className="text-sm text-muted-foreground">
            {role === "cs"
              ? "Buat case baru dan pantau disini yaa"
              : "\n"}
          </p>
        </div>
        {role === "cs" && (
          <Button asChild>
            <Link to="/heron/buat">
              <Plus className="size-4" />
              Buat Case
            </Link>
          </Button>
        )}
      </div>

      {incoming.length > 0 && showIncomingNotice && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <BellRing className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>{incoming.length} case baru</strong> dari Customer Care menunggu
            dikerjakan Tim Operasional.
          </span>
        </div>
      )}

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <h2 className="text-base font-semibold">Daftar Case</h2>
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">No. Case</th>
                <th className="py-2 pr-3 font-medium">No. Order</th>
                <th className="py-2 pr-3 font-medium">Marketplace</th>
                <th className="py-2 pr-3 font-medium">Brand</th>
                <th className="py-2 pr-3 font-medium">Agent</th>
                <th className="py-2 pr-3 font-medium">Status Case</th>
                <th className="py-2 pr-3 font-medium">Dibuat</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className={`border-b border-border/60 last:border-0${showIncomingNotice && !c.adminName ? " bg-status-wait-soft/40" : ""}`}>
                  <td className="py-2.5 pr-3 font-medium">
                    <span className="inline-flex items-center gap-2">
                      {c.id}
                      {showIncomingNotice && !c.adminName && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-status-issue px-2 py-0.5 text-[10px] font-semibold text-white">
                          <BellRing className="size-3" /> Baru
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">{c.orderNo}</td>
                  <td className="py-2.5 pr-3">{c.marketplace}</td>
                  <td className="py-2.5 pr-3">{c.brand}</td>
                  <td className="py-2.5 pr-3">{c.agentName}</td>
                  <td className="py-2.5 pr-3">
                    <ProcessBadge kind="heron" status={heronStatusOf(c)} />
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                    {formatDateTime(c.createdAt)}
                  </td>
                  <td className="py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      {role === "gudang" && !c.adminName ? (
                        <>
                          <Button
                            size="sm"
                            className="relative"
                            onClick={() => {
                              acceptHeronCase(c.id, actorName);
                              toast.success(`${c.id} diterima oleh ${actorName}`);
                              navigate({ to: "/heron/$id", params: { id: c.id } });
                            }}
                          >
                            <Wrench className="size-4" />
                            Kerjakan
                            <span className="absolute -top-1 -right-1 flex size-2.5">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-issue opacity-75" />
                              <span className="relative inline-flex size-2.5 rounded-full bg-status-issue" />
                            </span>
                          </Button>
                          <Button size="sm" variant="outline" disabled title="Kerjakan dulu untuk membuka detail">
                            Detail
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <Link to="/heron/$id" params={{ id: c.id }}>
                            Detail
                          </Link>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada case.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
