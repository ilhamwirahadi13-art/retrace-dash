import type { ReshipRequest } from "./types";
import { formatDateTime } from "./format";

const HEADERS = [
  "No. Tiket",
  "Tanggal",
  "Customer",
  "No. HP",
  "Alamat",
  "No. Pesanan",
  "Produk",
  "Jumlah",
  "Alasan",
  "Status",
  "No. Resi Baru",
  "Kendala",
  "Catatan",
];

function escape(value: string | number): string {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function requestsToCsv(rows: ReshipRequest[]): string {
  const lines = [HEADERS.map(escape).join(";")];
  for (const r of rows) {
    lines.push(
      [
        r.ticket,
        formatDateTime(r.createdAt),
        r.customerName,
        r.phone,
        r.address,
        r.orderNo,
        r.product,
        r.qty,
        r.reason,
        r.status,
        r.trackingNo ?? "",
        r.issueReason ?? "",
        r.note ?? "",
      ]
        .map(escape)
        .join(";"),
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
