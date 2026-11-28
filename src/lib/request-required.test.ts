import { test } from "node:test";
import { strict as assert } from "node:assert";
import { missingErpMessage, rejectMissingErpCreates } from "./request-required";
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

test("new requests without ERP Code are dropped, complete ones kept", () => {
  const r = rejectMissingErpCreates([
    { id: "A", data: { sku: "SKU-001", erpCode: "ERP-001" } },
    { id: "B", data: { sku: "SKU-002", erpCode: "" } },
  ]);
  assert.deepEqual(r.accepted.map((x) => x.id), ["A"]);
  assert.deepEqual(r.rejected.map((x) => x.id), ["B"]);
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
