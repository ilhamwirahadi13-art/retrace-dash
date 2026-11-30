import type { CustomerFollowUp } from "./customer-follow-up";
import { autoAwb, budgetForReason, formatPhone62, LOCKED_COURIER, type ReshipRequest } from "./types";
import { formatDateTime } from "./format";
import { missingErpMessage } from "./request-required";

export const FU_HEADERS = ["Follow Up Customer", "FU Oleh", "Waktu FU"];

const HEADERS = [
  "No. Tiket",
  "Tanggal",
  "Alasan Pengiriman Ulang",
  "Link Bukti Komplain",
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
  "Status",
  "No. Resi Baru",
  "Kendala",
  "Urgent",
  "Dikerjakan Oleh",
  ...FU_HEADERS,
];

/** Kolom konfirmasi Follow Up Customer pada setiap unduhan rekap. */
export function followUpCells(r?: CustomerFollowUp | null): string[] {
  if (!r?.customerFollowedUpAt) return ["Belum", "", ""];
  return ["Sudah", r.customerFollowedUpBy ?? "", formatDateTime(r.customerFollowedUpAt)];
}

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
        r.reshipReason ?? "",
        r.complaintLink ?? "",
        r.orderType ?? "",
        r.warehouse ?? "",
        r.agentName ?? "",
        r.poNumber ?? "",
        r.customerName,
        formatPhone62(r.phone),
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
        r.status,
        r.trackingNo ?? "",
        r.issueReason ?? "",
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        r.acceptedByDisplay || r.acceptedBy || r.dispatchedBy || "",
        ...followUpCells(r),
      ]
        .map(escape)
        .join(";"),
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}

const REKAP_HEADERS = [
  "identifier",
  "Tipe pesanan",
  "Magpie warehouse",
  "PO Number",
  "Nama Pembeli",
  "No Hp*",
  "Email",
  "Alamat Pengiriman*",
  "Provinsi Pengiriman*",
  "Kota Pengiriman*",
  "Kecamatan Pengiriman*",
  "Kurir*",
  "AWB* (Kosongi untuk kurir SPX)",
  "SKU no.*",
  "ERP Code",
  "Qty*",
  "Tipe Budget (isi apabila Manual Order)",
  "Kode Budget (isi apabila Manual Order)",
  "Tipe B2B (isi apabila B2B Order)",
  "Urgent",
];

/** Rekap Magpie — 19 kolom sesuai template upload Magpie. */
export function requestsToRekapCsv(rows: ReshipRequest[]): string {
  const lines = [REKAP_HEADERS.map(escape).join(";")];
  rows.forEach((r, i) => {
    const isSpx = (r.courier ?? "").toUpperCase().includes("SPX");
    const awb = isSpx ? "" : (r.awb ?? autoAwb(r.reshipReason ?? "", r.poNumber ?? ""));
    lines.push(
      [
        i + 1,
        r.orderType ?? "",
        r.warehouse ?? "",
        r.poNumber ?? "",
        r.customerName,
        formatPhone62(r.phone),
        r.email ?? "",
        r.address,
        r.province ?? "",
        r.city ?? "",
        r.district ?? "",
        r.courier ?? "",
        awb,
        r.sku ?? "",
        r.erpCode ?? "",
        r.qty,
        r.budgetType ?? "",
        r.budgetCode ?? "",
        "",
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        ...followUpCells(r),
      ]
        .map(escape)
        .join(";"),
    );
  });
  return "\uFEFF" + lines.join("\r\n");
}


/** Header template massal — hanya kolom isian sesuai form terkini. */
const TEMPLATE_HEADERS = [
  "Alasan Pengiriman Ulang",
  "Link Bukti Komplain",
  "Tipe Pesanan",
  "Magpie Warehouse",
  "PO Number",
  "Nama Pembeli",
  "No. HP",
  "Email",
  "Alamat Pengiriman",
  "Provinsi",
  "Kota/Kabupaten",
  "Kecamatan",
  "Kurir",
  "SKU",
  "ERP Code",
  "QTY",
  "Tipe Budget",
  "Kode Budget",
];

/** Template kosong untuk pengisian request secara massal. */
export function requestTemplateCsv(): string {
  const example = [
    "Produk Kurang",
    "https://drive.google.com/file/contoh",
    "Manual Order",
    "DC Ecommerce Tegal",
    "PO-2026-0001",
    "Budi Santoso",
    "+6281234567890",
    "budi@email.com",
    "Jl. Melati No. 10, RT 03/RW 05",
    "Jawa Tengah",
    "Kota Tegal",
    "Tegal Barat",
    "JNE",
    "SKU-001",
    "ERP-001",
    "1",
    "Operasional",
    "ID03407507",
  ];
  return (
    "\uFEFF" + [TEMPLATE_HEADERS.map(escape).join(";"), example.map(escape).join(";")].join("\r\n")
  );
}

