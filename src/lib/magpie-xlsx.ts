import * as XLSX from "xlsx";
import { autoAwb, formatPhone62, type ReshipRequest } from "./types";

/**
 * Ekspor request Pengiriman Ulang ke format "Mass Create Custom Order" Magpie
 * — sama persis dengan template resmi: judul, instruksi, header di baris 9,
 * data mulai baris 10. Satu case dengan beberapa SKU menghasilkan beberapa
 * baris: semua kolom sama, hanya SKU no. (dan ERP Code bila diisi per SKU)
 * yang berbeda. Identifier sama untuk baris-baris dalam satu case.
 */

const TITLE = "MASS CREATE CUSTOM ORDER";
const INSTRUCTIONS = [
  "ISI DATA ORDER (per SKU) MULAI DARI BARIS KE-10",
  "Isi kolom 'Magpie Warehouse' dengan mengikuti yang terdaftar di Halaman Warehouse di Magpie",
  "Isi kolom 'Marketplace' dan 'Nama Toko' dengan mengikuti yang terdaftar di Halaman Daftar Toko di Magpie yang memiliki status 'Semi Integrasi'",
  "Beri Identifier berupa angka di kolom A untuk setiap order. Diisi dengan nomor yang sama untuk order yang sama.",
  "TANDA (*) WAJIB DIISI",
  "Isi 'ERP code' apabila SKU barcode terdaftar di beberapa varian. Apabila order tidak berasal dari Marketplace, maka kosongkan kolom Marketplace",
];

const HEADERS = [
  "Identifier*",
  "Magpie Warehouse*",
  "PO Number*",
  "Marketplace (kosongkan apabila bukan order Marketplace)",
  "Nama Toko (kosongkan apabila kolom Marketplace kosong)",
  "Nama Pembeli*",
  "No. HP*(diawali dengan kode area)",
  "Email*",
  "Alamat Pengiriman*",
  "Provinsi/State Pengiriman*",
  "Kota Pengiriman*",
  "Kecamatan/Region Pengiriman*",
  "Kurir*",
  "AWB* (Kosongi untuk kurir SPX)",
  "SKU no.*",
  "ERP Code",
  "Qty*",
];

/** Pecah daftar SKU ("SKU1, SKU2") menjadi array; ERP Code dipecah mengikuti urutan SKU; fallback ke qty total. */
function splitSkus(r: ReshipRequest): { sku: string; qty: number; erp: string }[] {
  const parts = (r.sku ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const erps = (r.erpCode ?? "")
    .split(",")
    .map((s) => s.trim());
  if (parts.length <= 1)
    return [{ sku: r.sku ?? "", qty: r.qty || 1, erp: r.erpCode ?? "" }];
  // QTY per SKU tidak tersimpan terpisah — bagi rata minimal 1, sisanya ke SKU pertama.
  const total = r.qty || parts.length;
  const base = Math.max(1, Math.floor(total / parts.length));
  return parts.map((sku, i) => ({
    sku,
    qty: i === 0 ? total - base * (parts.length - 1) : base,
    erp: erps[i] ?? "",
  }));
}

export function buildMagpieWorkbook(rows: ReshipRequest[]): XLSX.WorkBook {
  const data: (string | number)[][] = [];
  data.push([TITLE]);
  for (const line of INSTRUCTIONS) data.push([line]);
  data.push([]); // baris 8 kosong
  data.push(HEADERS); // baris 9 = header

  rows.forEach((r, i) => {
    const isSpx = (r.courier ?? "").toUpperCase().includes("SPX");
    const awb = isSpx ? "" : (r.awb ?? autoAwb(r.reshipReason ?? "", r.poNumber ?? ""));
    for (const item of splitSkus(r)) {
      data.push([
        i + 1, // Identifier — sama untuk semua SKU dalam satu case
        r.warehouse ?? "",
        r.poNumber ?? "",
        "", // Marketplace — kosong (Manual Order)
        "", // Nama Toko — kosong
        r.customerName,
        formatPhone62(r.phone),
        r.email ?? "",
        r.address,
        r.province ?? "",
        r.city ?? "",
        r.district ?? "",
        r.courier ?? "",
        awb,
        item.sku,
        item.erp,
        item.qty,
      ]);
    }
  });

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws["!cols"] = [
    { wch: 10 }, // Identifier
    { wch: 22 }, // Magpie Warehouse
    { wch: 16 }, // PO Number
    { wch: 30 }, // Marketplace
    { wch: 28 }, // Nama Toko
    { wch: 20 }, // Nama Pembeli
    { wch: 20 }, // No. HP
    { wch: 26 }, // Email
    { wch: 36 }, // Alamat
    { wch: 22 }, // Provinsi
    { wch: 20 }, // Kota
    { wch: 22 }, // Kecamatan
    { wch: 14 }, // Kurir
    { wch: 24 }, // AWB
    { wch: 16 }, // SKU
    { wch: 12 }, // ERP Code
    { wch: 6 }, // Qty
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Mass Create Order Template");
  return wb;
}

export function downloadMagpieXlsx(rows: ReshipRequest[], filename: string) {
  XLSX.writeFile(buildMagpieWorkbook(rows), filename);
}
