import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { validateCctvSize, cctvUploadError, CCTV_CHUNK_BYTES, isStoredCctvSize, isCctvObjectMissing } from "./cctv-upload";

describe("CCTV upload", () => {
  test("accepts videos below and at 200 MB but rejects larger files", () => {
    assert.equal(validateCctvSize(49 * 1024 * 1024), null);
    assert.equal(validateCctvSize(200 * 1024 * 1024), null);
    assert.notEqual(validateCctvSize(200 * 1024 * 1024 + 1), null);
  });
  test("large video requests stay in six MB chunks", () => {
    assert.equal(CCTV_CHUNK_BYTES, 6 * 1024 * 1024);
  });
  test("distinguishes network failures from size rejection", () => {
    assert.match(cctvUploadError(new TypeError("Failed to fetch")), /Koneksi terputus/);
    assert.match(cctvUploadError({ statusCode: "413" }), /menolak ukuran/);
    assert.doesNotMatch(cctvUploadError({ message: "Unknown error" }), /gunakan file lebih kecil/);
  });
  test("distinguishes permission rejection", () => {
    assert.match(cctvUploadError({ statusCode: "403" }), /izin atau sesi akun/);
  });
  test("requires the entire nonempty video before confirming an upload", () => {
    assert.equal(isStoredCctvSize(1024, 1024), true);
    assert.equal(isStoredCctvSize(512, 1024), false);
    assert.equal(isStoredCctvSize(undefined, 1024), false);
    assert.equal(isStoredCctvSize(0, 0), false);
    assert.notEqual(validateCctvSize(0), null);
  });
  test("does not classify a temporary outage or a permission error as a missing video", () => {
    assert.equal(isCctvObjectMissing({ status: 503 }), false);
    assert.equal(isCctvObjectMissing({ status: 403 }), false);
    assert.equal(isCctvObjectMissing({ status: 404 }), true);
    assert.equal(isCctvObjectMissing({ status: 400, code: "NoSuchKey" }), true);
  });
});