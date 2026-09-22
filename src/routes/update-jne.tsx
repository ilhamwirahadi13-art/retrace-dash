import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, ChevronDown, ChevronUp, Download, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { ProcessBadge } from "@/components/ProcessBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, formatDateTime, toDateKey } from "@/lib/format";
import { useDispatchFlow, type DispatchEntry } from "@/lib/dispatch";
import { useStore } from "@/lib/store";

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
    ],
  }),
  component: UpdateJnePage,
});

function EntryCard({ entry }: { entry: DispatchEntry }) {
  const { requests } = useStore();
  const { submitJne } = useDispatchFlow();
  const request = requests.find((r) => r.ticket === entry.ticket);

  // Nama penerima otomatis terisi dari nama pembeli pada case, tetap bisa diubah manual.
  const [receiverName, setReceiverName] = useState(request?.customerName ?? "");
  const [newAwb, setNewAwb] = useState("");
  const [ongkir, setOngkir] = useState("");

  const submit = () => {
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
    });
    toast.success(`Update JNE ${entry.ticket} dikirim ke Customer Service`);
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-background p-4 sm:p-5">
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
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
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
  const { entries, submitJne } = useDispatchFlow();
  const { requests } = useStore();
  const pending = entries.filter((e) => !e.jne);
  const done = entries.filter((e) => e.jne);
  const [openDates, setOpenDates] = useState<Set<string>>(new Set());

  /** Unduh hasil resi yang sudah discan/diupdate JNE. */
  const downloadResults = () => {
    if (!done.length) {
      toast.error("Belum ada resi yang sudah discan");
      return;
    }
    const rows = [
      ["No Tiket", "No Resi Pengiriman Ulang", "Nama Penerima Paket", "No Resi Terbaru", "Ongkir", "Diupdate Oleh", "Waktu Update"],
      ...done.map((e) => {
        const r = requests.find((req) => req.ticket === e.ticket);
        return [
          e.ticket,
          r?.awb ?? "",
          e.jne!.receiverName,
          e.jne!.newAwb,
          e.jne!.ongkir,
          e.jne!.by,
          formatDateTime(e.jne!.at),
        ];
      }),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 22 }, { wch: 24 }, { wch: 24 }, { wch: 20 }, { wch: 12 }, { wch: 18 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Hasil Scan JNE");
    XLSX.writeFile(wb, "hasil-scan-jne.xlsx");
    toast.success(`${done.length} hasil scan berhasil diunduh`);
  };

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
    let lines: string[][];
    if (/\.xlsx?$/i.test(file.name)) {
      const wb = XLSX.read(await file.arrayBuffer());
      const ws = wb.Sheets[wb.SheetNames[0]!]!;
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
    for (const cols of lines) {
      if (!cols || !cols.some((c) => c)) continue;
      const [resiPengirimanUlang, receiverName, newAwb, ongkirRaw] = cols;
      const target = pending.find((e) => {
        const r = requests.find((req) => req.ticket === e.ticket);
        return r?.awb === resiPengirimanUlang || e.trackingNo === resiPengirimanUlang;
      });
      const ongkir = Number((ongkirRaw ?? "").replace(/[^\d]/g, ""));
      if (!target || !receiverName || !newAwb || !ongkir) {
        skip++;
        continue;
      }
      submitJne(target.ticket, { receiverName, newAwb, ongkir });
      ok++;
    }
    if (ok) toast.success(`${ok} resi JNE berhasil diupdate`);
    if (skip) toast.error(`${skip} baris dilewati (resi tidak ditemukan/sudah selesai atau data kurang)`);
  };

  const dateGroups = useMemo(() => {
    const groups = new Map<string, DispatchEntry[]>();
    for (const entry of done) {
      const key = toDateKey(entry.jne!.at);
      const list = groups.get(key) ?? [];
      list.push(entry);
      groups.set(key, list);
    }
    return [...groups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, list]) => ({
        date,
        list: [...list].sort((a, b) => b.jne!.at.localeCompare(a.jne!.at)),
      }));
  }, [done]);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Kembali ke Halaman Awal
        </Link>
      </Button>

      <div>
        <h1 className="text-xl font-bold">Update JNE</h1>
        <p className="text-sm text-muted-foreground">Tim JNE Update nama penerima paket, nomor resi terbaru, dan ongkir.</p>
      </div>

      <section className="grid gap-3 rounded-lg border border-border bg-background p-4 sm:grid-cols-2 lg:flex lg:items-center">
        <p className="text-sm font-medium sm:col-span-2 lg:mr-auto lg:col-span-1">
          Update massal resi ({pending.length} tiket belum selesai)
        </p>
        <Button variant="outline" size="sm" className="h-11 w-full lg:w-auto" onClick={downloadTemplate}>
          <Download className="size-4" />
          Unduh Template
        </Button>
        <Label
          htmlFor="jne-upload"
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground lg:w-auto"
        >
          <Upload className="size-4" />
          Upload Excel / CSV
        </Label>
        <Input
          id="jne-upload"
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </section>

      {pending.map((entry) => (
        <EntryCard key={entry.ticket} entry={entry} />
      ))}

      {done.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-4">
            <p className="mr-auto text-sm font-medium">History Paket JNE</p>
            <Button variant="outline" size="sm" onClick={downloadResults}>
              <Download className="size-4" />
              Unduh Hasil Scan
            </Button>
          </div>

          {dateGroups.map(({ date, list }) => {
            const isOpen = openDates.has(date);
            return (
              <div key={date} className="overflow-hidden rounded-xl border border-border bg-background">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-auto w-full justify-between rounded-none px-4 py-3 text-sm font-medium"
                  onClick={() =>
                    setOpenDates((prev) => {
                      const next = new Set(prev);
                      if (next.has(date)) next.delete(date);
                      else next.add(date);
                      return next;
                    })
                  }
                >
                  <span>{formatDate(date)}</span>
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    {list.length} tiket
                    {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  </span>
                </Button>
                {isOpen && (
                  <div className="space-y-3 border-t border-border p-4">
                    {list.map((entry) => (
                      <EntryCard key={entry.ticket} entry={entry} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {entries.length === 0 && (
        <p className="rounded-xl border border-border bg-background p-8 text-center text-sm text-muted-foreground">
          Belum ada data yang dikirim dari FU Taskforce Dispatched.
        </p>
      )}
    </div>
  );
}
