import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadCsv, parseRequestsCsv, requestTemplateCsv } from "@/lib/csv";
import { useStore } from "@/lib/store";

/** Unggah CSV untuk membuat banyak request pengiriman ulang sekaligus (khusus CS). */
export function BulkImport() {
  const { createRequest, findDuplicate } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File) {
    setBusy(true);
    try {
      const text = await file.text();
      const { rows, errors } = parseRequestsCsv(text);

      let created = 0;
      let duplicate = 0;
      const seen = new Set<string>();
      for (const row of rows) {
        const key = JSON.stringify(row).toLowerCase();
        if (seen.has(key) || findDuplicate(row)) {
          duplicate++;
          continue;
        }
        seen.add(key);
        createRequest(row);
        created++;
      }

      if (created > 0) {
        toast.success(`${created} request berhasil dibuat`, {
          description:
            (duplicate ? `${duplicate} baris dilewati karena duplikat. ` : "") +
            (errors.length ? `${errors.length} baris gagal dibaca.` : ""),
        });
      } else {
        toast.error("Tidak ada request yang dibuat", {
          description: errors[0] ?? (duplicate ? "Semua baris duplikat." : "Data tidak terbaca."),
        });
      }
    } catch {
      toast.error("File tidak bisa dibaca", { description: "Pastikan formatnya CSV." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFile(file);
        }}
      />
      <Button
        variant="outline"
        onClick={() => {
          downloadCsv("template-request-pengiriman-ulang.csv", requestTemplateCsv());
        }}
      >
        <Download className="size-4" />
        Unduh Template
      </Button>
      <Button variant="secondary" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Upload className="size-4" />
        {busy ? "Memproses..." : "Upload Massal (CSV)"}
      </Button>
    </div>
  );
}
