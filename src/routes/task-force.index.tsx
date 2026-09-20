import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Plus } from "lucide-react";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useTaskForce } from "@/lib/taskforce";

export const Route = createFileRoute("/task-force/")({
  head: () => ({
    meta: [
      { title: "Task Force Follow Up Case" },
      {
        name: "description",
        content:
          "Daftar Task Force Follow Up Case: nomor order, marketplace, brand, kategori case, dan jawaban Tim Gudang.",
      },
      { property: "og:title", content: "Task Force Follow Up Case" },
      {
        property: "og:description",
        content: "Kelola follow up case antara Customer Service dan Tim Gudang dalam satu halaman.",
      },
    ],
  }),
  component: TaskForceList,
});

function TaskForceList() {
  const { cases, acceptTfCase } = useTaskForce();
  const { role } = useStore();
  const navigate = useNavigate();

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Kembali ke Halaman Awal
        </Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Task Force Follow Up Case</h1>
          <p className="text-sm text-muted-foreground">
            {role === "cs"
              ? "Buat case baru dan pantau jawaban Tim Gudang."
              : "Jawab case yang dikirim Customer Service."}
          </p>
        </div>
        {role === "cs" && (
          <Button asChild>
            <Link to="/task-force/buat">
              <Plus className="size-4" />
              Buat Case
            </Link>
          </Button>
        )}
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-background p-4">
        <h2 className="text-base font-semibold">Daftar Case</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">No. Case</th>
                <th className="py-2 pr-3 font-medium">No. Order</th>
                <th className="py-2 pr-3 font-medium">Marketplace</th>
                <th className="py-2 pr-3 font-medium">Brand</th>
                <th className="py-2 pr-3 font-medium">Agent</th>
                <th className="py-2 pr-3 font-medium">Kategori</th>
                <th className="py-2 pr-3 font-medium">Status Gudang</th>
                <th className="py-2 pr-3 font-medium">Dibuat</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr key={c.id} className="border-b border-border/60 last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{c.id}</td>
                  <td className="py-2.5 pr-3">{c.orderNo}</td>
                  <td className="py-2.5 pr-3">{c.marketplace}</td>
                  <td className="py-2.5 pr-3">{c.brand}</td>
                  <td className="py-2.5 pr-3">{c.agentName}</td>
                  <td className="py-2.5 pr-3">{c.caseCategory}</td>
                  <td className="py-2.5 pr-3">
                    {c.status ? (
                      <span className="rounded-full bg-status-done-soft px-2 py-0.5 text-xs font-medium text-status-done">
                        {c.status}
                      </span>
                    ) : (
                      <span className="rounded-full bg-status-wait-soft px-2 py-0.5 text-xs font-medium text-status-wait">
                        Menunggu Gudang
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                    {formatDateTime(c.createdAt)}
                  </td>
                  <td className="py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      {role === "gudang" && !c.adminName ? (
                        <>
                          <AcceptAdminDialog
                            ticket={c.id}
                            onAccept={(admin) => {
                              acceptTfCase(c.id, admin);
                              navigate({ to: "/task-force/$id", params: { id: c.id } });
                            }}
                          />
                          <Button size="sm" variant="outline" disabled title="Kerjakan dulu untuk membuka detail">
                            Detail
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <Link to="/task-force/$id" params={{ id: c.id }}>
                            Detail
                          </Link>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {cases.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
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
