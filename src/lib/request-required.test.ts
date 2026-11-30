import { test } from "node:test";
import { strict as assert } from "node:assert";
import { missingErpMessage, missingQtyMessage, rejectIncompleteRequestCreates } from "./request-required";
import { parseRequestsCsv } from "./csv";

test("a request without ERP Code is refused", () => {
  assert.equal(missingErpMessage({ sku: "SKU-001", erpCode: "" }), "ERP Code wajib diisi.");
  assert.equal(missingErpMessage({ sku: "SKU-001" }), "ERP Code wajib diisi.");
});

test("every SKU needs its own ERP Code", () => {
  assert.equal(
    missingErpMessage({ sku: "SKU-001, SKU-002", erpCode: "ERP-001" }),
    "ERP Code wajib diisi untuk setiap SKU.",
  );
  assert.equal(missingErpMessage({ sku: "SKU-001, SKU-002", erpCode: "ERP-001, ERP-002" }), null);
  assert.equal(missingErpMessage({ sku: "SKU-001", erpCode: "ERP-001" }), null);
});

test("QTY is required and must be a positive whole number", () => {
  assert.equal(missingQtyMessage({}), "QTY wajib diisi.");
  assert.equal(missingQtyMessage({ qty: "" }), "QTY wajib diisi.");
  for (const qty of [0, -1, 1.5, "abc"]) {
    assert.equal(missingQtyMessage({ qty }), "QTY harus berupa angka bulat minimal 1.");
  }
  assert.equal(missingQtyMessage({ qty: 1 }), null);
  assert.equal(missingQtyMessage({ qty: "25" }), null);
});

test("new requests without ERP Code or QTY are dropped, complete ones kept", () => {
  const r = rejectIncompleteRequestCreates([
    { id: "A", data: { sku: "SKU-001", erpCode: "ERP-001", qty: 1 } },
    { id: "B", data: { sku: "SKU-002", erpCode: "", qty: 1 } },
    { id: "C", data: { sku: "SKU-003", erpCode: "ERP-003", qty: "" } },
    { id: "D", data: { sku: "SKU-004", erpCode: "ERP-004", qty: 0 } },
  ]);
  assert.deepEqual(r.accepted.map((x) => x.id), ["A"]);
  assert.deepEqual(r.rejected.map((x) => x.id), ["B", "C", "D"]);
});

test("mass CSV import refuses rows without ERP Code", () => {
  const csv = [
    "Alasan Pengiriman Ulang;PO Number;Nama Pembeli;No. HP;Alamat Pengiriman;SKU;ERP Code;QTY",
    "Produk Kurang;PO-2026-0001;Budi Santoso;+6281234567890;Jl. Melati No. 10 RT 03/RW 05;SKU-001;ERP-001;1",
    "Produk Kurang;PO-2026-0002;Siti Aminah;+6281234567891;Jl. Mawar No. 2 RT 01/RW 02;SKU-002;;1",
  ].join("\n");
  const { rows, errors } = parseRequestsCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.erpCode, "ERP-001");
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? "", /kolom wajib kosong/);
});

test("mass CSV import applies the same per-SKU ERP rule as the server", () => {
  const header = "Alasan Pengiriman Ulang;PO Number;Nama Pembeli;No. HP;Alamat Pengiriman;SKU;ERP Code;QTY";
  const incomplete = [
    header,
    "Produk Kurang;PO-2026-0003;Budi Santoso;+6281234567890;Jl. Melati No. 10 RT 03/RW 05;SKU-001, SKU-002;ERP-001;2",
  ].join("\n");
  const rejected = parseRequestsCsv(incomplete);
  assert.equal(rejected.rows.length, 0);
  assert.match(rejected.errors[0] ?? "", /Baris 2: ERP Code wajib diisi untuk setiap SKU\./);

  const complete = [
    header,
    "Produk Kurang;PO-2026-0003;Budi Santoso;+6281234567890;Jl. Melati No. 10 RT 03/RW 05;SKU-001, SKU-002;ERP-001, ERP-002;2",
  ].join("\n");
  const accepted = parseRequestsCsv(complete);
  assert.deepEqual(accepted.errors, []);
  assert.equal(accepted.rows.length, 1);
  assert.equal(missingErpMessage(accepted.rows[0]!), null);
});

test("a comma inside one form SKU cannot pass as a single SKU", () => {
  assert.equal(
    missingErpMessage({ sku: "SKU,001", erpCode: "ERP-001" }),
    "ERP Code wajib diisi untuk setiap SKU.",
  );
});

test("mass CSV import refuses rows without QTY", () => {
  const csv = [
    "Alasan Pengiriman Ulang;PO Number;Nama Pembeli;No. HP;Alamat Pengiriman;SKU;ERP Code;QTY",
    "Produk Kurang;PO-2026-0001;Budi Santoso;+6281234567890;Jl. Melati No. 10 RT 03/RW 05;SKU-001;ERP-001;1",
    "Produk Kurang;PO-2026-0002;Siti Aminah;+6281234567891;Jl. Mawar No. 2 RT 01/RW 02;SKU-002;ERP-002;",
  ].join("\n");
  const { rows, errors } = parseRequestsCsv(csv);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.qty, 1);
  assert.equal(errors.length, 1);
  assert.match(errors[0] ?? "", /kolom wajib kosong/);
});
