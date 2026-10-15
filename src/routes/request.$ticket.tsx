import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { StatusActions } from "@/components/StatusActions";
import { StatusBadge } from "@/components/StatusBadge";
import { SlaBadge } from "@/lib/sla";
import { LiveChat } from "@/components/LiveChat";
import { DeleteCaseButton } from "@/components/DeleteCaseButton";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { useDispatchFlow } from "@/lib/dispatch";
import { canViewCase, canWorkCase, isCoordinator } from "@/lib/access";
import { CaseLocked } from "@/components/CaseLocked";
import { PackageCheck } from "lucide-react";

export const Route = createFileRoute("/request/$ticket")({
  head: ({ params }) => ({
    meta: [
      { title: `Detail Request ${params.ticket}` },
      {
        name: "description",
        content:
          "Detail request pengiriman ulang: data customer, detail pesanan, timeline riwayat status, nomor resi, dan catatan koordinasi.",
      },
      { property: "og:title", content: `Detail Request ${params.ticket}` },
      {
        property: "og:description",
        content:
          "Informasi lengkap, riwayat status, dan catatan koordinasi tiket pengiriman ulang.",
      },
    ],
  }),
  component: RequestDetail,
});

function Field({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="grid gap-0.5 py-1.5 text-sm sm:grid-cols-[110px_minmax(0,1fr)] sm:gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium break-words">{value}</span>
    </div>
  );
}

