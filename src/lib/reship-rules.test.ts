import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { budgetForReason, formatPhone62, LOCKED_COURIER } from "./types";
import { parseRequestsCsv } from "./csv";

describe("budget otomatis dari alasan", () => {
  for (const reason of ["Produk Kurang", "Produk Rusak", "Produk Salah", "Produk Hilang"]) {
    test(`${reason} → Operasional ID03407507`, () => {
      assert.deepEqual(budgetForReason(reason), { budgetType: "Operasional", budgetCode: "ID03407507" });
    });
  }
  for (const reason of ["Quality", "Kompensasi"]) {
    test(`${reason} → Customer Care ID03500106`, () => {
      assert.deepEqual(budgetForReason(reason), { budgetType: "Customer Care", budgetCode: "ID03500106" });
    });
  }
});

describe("nomor HP diawali +62", () => {
  test("0812… menjadi +62812…", () => assert.equal(formatPhone62("081234567890"), "+6281234567890"));
  test("62812… menjadi +62812…", () => assert.equal(formatPhone62("6281234567890"), "+6281234567890"));
  test("+62 812-3456 tetap +62", () => assert.equal(formatPhone62("+62 812-3456-7890"), "+6281234567890"));
});

describe("kurir dikunci JNE", () => {
  test("kurir = JNE", () => assert.equal(LOCKED_COURIER, "JNE"));
  test("import massal memaksa JNE, +62, dan budget dari alasan", () => {
    const csv = [
      "Alasan Pengiriman Ulang;PO Number;Nama Pembeli;No. HP;Alamat Pengiriman;SKU;ERP Code;QTY;Kurir",
      "Quality;PO-1;Budi;08123456789;Jl. Mawar 1;SKU-1;ERP-1;1;SPX",
    ].join("\n");
    const { rows, errors } = parseRequestsCsv(csv);
    assert.deepEqual(errors, []);
    const row = rows[0]!;
    assert.equal(row.courier, "JNE");
    assert.equal(row.phone, "+628123456789");
    assert.equal(row.budgetCode, "ID03500106");
  });
});
