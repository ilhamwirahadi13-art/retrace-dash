import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BellRing, CheckCircle2, Clock, Download, Loader, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProcessBadge } from "@/components/ProcessBadge";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { PriorityBadge } from "@/components/PriorityBadge";
import { sortByPriority } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { downloadCsv, taskforceToCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";
import { canViewCase } from "@/lib/access";
import { SlaBadge } from "@/lib/sla";
import { DateRangeFilter, dateRangeSuffix, emptyDateRange, inDateRange, type DateRange } from "@/components/DateRangeFilter";
import { tfStatusLabel, useTaskForce, type TfCase } from "@/lib/taskforce";

export const Route = createFileRoute("/task-force/")({
  head: () => ({
    meta: [
      { title: "Task Force Follow Up Case" },
      {
        name: "description",
        content:
          "Daftar Task Force Follow Up Case: nomor order, marketplace, brand, kategori case, dan jawaban Tim Operasional.",
      },
      { property: "og:title", content: "Task Force Follow Up Case" },
      {
        property: "og:description",
        content: "Kelola follow up case antara Customer Service dan Tim Operasional dalam satu halaman.",
      },
    ],
  }),
  component: TaskForceList,
});

function tfGroup(c: TfCase): "waiting" | "progress" | "done" {
  if (c.status || c.progress === "Selesai") return "done";
  if (c.adminName || c.progress === "Diterima" || c.progress === "Sedang Diproses") return "progress";
  return "waiting";
}

function TaskForceList() {
  const { cases, acceptTfCase } = useTaskForce();
  const { role, actorName, currentAccount } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>(emptyDateRange);
  const showIncomingNotice = currentAccount?.position === "Admin Fulfillment";
  const visible = useMemo(
    () =>
      sortByPriority(cases).filter((c) =>
        canViewCase(
          { createdByName: c.createdByName, handledBy: c.adminName },
          { role, actorName, position: currentAccount?.position },
        ),
      ),
    [cases, role, actorName, currentAccount?.position],
  );
  const filtered = useMemo(() => {
    const key = q.trim().toLowerCase();
    return visible
      .filter((c) => inDateRange(c.createdAt, dateRange))
      .filter((c) =>
        !key || [c.orderNo, c.sku ?? "", c.id].some((v) => v.toLowerCase().includes(key)),
      );
  }, [visible, q, dateRange]);
  const counts = useMemo(
    () => ({
      waiting: visible.filter((c) => tfGroup(c) === "waiting").length,
      progress: visible.filter((c) => tfGroup(c) === "progress").length,
      done: visible.filter((c) => tfGroup(c) === "done").length,
    }),
    [visible],
  );
  const incoming = visible.filter((c) => !c.adminName);

  function downloadRekap() {
    if (!filtered.length) {
      toast.info("Tidak ada case untuk diunduh.");
      return;
    }
    const rows = filtered.map((c) => ({
      ...c,
      statusLabel: tfStatusLabel(c.status ?? c.progress),
      orderStatus: c.status === "Done" ? "Done Pengiriman" : c.status === "Cancel" ? "Cancel" : "",
      adminName: c.adminDisplayName || c.adminName,
    }));
    downloadCsv(`rekap-task-force-${new Date().toISOString().slice(0, 10)}${dateRangeSuffix(dateRange)}.csv`, taskforceToCsv(rows));
  }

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
          <h1 className="text-xl font-bold">Follow Up Case Customer</h1>
          <p className="text-sm text-muted-foreground">
            {role === "cs"
              ? "Buat case baru dan pantau disini yaa."
              : "\n"}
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

      {incoming.length > 0 && showIncomingNotice && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <BellRing className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>{incoming.length} case baru</strong> dari Customer Service menunggu
            dikerjakan Tim Operasional.
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-wait-soft text-status-wait">
              <Clock className="size-4" />
            </span>
            Waiting
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.waiting}</p>
          <p className="text-[11px] text-muted-foreground">Belum diproses tim admin</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-process-soft text-status-process">
              <Loader className="size-4" />
            </span>
            On Progress
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.progress}</p>
          <p className="text-[11px] text-muted-foreground">Sedang dikerjakan</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-done-soft text-status-done">
              <CheckCircle2 className="size-4" />
            </span>
            Done
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.done}</p>
          <p className="text-[11px] text-muted-foreground">Sudah selesai</p>
        </div>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <h2 className="text-base font-semibold">Daftar Case</h2>
          <Button variant="outline" size="sm" onClick={downloadRekap} className="w-full sm:w-auto">
            <Download className="size-4" />
            Unduh Rekap
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Cari SKU, no order, atau no case..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">No. Case</th>
                <th className="py-2 pr-3 font-medium">Priority</th>
                <th className="py-2 pr-3 font-medium">No. Order</th>
                <th className="py-2 pr-3 font-medium">Marketplace</th>
                <th className="py-2 pr-3 font-medium">Brand</th>
                <th className="py-2 pr-3 font-medium">Agent</th>
                <th className="py-2 pr-3 font-medium">Kategori</th>
                <th className="py-2 pr-3 font-medium">Status Case</th>
                <th className="py-2 pr-3 font-medium">Status Orderan</th>
                <th className="py-2 pr-3 font-medium">SLA</th>
                <th className="py-2 pr-3 font-medium">Dibuat</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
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
                  <td className="py-2.5 pr-3"><PriorityBadge priority={c.priority} /></td>
                  <td className="py-2.5 pr-3">{c.orderNo}</td>
                  <td className="py-2.5 pr-3">{c.marketplace}</td>
                  <td className="py-2.5 pr-3">{c.brand}</td>
                  <td className="py-2.5 pr-3">{c.agentName}</td>
                  <td className="py-2.5 pr-3">{c.caseCategory}</td>
                  <td className="py-2.5 pr-3">
                    <ProcessBadge
                      kind="tf-status"
                      status={c.status ?? c.progress}
                    />
                  </td>
                  <td className="py-2.5 pr-3">
                    {c.status === "Done" ? (
                      <span className="inline-flex rounded-md bg-status-done-soft px-2 py-0.5 text-xs font-semibold text-status-done">Done Pengiriman</span>
                    ) : c.status === "Cancel" ? (
                      <span className="inline-flex rounded-md bg-status-issue-soft px-2 py-0.5 text-xs font-semibold text-status-issue">Cancel</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <SlaBadge createdAt={c.createdAt} doneAt={c.answeredAt} priority={c.priority} />
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                    {formatDateTime(c.createdAt)}
                  </td>
                  <td className="py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      {role === "gudang" && !c.adminName ? (
                        <>
                          <AcceptAdminDialog ticket={c.id} onAccept={(admin) => { acceptTfCase(c.id, admin); navigate({ to: "/task-force/$id", params: { id: c.id } }); }} />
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
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-sm text-muted-foreground">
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
