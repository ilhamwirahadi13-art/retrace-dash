import { CustomerFollowUpCheckbox } from "@/components/CustomerFollowUpCheckbox";
import { useCustomerFollowUp } from "@/lib/use-customer-follow-up";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Download, History, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { ProcessBadge } from "@/components/ProcessBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/format";
import { useDispatchFlow, type DispatchEntry } from "@/lib/dispatch";
import { useStore } from "@/lib/store";
import { jneQueue } from "@/lib/work-queue";

export const Route = createFileRoute("/update-jne")({
  head: () => ({
    meta: [
      { title: "Update JNE — Provio Care" },
      {
        name: "description",
        content:
          "Tim JNE mengisi nama penerima paket, nomor resi terbaru, dan ongkir untuk dikirim kembali ke Customer Service.",
      },
      { property: "og:title", content: "Update JNE — Provio Care" },
      {
        property: "og:description",
        content: "Pembaruan data pengiriman JNE: penerima paket, resi terbaru, dan ongkir.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UpdateJnePage,
});

function EntryCard({ entry, onUpdated }: { entry: DispatchEntry; onUpdated: (message: string) => void }) {
  const followUp = useCustomerFollowUp();
  const { requests, sendWorkUpdate, currentAccount } = useStore();
  const { submitJne } = useDispatchFlow();
  const request = requests.find((r) => r.ticket === entry.ticket);
  // Admin Fulfillment hanya memantau — tidak bisa mengisi Update JNE.
  const readOnly = currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator";

  // Nama penerima otomatis terisi dari nama pembeli pada case, tetap bisa diubah manual.
  const [receiverName, setReceiverName] = useState(request?.customerName ?? "");
  const [newAwb, setNewAwb] = useState("");
  const [ongkir, setOngkir] = useState("");
  const [picName, setPicName] = useState("");

  const submit = () => {
    const pic = picName.trim();
    if (!pic) {
      toast.error("Isi Nama PIC terlebih dahulu sebelum mengerjakan");
      return;
    }
    const receiver = receiverName.trim() || request?.customerName?.trim() || "";
    if (!receiver || !newAwb.trim() || !ongkir.trim()) {
      toast.error("Nama penerima, no. resi terbaru, dan ongkir wajib diisi");
      return;
    }
    const nominal = Number(ongkir.replace(/[^\d]/g, ""));
    if (!nominal) {
      toast.error("Ongkir harus berupa angka");
      return;
    }
    submitJne(entry.ticket, {
      receiverName: receiver,
      newAwb: newAwb.trim(),
      ongkir: nominal,
      by: pic,
    });
    sendWorkUpdate(
      entry.ticket,
      `Update JNE oleh PIC ${pic}: penerima ${receiver}, resi terbaru ${newAwb.trim()}, ongkir Rp${nominal.toLocaleString("id-ID")}.`,
      pic,
    );
    const message = `Resi ${newAwb.trim()} berhasil diupdate.`;
    onUpdated(message);
    toast.success(message);
  };

  return (
    <section className={`space-y-4 rounded-lg border border-border bg-background p-4 sm:p-5 ${followUp.confirmed("jne", entry.ticket) ? "customer-followed-up" : ""}`}>
      <CustomerFollowUpCheckbox module="jne" id={entry.ticket} orderNo={request?.orderNo ?? entry.ticket} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">{entry.trackingNo}</h3>
        </div>
        <ProcessBadge
          kind="jne"
          status={entry.jne ? "done" : "waiting"}
        />
      </div>

      {entry.jne ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Nama Penerima Paket</p>
            <p className="text-sm font-medium">{entry.jne.receiverName}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">No. Resi Terbaru</p>
            <p className="text-2xl font-bold tracking-wide text-brand break-all">
              {entry.jne.newAwb}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ongkir</p>
            <p className="text-sm font-medium">Rp{entry.jne.ongkir.toLocaleString("id-ID")}</p>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            Dikirim ke Customer Service {formatDateTime(entry.jne.at)} oleh {entry.jne.by}.{" "}
            <Link to="/request/$ticket" params={{ ticket: entry.ticket }} className="text-brand underline">
              Lihat request
            </Link>
          </p>
        </div>
      ) : readOnly ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Nama Penerima Paket</p>
            <p className="text-sm font-medium">{request?.customerName ?? "-"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground">No. Resi Pengiriman Ulang</p>
            <p className="text-lg font-bold tracking-wide text-brand break-all">
              {request?.awb || entry.trackingNo}
            </p>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            Menunggu update dari akun JNE.{" "}
            <Link to="/request/$ticket" params={{ ticket: entry.ticket }} className="text-brand underline">
              Lihat request
            </Link>
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor={`pic-${entry.ticket}`}>Nama PIC (wajib)</Label>
            <Input
              id={`pic-${entry.ticket}`}
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              placeholder="Ketik nama PIC"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`receiver-${entry.ticket}`}>Nama Penerima Paket</Label>
            <Input
              id={`receiver-${entry.ticket}`}
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="Nama penerima"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`awb-${entry.ticket}`}>No. Resi Terbaru</Label>
            <Input
              id={`awb-${entry.ticket}`}
              className="h-12 text-lg font-semibold tracking-wide"
              value={newAwb}
              onChange={(e) => setNewAwb(e.target.value)}
              placeholder="Contoh: JNE0012345678"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`ongkir-${entry.ticket}`}>Ongkir (Rp)</Label>
            <Input
              id={`ongkir-${entry.ticket}`}
              inputMode="numeric"
              value={ongkir}
              onChange={(e) => setOngkir(e.target.value)}
              placeholder="Contoh: 25000"
            />
          </div>
          <div className="sm:col-span-3">
            <Button className="h-11 w-full sm:w-auto" onClick={submit}>
              <Check className="size-4" />
              Submit
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function UpdateJnePage() {
  const followUp = useCustomerFollowUp();
  const { entries, submitJne } = useDispatchFlow();
  const { requests, sendWorkUpdate, currentAccount } = useStore();
  const pending = jneQueue(requests, entries);
  // Admin Fulfillment hanya memantau — update massal disembunyikan.
  const readOnly = currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator";
  // Nama PIC wajib untuk update massal agar semua baris terekap atas nama PIC-nya.
  const [bulkPic, setBulkPic] = useState("");
  const [updateResult, setUpdateResult] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  /** Template Excel berisi resi pengiriman ulang dari CS dan nama penerima, bukan nomor tiket. */
  const downloadTemplate = () => {
    if (!pending.length) {
      toast.error("Tidak ada resi yang belum diupdate");
      return;
    }
    // Semua yang belum keupdate masuk template, dengan fallback resi dari trackingNo.
    const rows = [
      ["No Resi Pengiriman Ulang", "Nama Penerima Paket", "No Resi Terbaru", "Ongkir"],
      ...pending.map((e) => {
        const r = requests.find((req) => req.ticket === e.ticket);
        return [r?.awb || e.trackingNo, r?.customerName ?? "", "", ""];
      }),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 28 }, { wch: 24 }, { wch: 20 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Update JNE");
    XLSX.writeFile(wb, "template-update-jne.xlsx");
  };

  const upload = async (file: File) => {
    setUpdateResult(null);
    let lines: string[][];
    if (/\.xlsx?$/i.test(file.name)) {
      const wb = XLSX.read(await file.arrayBuffer());
      const sheetName = wb.SheetNames[0];
      const ws = sheetName ? wb.Sheets[sheetName] : undefined;
      if (!ws) throw new Error("File Excel tidak memiliki lembar data");
      lines = (XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][])
        .slice(1)
        .map((row) => (row as unknown[]).map((c) => String(c ?? "").trim()));
    } else {
      const text = await file.text();
      lines = text
        .replace(/^﻿/, "")
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((line) =>
          line.split(line.includes(";") ? ";" : ",").map((c) => c.trim().replace(/^"|"$/g, "")),
        );
    }
    let ok = 0;
    let skip = 0;
    const updated = new Set<string>();
    for (const cols of lines) {
      if (!cols || !cols.some((c) => c)) continue;
      const [resiPengirimanUlang, receiverName, newAwb, ongkirRaw] = cols;
      const target = pending.find((e) => {
        const r = requests.find((req) => req.ticket === e.ticket);
        return r?.awb === resiPengirimanUlang || e.trackingNo === resiPengirimanUlang;
      });
      const ongkir = Number((ongkirRaw ?? "").replace(/[^\d]/g, ""));
      if (!target || updated.has(target.ticket) || !receiverName || !newAwb || !ongkir) {
        skip++;
        continue;
      }
      submitJne(target.ticket, { receiverName, newAwb, ongkir, by: bulkPic.trim() });
      sendWorkUpdate(
        target.ticket,
        `Update JNE oleh PIC ${bulkPic.trim()}: penerima ${receiverName}, resi terbaru ${newAwb}, ongkir Rp${ongkir.toLocaleString("id-ID")}.`,
        bulkPic.trim(),
      );
      updated.add(target.ticket);
      ok++;
    }
    if (ok > 0) {
      const message = `${ok} resi berhasil diupdate${skip ? `; ${skip} baris dilewati` : ""}.`;
      setUpdateResult(message);
      toast.success(message);
    } else {
      toast.error("Tidak ada resi yang berhasil diupdate. Periksa format file dan data resi.");
    }
    if (skip) toast.error(`${skip} baris dilewati (resi tidak ditemukan/sudah selesai atau data kurang)`);
  };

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
          <h1 className="text-xl font-bold">Update JNE</h1>
          <p className="text-sm text-muted-foreground">Tim JNE Update nama penerima paket, nomor resi terbaru, dan ongkir.</p>
          {currentAccount?.position === "JNE" && <p className="text-sm font-medium text-status-issue">{pending.length} belum dikerjakan</p>}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/riwayat" search={{ modul: "jne" }}><History className="size-4" /> Riwayat Saya</Link>
        </Button>
      </div>

      {updateResult && (
        <div role="status" className="flex items-center gap-2 rounded-md border border-status-done bg-status-done/10 p-3 text-sm font-medium text-status-done">
          <Check className="size-4 shrink-0" />
          {updateResult}
        </div>
      )}

      <Tabs defaultValue="manual" className="space-y-4">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="manual" className="flex-1 sm:flex-none">
            Input Manual ({pending.length})
          </TabsTrigger>
          {!readOnly && (
            <TabsTrigger value="massal" className="flex-1 sm:flex-none">
              Update Massal
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="manual" className="space-y-4">
          {followUp.sort(pending, "jne", entry => entry.ticket).map((entry) => (
            <EntryCard key={entry.ticket} entry={entry} onUpdated={setUpdateResult} />
          ))}
          {entries.length === 0 && (
            <p className="rounded-xl border border-border bg-background p-8 text-center text-sm text-muted-foreground">
              Belum ada data yang dikirim dari FU Taskforce Dispatched.
            </p>
          )}
          {entries.length > 0 && pending.length === 0 && (
            <p className="rounded-xl border border-border bg-background p-8 text-center text-sm text-muted-foreground">
              Semua paket sudah diupdate. Lihat hasilnya di Riwayat Saya.
            </p>
          )}
        </TabsContent>

        {!readOnly && (
        <TabsContent value="massal">
          <section className="grid gap-3 rounded-lg border border-border bg-background p-4 sm:grid-cols-2 lg:flex lg:items-center">
            <p className="text-sm font-medium sm:col-span-2 lg:mr-auto lg:col-span-1">
              Update massal resi ({pending.length} tiket belum selesai)
            </p>
        <Input
          value={bulkPic}
          onChange={(e) => setBulkPic(e.target.value)}
          placeholder="Nama PIC (wajib)"
          className="h-11 w-full lg:w-48"
          aria-label="Nama PIC update massal"
        />
        <Button variant="outline" size="sm" className="h-11 w-full lg:w-auto" onClick={downloadTemplate}>
          <Download className="size-4" />
          Unduh Template
        </Button>
        <Label
          htmlFor="jne-upload"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground lg:w-auto"
        >
          <Upload className="size-4" />
          {uploading ? "Memproses…" : "Upload Excel / CSV"}
        </Label>
        <Input
          id="jne-upload"
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              if (!bulkPic.trim()) {
                toast.error("Isi Nama PIC terlebih dahulu sebelum upload massal");
              } else {
                setUploading(true);
                void upload(f).catch(() => {
                  toast.error("File tidak dapat diproses. Gunakan template Excel atau CSV yang sesuai.");
                }).finally(() => setUploading(false));
              }
            }
            e.target.value = "";
          }}
        />
          </section>
        </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
