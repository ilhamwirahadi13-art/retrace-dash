import type { ReshipRequest } from "./types";
import { formatDateTime } from "./format";

const HEADERS = [
  "No. Tiket",
  "Tanggal",
  "Tipe Pesanan",
  "Magpie Warehouse",
  "Nama Agent",
  "PO Number",
  "Nama Pembeli",
  "No. HP",
  "Email",
  "Alamat Pengiriman",
  "Provinsi",
  "Kota/Kabupaten",
  "Kecamatan",
  "Kurir",
  "No. AWB",
  "SKU",
  "ERP Code",
  "QTY",
  "Tipe Budget",
  "Kode Budget",
  "No. Pesanan",
  "Produk",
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
        r.orderType ?? "",
        r.warehouse ?? "",
        r.agentName ?? "",
        r.poNumber ?? "",
        r.customerName,
        r.phone,
        r.email ?? "",
        r.address,
        r.province ?? "",
        r.city ?? "",
        r.district ?? "",
        r.courier ?? "",
        r.awb ?? "",
        r.sku ?? "",
        r.erpCode ?? "",
        r.qty,
        r.budgetType ?? "",
        r.budgetCode ?? "",
        r.orderNo,
        r.product,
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

/** Template kosong untuk pengisian request secara massal. */
export function requestTemplateCsv(): string {
  const example = [
    "",
    "",
    "Manual Order",
    "DC Ecommerce Tegal",
    "Rina",
    "PO-2026-0001",
    "Budi Santoso",
    "021-5551234",
    "budi@email.com",
    "Jl. Melati No. 10, RT 03/RW 05",
    "Jawa Tengah",
    "Kota Tegal",
    "Tegal Barat",
    "JNE",
    "JNE0099887766",
    "SKU-001",
    "ERP-001",
    "1",
    "Budget Customer Care",
    "BDG-001",
    "#INV123456",
    "Kaos Polos L",
    "Ukuran salah",
    "",
    "",
    "",
    "Kosongkan No. AWB bila kurir SPX",
  ];
  return "\uFEFF" + [HEADERS.map(escape).join(";"), example.map(escape).join(";")].join("\r\n");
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
