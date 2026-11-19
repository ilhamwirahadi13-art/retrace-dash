import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, BellRing, CheckCircle2,
  PauseCircle, Clock, Download, Loader, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProcessBadge } from "@/components/ProcessBadge";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { PriorityBadge } from "@/components/PriorityBadge";
import { isCaseDone, sortByPriority } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime } from "@/lib/format";
import { downloadCsv, taskforceToCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";
import { canOpenFollowUpDispatched, canOpenTaskForceList, canViewTaskForceListCase, taskForceWorkPosition, isFollowUpDispatched, FOLLOW_UP_DISPATCHED } from "@/lib/follow-up-dispatched";
import { SlaBadge } from "@/lib/sla";
import { DateRangeFilter, dateRangeSuffix, emptyDateRange, inDateRange, type DateRange } from "@/components/DateRangeFilter";
import { useTaskForce } from "@/lib/taskforce";
import { taskForceRecapFields, taskForceStatusGroup as tfGroup } from "@/lib/taskforce-status";
import { useDispatchedWork } from "@/lib/use-dispatched-work";

type CaseStatusFilter = "all" | "waiting" | "pending" | "progress" | "done";

export function TaskForceList({ dispatchedFollowUp = false }: { dispatchedFollowUp?: boolean } = {}) {
  const { cases, ready, acceptTfCase } = useTaskForce();
  const { saveDispatched } = useDispatchedWork();
  const { role, actorName, currentAccount, accountsLoaded } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<CaseStatusFilter>("all");
  const [dateRange, setDateRange] = useState<DateRange>(emptyDateRange);
  const historyModule = dispatchedFollowUp ? FOLLOW_UP_DISPATCHED : "task-force";
  const visible = useMemo(
    () => currentAccount ? sortByPriority(
      cases.filter((c) => canViewTaskForceListCase(c, currentAccount, { role, actorName }, dispatchedFollowUp)),
      Date.now(),
      (c) => isFollowUpDispatched(c) ? "Dispatched" : c.status,
    ) : [],
    [cases, role, actorName, currentAccount, dispatchedFollowUp],
  );
  const filtered = useMemo(() => {
    const key = q.trim().toLowerCase();
    return visible
      .filter((c) => !isCaseDone(c))
      .filter((c) => inDateRange(c.createdAt, dateRange))
      .filter((c) => statusFilter === "all" || tfGroup(c) === statusFilter)
      .filter((c) =>
        !key || [c.orderNo, c.sku ?? "", c.id].some((v) => v.toLowerCase().includes(key)),
      );
  }, [visible, q, dateRange, statusFilter]);
  const counts = useMemo(
    () => ({
      waiting: visible.filter((c) => tfGroup(c) === "waiting").length,
      pending: visible.filter((c) => tfGroup(c) === "pending").length,
      progress: visible.filter((c) => tfGroup(c) === "progress").length,
      done: visible.filter((c) => tfGroup(c) === "done").length,
    }),
    [visible],
  );
  const isIncoming = (c: (typeof cases)[number]) => !isCaseDone(c) && currentAccount?.position === taskForceWorkPosition(c) && !(isFollowUpDispatched(c) ? c.handledByAccountId : c.adminName);
  const incoming = visible.filter(isIncoming);

  function downloadRekap() {
    if (!filtered.length) {
      toast.info("Tidak ada case untuk diunduh.");
      return;
    }
    const rows = filtered.map(taskForceRecapFields);
    downloadCsv(`rekap-${historyModule}-${new Date().toISOString().slice(0, 10)}${dateRangeSuffix(dateRange)}.csv`, taskforceToCsv(rows));
  }

  if (!currentAccount) return accountsLoaded ? <Navigate to="/login" /> : null;
  if (dispatchedFollowUp && !canOpenFollowUpDispatched(currentAccount?.position)) return <Navigate to="/" />;
  if (!dispatchedFollowUp && !canOpenTaskForceList(currentAccount?.position)) return <Navigate to="/" />;
  if (!ready) return <p role="status" className="py-8 text-sm text-muted-foreground">Memuat daftar case…</p>;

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
          <h1 className="text-xl font-bold">{dispatchedFollowUp ? "Follow Up Dispatched" : "Follow Up Case Customer"}</h1>
          {!dispatchedFollowUp && <p className="text-sm text-muted-foreground">
            Buat case baru dan pantau disini yaa.
          </p>}
        </div>
        {!dispatchedFollowUp && currentAccount.position !== "Admin Fulfillment" && !canOpenFollowUpDispatched(currentAccount.position) && (
          <Button asChild>
            <Link to="/task-force/buat">
              <Plus className="size-4" />
              Buat Case
            </Link>
          </Button>
        )}
      </div>

      {incoming.length > 0 && (
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <BellRing className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong>{incoming.length} case baru</strong> dari Customer Service menunggu
            dikerjakan {currentAccount.position === "Dispatched" ? "tim Dispatched" : "Tim Operasional"}.
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Button type="button" variant="ghost" aria-pressed={statusFilter === "waiting"} onClick={() => setStatusFilter("waiting")} className={`h-auto min-w-0 flex-col items-stretch rounded-lg border bg-background p-3 text-left hover:bg-background sm:p-4 ${statusFilter === "waiting" ? "border-brand ring-2 ring-brand/30" : "border-border hover:border-brand/50"}`}>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-wait-soft text-status-wait">
              <Clock className="size-4" />
            </span>
            Waiting
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.waiting}</p>
          <p className="text-[11px] text-muted-foreground">Belum dikerjakan</p>
        </Button>
        <Button type="button" variant="ghost" aria-pressed={statusFilter === "progress"} onClick={() => setStatusFilter("progress")} className={`h-auto min-w-0 flex-col items-stretch rounded-lg border bg-background p-3 text-left hover:bg-background sm:p-4 ${statusFilter === "progress" ? "border-brand ring-2 ring-brand/30" : "border-border hover:border-brand/50"}`}>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-process-soft text-status-process">
              <Loader className="size-4" />
            </span>
            On Progress
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.progress}</p>
          <p className="text-[11px] text-muted-foreground">Sedang dikerjakan</p>
        </Button>
        <Button type="button" variant="ghost" aria-pressed={statusFilter === "pending"} onClick={() => setStatusFilter("pending")} className={`h-auto min-w-0 flex-col items-stretch rounded-lg border bg-background p-3 text-left hover:bg-background sm:p-4 ${statusFilter === "pending" ? "border-brand ring-2 ring-brand/30" : "border-border hover:border-brand/50"}`}>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-issue-soft text-status-issue">
              <PauseCircle className="size-4" />
            </span>
            Pending
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.pending}</p>
          <p className="text-[11px] text-muted-foreground">Stok kosong, postponed, GWP</p>
        </Button>
        <Button type="button" variant="ghost" onClick={() => navigate({ to: "/riwayat", search: { modul: historyModule, status: "done" } })} className="h-auto min-w-0 flex-col items-stretch rounded-lg border border-border bg-background p-3 text-left hover:bg-background hover:border-brand/50 sm:p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-status-done-soft text-status-done">
              <CheckCircle2 className="size-4" />
            </span>
            Done
          </div>
          <p className="mt-2 text-2xl font-bold">{counts.done}</p>
          <p className="text-[11px] text-muted-foreground">Sudah selesai</p>
        </Button>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <h2 className="text-base font-semibold">Daftar Case</h2>
          <Button asChild variant="outline" size="sm"><Link to="/riwayat" search={{ modul: historyModule }}>Riwayat Saya</Link></Button>
          <Button variant="outline" size="sm" onClick={downloadRekap} className="w-full sm:w-auto">
            <Download className="size-4" />
            Unduh Rekap
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="relative min-w-0">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Cari SKU, no order, atau no case..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as CaseStatusFilter)}>
            <SelectTrigger aria-label="Filter status" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="waiting">Waiting</SelectItem>
              <SelectItem value="progress">On Progress</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
        <div className="overflow-x-auto overscroll-x-contain rounded-lg border border-border">
          <Table className="min-w-[1200px]">
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>No. Case</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>No. Order</TableHead>
                <TableHead>Marketplace</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Agent</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Tim Pengerjaan</TableHead>
                <TableHead>Status Case</TableHead>
                <TableHead>Status Orderan</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Dibuat</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id} className={isIncoming(c) ? "bg-status-wait-soft/40" : undefined}>
                  <TableCell className="whitespace-nowrap font-medium">
                    <span className="inline-flex items-center gap-2">
                      {c.id}
                      {isIncoming(c) && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-status-issue px-2 py-0.5 text-[10px] font-semibold text-white">
                          <BellRing className="size-3" /> Baru
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell><PriorityBadge priority={c.priority} /></TableCell>
                  <TableCell className="whitespace-nowrap">{c.orderNo}</TableCell>
                  <TableCell>{c.marketplace}</TableCell>
                  <TableCell>{c.brand}</TableCell>
                  <TableCell>{c.agentName}</TableCell>
                  <TableCell>{c.caseCategory}</TableCell>
                  <TableCell>{taskForceWorkPosition(c)}</TableCell>
                  <TableCell>
                    <ProcessBadge
                      kind="tf-status"
                      status={c.status ?? c.progress}
                    />
                    {c.pendingReason && !c.status && (
                      <span className="ml-1 inline-flex whitespace-nowrap rounded-md bg-status-issue-soft px-2 py-0.5 text-xs font-semibold text-status-issue">
                        Pending: {c.pendingReason}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {c.status === "Done" ? (
                      <span className="inline-flex rounded-md bg-status-done-soft px-2 py-0.5 text-xs font-semibold text-status-done">Done Pengiriman</span>
                    ) : c.status === "Cancel" ? (
                      <span className="inline-flex rounded-md bg-status-issue-soft px-2 py-0.5 text-xs font-semibold text-status-issue">Cancel</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <SlaBadge createdAt={c.createdAt} doneAt={c.answeredAt} priority={c.priority} status={isFollowUpDispatched(c) ? "Dispatched" : undefined} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDateTime(c.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      {isIncoming(c) && (isFollowUpDispatched(c) ? (
                        <AcceptAdminDialog ticket={c.id} dispatched onAccept={async (assigneeName) => {
                          if (!await saveDispatched(c.id, { kind: "assign", assigneeName })) return false;
                          void navigate({ to: "/task-force/$id", params: { id: c.id }, search: dispatchedFollowUp ? { antrean: FOLLOW_UP_DISPATCHED } : {} });
                          return true;
                        }} />
                      ) : (
                        <AcceptAdminDialog ticket={c.id} onAccept={(admin) => { acceptTfCase(c.id, admin); navigate({ to: "/task-force/$id", params: { id: c.id } }); }} />
                      ))}
                      <Button variant="outline" size="sm" asChild>
                        <Link to="/task-force/$id" params={{ id: c.id }} search={dispatchedFollowUp ? { antrean: FOLLOW_UP_DISPATCHED } : {}}>Detail</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada case.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
