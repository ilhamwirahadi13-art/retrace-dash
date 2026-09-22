import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcceptAdminDialog } from "@/components/AcceptAdminDialog";
import { StatusActions } from "@/components/StatusActions";
import { StatusBadge } from "@/components/StatusBadge";
import { LiveChat } from "@/components/LiveChat";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";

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
    <div className="grid grid-cols-[110px_1fr] gap-2 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium break-words">{value}</span>
    </div>
  );
}

function RequestDetail() {
  const { ticket } = Route.useParams();
  const { requests, saveTracking, addNote, role, acceptRequest } = useStore();
  const router = useRouter();
  const request = requests.find((r) => r.ticket === ticket);
  const [tracking, setTracking] = useState("");
  const [note, setNote] = useState("");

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

  if (role === "gudang" && !request.acceptedAt) {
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => router.history.back()}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Detail Request</h1>
            <p className="text-sm text-muted-foreground">{request.ticket}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={request.status} />
          <StatusActions request={request} />
        </div>
      </div>

      {!request.acceptedAt ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-wait/30 bg-status-wait-soft px-4 py-3 text-sm text-status-wait">
          <span>Request sudah terkirim ke Tim Operasional dan menunggu konfirmasi penerimaan.</span>
          {role === "gudang" && (
            <AcceptAdminDialog
              ticket={request.ticket}
              onAccept={(admin) => acceptRequest(request.ticket, admin)}
              trigger={<Button size="sm">Terima Request</Button>}
            />
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-status-done/30 bg-status-done-soft px-4 py-3 text-sm text-status-done">
          Request diterima {request.acceptedBy} pada {formatDateTime(request.acceptedAt)}.
        </div>
      )}

      {request.status === "Kendala" && request.issueReason && (
        <div className="rounded-xl border border-status-issue/30 bg-status-issue-soft px-4 py-3 text-sm text-status-issue">
          <strong>Kendala:</strong> {request.issueReason}
        </div>
      )}

      <Tabs defaultValue="informasi">
        <TabsList>
          <TabsTrigger value="informasi">Informasi</TabsTrigger>
          <TabsTrigger value="riwayat">Proses &amp; Riwayat</TabsTrigger>
          <TabsTrigger value="resi">Resi &amp; Pengiriman</TabsTrigger>
          <TabsTrigger value="chat">Live Chat</TabsTrigger>
          <TabsTrigger value="catatan">Catatan</TabsTrigger>
        </TabsList>

        <TabsContent value="informasi" className="mt-4 grid gap-4 md:grid-cols-2">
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
            {request.agentName ? <Field label="Nama Agent" value={request.agentName} /> : null}
            {request.poNumber ? <Field label="PO Number" value={request.poNumber} /> : null}
            {request.reshipReason ? (
              <Field label="Pengiriman Ulang Karena" value={request.reshipReason} />
            ) : null}
            {request.complaintLink ? (
              <div className="flex justify-between gap-3 py-1 text-sm">
                <span className="text-muted-foreground">Bukti Komplain</span>
                <a
                  href={request.complaintLink}
                  target="_blank"
                  rel="noreferrer"
                  className="max-w-[60%] truncate text-right font-medium text-brand underline"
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
            <h2 className="mb-4 text-sm font-semibold">Proses &amp; Riwayat Status</h2>
            <ol className="space-y-4">
              {request.history.map((h, i) => (
                <li key={i} className="relative pl-6">
                  <span className="absolute top-1.5 left-0 size-2.5 rounded-full bg-brand" />
                  {i < request.history.length - 1 && (
                    <span className="absolute top-4 left-[4px] h-full w-px bg-border" />
                  )}
                  <p className="text-sm font-medium">{h.status ?? "Status Terbaru"}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.at)} — {h.actor}
                  </p>
                  {h.note && <p className="mt-1 text-sm text-foreground/80">{h.note}</p>}
                </li>
              ))}
            </ol>
          </div>
        </TabsContent>

        <TabsContent value="resi" className="mt-4">
          <div className="max-w-md space-y-3 rounded-xl border border-border bg-background p-5">
            <h2 className="text-sm font-semibold">Nomor Resi Pengiriman Ulang</h2>
            <Field label="Resi saat ini" value={request.trackingNo ?? "Belum ada"} />
            <div>
              <Label htmlFor="resi">Masukkan / perbarui nomor resi</Label>
              <Input
                id="resi"
                className="mt-1.5"
                placeholder="Contoh: JNE0099887766"
                value={tracking}
                onChange={(e) => setTracking(e.target.value)}
              />
            </div>
            <Button
              onClick={() => {
                if (tracking.trim().length < 5) {
                  toast.error("Nomor resi minimal 5 karakter");
                  return;
                }
                saveTracking(request.ticket, tracking.trim());
                setTracking("");
                toast.success("Nomor resi tersimpan");
              }}
            >
              <Save className="size-4" />
              Simpan
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="mt-4">
          <LiveChat request={request} />
        </TabsContent>

        <TabsContent value="catatan" className="mt-4">
          <div className="max-w-2xl space-y-3 rounded-xl border border-border bg-background p-5">
            <h2 className="text-sm font-semibold">Catatan Koordinasi Internal (CS ↔ Gudang)</h2>
            <div className="space-y-3">
              {request.history.filter((h) => h.status === null).length === 0 && (
                <p className="text-sm text-muted-foreground">Belum ada catatan koordinasi.</p>
              )}
              {request.history
                .filter((h) => h.status === null)
                .map((h, i) => (
                  <div key={i} className="rounded-lg bg-muted/60 px-3 py-2">
                    <p className="text-xs text-muted-foreground">
                      {h.actor} — {formatDateTime(h.at)}
                    </p>
                    <p className="text-sm">{h.note}</p>
                  </div>
                ))}
            </div>
            <Textarea
              rows={3}
              placeholder="Tambahkan catatan..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Catatan tersimpan di riwayat tiket sebagai {role === "cs" ? "CS" : "Tim Operasional"}.
              </p>
              <Button
                onClick={() => {
                  if (note.trim().length < 3) {
                    toast.error("Catatan terlalu pendek");
                    return;
                  }
                  addNote(request.ticket, note.trim());
                  setNote("");
                  toast.success("Catatan ditambahkan");
                }}
              >
                Simpan Catatan
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
