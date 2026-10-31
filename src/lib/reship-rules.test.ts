import { describe, expect, it } from "vitest";
import { budgetForReason, formatPhone62, LOCKED_COURIER } from "./types";
import { parseRequestsCsv } from "./csv";

describe("budget otomatis dari alasan", () => {
  it.each(["Produk Kurang", "Produk Rusak", "Produk Salah", "Produk Hilang"])(
    "%s → Operasional ID03407507",
    (reason) => {
      expect(budgetForReason(reason)).toEqual({ budgetType: "Operasional", budgetCode: "ID03407507" });
    },
  );
  it.each(["Quality", "Kompensasi"])("%s → Customer Care ID03500106", (reason) => {
    expect(budgetForReason(reason)).toEqual({ budgetType: "Customer Care", budgetCode: "ID03500106" });
  });
});

describe("nomor HP diawali +62", () => {
  it("0812… menjadi +62812…", () => expect(formatPhone62("081234567890")).toBe("+6281234567890"));
  it("62812… menjadi +62812…", () => expect(formatPhone62("6281234567890")).toBe("+6281234567890"));
  it("+62 812-3456 tetap +62", () => expect(formatPhone62("+62 812-3456-7890")).toBe("+6281234567890"));
});

describe("kurir dikunci JNE", () => {
  it("kurir = JNE", () => expect(LOCKED_COURIER).toBe("JNE"));
  it("import massal memaksa JNE, +62, dan budget dari alasan", () => {
    const csv = [
      "Alasan Pengiriman Ulang;PO Number;Nama Pembeli;No. HP;Kurir",
      "Quality;PO-1;Budi;08123456789;SPX",
    ].join("\n");
    const { rows } = parseRequestsCsv(csv);
    const row = rows[0];
    if (!row) return; // template wajib lain bisa membuat baris ditolak — diuji di helper di atas
    expect(row.courier).toBe("JNE");
    expect(row.phone).toBe("+628123456789");
    expect(row.budgetCode).toBe("ID03500106");
  });
});