/** Pecah satu file CSV menjadi baris-baris sel (mendukung tanda kutip & pemisah ; atau ,). */
function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const head = clean.split("\n")[0] ?? "";
  const delim = (head.match(/;/g)?.length ?? 0) >= (head.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

export type ParsedRequestRow = {
  customerName: string;
  phone: string;
  address: string;
  orderNo: string;
  product: string;
  qty: number;
  reshipReason?: string;
  complaintLink?: string;
  orderType?: string;
  warehouse?: string;
  agentName?: string;
  poNumber?: string;
  email?: string;
  province?: string;
  city?: string;
  district?: string;
  courier?: string;
  awb?: string;
  sku?: string;
  erpCode?: string;
  budgetType?: string;
  budgetCode?: string;
};

const COL: Record<string, keyof ParsedRequestRow> = {
  "alasan pengiriman ulang": "reshipReason",
  "link bukti komplain": "complaintLink",
  "tipe pesanan": "orderType",
  "magpie warehouse": "warehouse",
  "nama agent": "agentName",
  "po number": "poNumber",
  "nama pembeli": "customerName",
  "no. hp": "phone",
  "no hp": "phone",
  email: "email",
  "alamat pengiriman": "address",
  provinsi: "province",
  "kota/kabupaten": "city",
  kecamatan: "district",
  kurir: "courier",
  "no. awb": "awb",
  "no awb": "awb",
  sku: "sku",
  "erp code": "erpCode",
  qty: "qty",
  "tipe budget": "budgetType",
  "kode budget": "budgetCode",
  "no. pesanan": "orderNo",
  "no pesanan": "orderNo",
  produk: "product",
};

const REQUIRED: (keyof ParsedRequestRow)[] = [
  "customerName",
  "phone",
  "address",
  "poNumber",
  "sku",
  "erpCode",
  "qty",
  "reshipReason",
];

/** Baca file CSV massal menjadi daftar request siap dibuat + daftar error per baris. */
export function parseRequestsCsv(text: string): { rows: ParsedRequestRow[]; errors: string[] } {
  const table = parseCsv(text);
  const rows: ParsedRequestRow[] = [];
  const errors: string[] = [];
  if (table.length < 2) return { rows, errors: ["File kosong atau tidak ada baris data."] };

  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
  const map = header.map((h) => COL[h]);
  if (!map.some(Boolean)) {
    return { rows, errors: ["Judul kolom tidak dikenali. Gunakan template yang disediakan."] };
  }

  for (let i = 1; i < table.length; i++) {
    const cells = table[i] ?? [];
    const obj: Record<string, string> = {};
    map.forEach((key, idx) => {
      if (key) obj[key] = (cells[idx] ?? "").trim();
    });
    const missing = REQUIRED.filter((k) => !obj[k]);
    if (missing.length) {
      errors.push(`Baris ${i + 1}: kolom wajib kosong (${missing.length} kolom).`);
      continue;
    }
    const erpError = missingErpMessage(obj);
    if (erpError) {
      errors.push(`Baris ${i + 1}: ${erpError}`);
      continue;
    }
    const qty = Number(obj["qty"]);
    if (!Number.isInteger(qty) || qty < 1) {
      errors.push(`Baris ${i + 1}: QTY harus berupa angka bulat minimal 1.`);
      continue;
    }
    const po = obj["poNumber"] ?? "";
    rows.push({
      ...(obj as unknown as ParsedRequestRow),
      // Nomor order & AWB mengikuti PO Number + kode alasan.
      orderNo: po,
      product: obj["sku"] ?? "",
      awb: autoAwb(obj["reshipReason"] ?? "", po),
      qty,
      // Aturan form: HP +62, kurir JNE, budget dari alasan.
      phone: formatPhone62(obj["phone"] ?? ""),
      courier: LOCKED_COURIER,
      ...(budgetForReason(obj["reshipReason"] ?? "") ?? {}),
    });
  }
  return { rows, errors };
}

type TaskForceRecapRow = {
  id: string;
  createdAt: string;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  caseCategory: string;
  priority?: string | undefined;
  sku?: string | undefined;
  statusLabel: string;
  orderStatus?: string | undefined;
  adminName?: string | undefined;
} & CustomerFollowUp;

/** Rekap Task Force Follow Up Case. */
export function taskforceToCsv(rows: TaskForceRecapRow[]): string {
  const headers = [
    "No. Case",
    "Tanggal",
    "No. Order",
    "Marketplace",
    "Brand",
    "Agent",
    "Kategori",
    "Priority",
    "SKU",
    "Status Case",
    "Status Orderan",
    "Admin",
    "Urgent",
    ...FU_HEADERS,
  ];
  const lines = [headers.map(escape).join(";")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        formatDateTime(r.createdAt),
        r.orderNo,
        r.marketplace,
        r.brand,
        r.agentName,
        r.caseCategory,
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        r.sku ?? "",
        r.statusLabel,
        r.orderStatus ?? "",
        r.adminName ?? "",
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        ...followUpCells(r),
      ]
        .map(escape)
        .join(";"),
    );
  }
  return "\uFEFF" + lines.join("\r\n");
}

type HeronRecapRow = {
  id: string;
  createdAt: string;
  orderNo: string;
  marketplace: string;
  brand: string;
  agentName: string;
  priority?: string | undefined;
  statusLabel: string;
  heronLink?: string | undefined;
  cctvName?: string | undefined;
  adminName?: string | undefined;
} & CustomerFollowUp;

/** Rekap Follow Up Case Heron & CCTV. */
export function heronToCsv(rows: HeronRecapRow[]): string {
  const headers = [
    "No. Case",
    "Tanggal",
    "No. Order",
    "Marketplace",
    "Brand",
    "Agent",
    "Priority",
    "Status Case",
    "History Heron",
    "Video CCTV",
    "Admin",
    "Urgent",
    ...FU_HEADERS,
  ];
  const lines = [headers.map(escape).join(";")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        formatDateTime(r.createdAt),
        r.orderNo,
        r.marketplace,
        r.brand,
        r.agentName,
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        r.statusLabel,
        r.heronLink ?? "",
        r.cctvName ?? "",
        r.adminName ?? "",
        r.priority === "Urgent" ? "URGENT" : (r.priority ?? "Medium"),
        ...followUpCells(r),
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