function RequestDetail() {
  const { ticket } = Route.useParams();
  const { requests, role, acceptRequest, deleteRequest, actorName, currentAccount } = useStore();
  const { entryOf } = useDispatchFlow();
  const router = useRouter();
  const request = requests.find((r) => r.ticket === ticket);
  const jne = entryOf(ticket)?.jne;


  if (!request) {
    return (
      <div className="rounded-xl border border-border bg-background p-10 text-center">
        <p className="font-semibold">Tiket {ticket} tidak ditemukan.</p>
        <Button asChild className="mt-4" variant="outline">
          <Link to={role === "cs" ? "/pengiriman-ulang" : "/gudang"}>Kembali ke dashboard</Link>
        </Button>
      </div>
    );
  }

  const owner = { createdByName: request.createdByName, handledBy: request.acceptedBy, handledByAccountId: request.acceptedByAccountId, completed: request.status === "Selesai" };
  const access = { role, actorName, position: currentAccount?.position, accountId: currentAccount?.id };
  if (!canViewCase(owner, access) || !canWorkCase(owner, access)) {
    return (
      <CaseLocked
        caseLabel={request.ticket}
        handledBy={request.acceptedByDisplay || request.acceptedBy}
        backTo={role === "cs" ? "/pengiriman-ulang" : "/gudang"}
        {...(!canViewCase(owner, access)
          ? { reason: "Case ini milik akun Customer Care lain." }
          : {})}
      />
    );
  }

  // Koordinator hanya monitoring & hapus case — tidak bisa menerima/memproses/chat.
  const monitoringOnly = isCoordinator(currentAccount?.position);

  if (role === "gudang" && !request.acceptedAt && !monitoringOnly) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <div className="rounded-xl border border-status-wait/30 bg-status-wait-soft px-6 py-5 text-sm text-status-wait">
          <p className="font-semibold">Request {request.ticket} belum dikerjakan.</p>
          <p className="mt-1">Tekan tombol Kerjakan untuk membuka detail request ini.</p>
        </div>
        <AcceptAdminDialog
          ticket={request.ticket}
          onAccept={(admin) => acceptRequest(request.ticket, admin)}
        />
        <Button variant="outline" size="sm" onClick={() => router.history.back()}>
          <ArrowLeft className="size-4" /> Kembali
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => router.history.back()}>
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold">Detail Request</h1>
            <p className="truncate text-sm text-muted-foreground">{request.ticket}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={request.status} />
          <SlaBadge
            createdAt={request.createdAt}
            doneAt={[...request.history].reverse().find((h) => h.status === "Selesai")?.at}
            priority={request.priority}
            status={request.status}
          />
          <StatusActions request={request} />
          <DeleteCaseButton caseLabel={request.ticket} onDelete={() => deleteRequest(request.ticket)} />
        </div>
      </div>

      {request.acceptedAt ? (
        <div className="rounded-xl border border-status-done/30 bg-status-done-soft px-4 py-3 text-sm text-status-done">
          Request diterima {request.acceptedByDisplay || request.acceptedBy} pada {formatDateTime(request.acceptedAt)}.
        </div>
      ) : role !== "cs" ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <span>Request sudah terkirim ke Tim Operasional dan menunggu konfirmasi penerimaan.</span>
          {!monitoringOnly && (
            <AcceptAdminDialog
              ticket={request.ticket}
              onAccept={(admin) => acceptRequest(request.ticket, admin)}
            />
          )}
        </div>
      ) : null}

      {request.dispatchedAt && request.dispatchedBy && (
        <div className="rounded-xl border border-status-dispatched/30 bg-status-dispatched-soft px-4 py-3 text-sm text-status-dispatched">
          Dispatched pada {formatDateTime(request.dispatchedAt)} — PIC: {request.dispatchedBy}.
        </div>
      )}

      {request.status === "Kendala" && request.issueReason && (
        <div className="rounded-xl border border-status-issue/30 bg-status-issue-soft px-4 py-3 text-sm text-status-issue">
          <strong>Pending : </strong> {request.issueReason}
        </div>
      )}

      <Tabs defaultValue="informasi">
        <TabsList className="grid h-auto w-full grid-cols-3">
          <TabsTrigger value="informasi">Informasi</TabsTrigger>
          <TabsTrigger value="riwayat">History Proses</TabsTrigger>
          <TabsTrigger value="chat">Live Chat</TabsTrigger>
        </TabsList>

        <TabsContent value="informasi" className="mt-4 grid gap-4 md:grid-cols-2">
          {jne?.newAwb ? (
            <div className="relative overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-br from-brand/10 via-background to-brand/5 p-5 shadow-sm md:col-span-2">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-md">
                    <PackageCheck className="size-6" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                      Resi Terbaru dari JNE
                    </p>
                    <p className="font-mono text-2xl font-bold tracking-wide text-brand sm:text-3xl">
                      {jne.newAwb}
                    </p>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground sm:text-right">
                  <p>
                    Penerima: <span className="font-medium text-foreground">{jne.receiverName}</span>
                  </p>
                  {jne.ongkir ? (
                    <p>
                      Ongkir: <span className="font-medium text-foreground">Rp{jne.ongkir.toLocaleString("id-ID")}</span>
                    </p>
                  ) : null}
                  {jne.at ? <p className="text-xs">{formatDateTime(jne.at)}</p> : null}
                </div>
              </div>
            </div>
          ) : null}
          <div className="rounded-xl border border-border bg-background p-4">
            <h2 className="mb-2 text-sm font-semibold">Data Pembeli</h2>
            <Field label="Nama" value={request.customerName} />
            <Field label="No. HP" value={request.phone} />
            {request.email ? <Field label="Email" value={request.email} /> : null}
            <Field label="Alamat" value={request.address} />
            {request.province ? <Field label="Provinsi" value={request.province} /> : null}
            {request.city ? <Field label="Kota/Kab." value={request.city} /> : null}
            {request.district ? <Field label="Kecamatan" value={request.district} /> : null}
          </div>
          <div className="rounded-xl border border-border bg-background p-4">
            <h2 className="mb-2 text-sm font-semibold">Detail Pesanan</h2>
            {request.orderType ? <Field label="Tipe Pesanan" value={request.orderType} /> : null}
            {request.warehouse ? <Field label="Warehouse" value={request.warehouse} /> : null}
            <Field label="Priority" value={request.priority || "Medium"} />
            {request.poNumber ? <Field label="PO Number" value={request.poNumber} /> : null}
            {request.reshipReason ? (
              <Field label="Pengiriman Ulang Karena" value={request.reshipReason} />
            ) : null}
            {request.complaintLink ? (
               <div className="grid gap-0.5 py-1 text-sm sm:grid-cols-[110px_minmax(0,1fr)] sm:gap-2">
                <span className="text-muted-foreground">Bukti Komplain</span>
                <a
                  href={request.complaintLink}
                  target="_blank"
                  rel="noreferrer"
                   className="font-medium text-brand underline sm:text-right"
                >
                  Buka link
                </a>
              </div>
            ) : null}
            {request.sku ? <Field label="SKU" value={request.sku} /> : null}
            {request.erpCode ? <Field label="ERP Code" value={request.erpCode} /> : null}
            <Field label="QTY" value={`${request.qty} pcs`} />
            {request.courier ? <Field label="Kurir" value={request.courier} /> : null}
            {request.awb ? <Field label="No. AWB" value={request.awb} /> : null}
            {request.budgetType ? <Field label="Tipe Budget" value={request.budgetType} /> : null}
            {request.budgetCode ? <Field label="Kode Budget" value={request.budgetCode} /> : null}
            <Field label="Dibuat" value={formatDateTime(request.createdAt)} />
          </div>
        </TabsContent>

        <TabsContent value="riwayat" className="mt-4">
          <div className="rounded-xl border border-border bg-background p-5">
            <h2 className="mb-4 text-sm font-semibold">History</h2>
            <ol className="space-y-4">
              {request.history.map((h, i) => (
                <li key={i} className="relative pl-6">
                  <span className="absolute top-1.5 left-0 size-2.5 rounded-full bg-brand" />
                  {i < request.history.length - 1 && (
                    <span className="absolute top-4 left-[4px] h-full w-px bg-border" />
                  )}
                  <p className="text-sm font-medium">{h.status === "Kendala" ? "Pending " : h.status === "Menunggu Diproses" ? "Waiting" : h.status === "Sedang Diproses" ? (h.note === "Tahap Picked" ? "Picked" : h.note === "Tahap Packed" ? "Packed" : "Sorted") : h.status ?? "Case Update"}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.at)} — {h.actor}
                  </p>
                  {h.note && <p className="mt-1 text-sm text-foreground/80">{h.note === "Masuk ke tab Update JNE" ? "Menunggu Update JNE" : h.note === "Tahap Proses" ? "Sorted" : h.note === "Tahap Picked" ? "Picked" : h.note === "Tahap Packed" ? "Packed" : h.note.startsWith("Update dari Tim JNE") ? ` No. resi terbaru: ${h.note.match(/No\. resi terbaru: ([^ |]+)/)?.[1] ?? ""}` : h.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="mt-4">
          <LiveChat request={request} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
