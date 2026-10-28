import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { validateCctvSize, cctvUploadError } from "./cctv-upload";

describe("CCTV upload", () => {
  test("accepts videos below and at 50 MB but rejects larger files", () => {
    assert.equal(validateCctvSize(49 * 1024 * 1024), null);
    assert.equal(validateCctvSize(50 * 1024 * 1024), null);
    assert.notEqual(validateCctvSize(50 * 1024 * 1024 + 1), null);
  });
  test("distinguishes network failures from size rejection", () => {
    assert.match(cctvUploadError(new TypeError("Failed to fetch")), /Koneksi terputus/);
    assert.match(cctvUploadError({ statusCode: "413" }), /menolak ukuran/);
    assert.doesNotMatch(cctvUploadError({ message: "Unknown error" }), /gunakan file lebih kecil/);
  });
  test("distinguishes permission rejection", () => {
    assert.match(cctvUploadError({ statusCode: "403" }), /izin atau sesi akun/);
  });
});