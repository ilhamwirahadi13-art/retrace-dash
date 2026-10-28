import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { isChunkLoadError, recoverChunkLoad } from "./chunk-recovery";

describe("chunk recovery", () => {
  test("recognizes the reported Pengiriman Ulang chunk failure only", () => {
    assert.equal(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://proviocare.app/assets/pengiriman-ulang-Rg5HRirN.js")), true);
    assert.equal(isChunkLoadError(new Error("Unauthorized")), false);
    assert.equal(isChunkLoadError(new TypeError("Failed to fetch")), false);
  });

  test("reloads once, prevents repeat loops, and preserves the active account", () => {
    const values = new Map<string, string>([["reship-current-account-v2", "account-a"]]);
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    let reloads = 0;
    const reload = () => { reloads += 1; };
    const error = new Error("Failed to fetch dynamically imported module: /assets/pengiriman-ulang.js");
    assert.equal(recoverChunkLoad(error, storage, reload, 100_000), true);
    assert.equal(recoverChunkLoad(error, storage, reload, 100_001), false);
    assert.equal(reloads, 1);
    assert.equal(values.get("reship-current-account-v2"), "account-a");
    assert.equal(recoverChunkLoad(error, storage, reload, 160_000), true);
  });

  test("does not reload ordinary failures or when storage is unavailable", () => {
    let reloads = 0;
    const storage = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
    assert.equal(recoverChunkLoad(new Error("Failed to fetch dynamically imported module"), storage, () => { reloads += 1; }), false);
    assert.equal(recoverChunkLoad(new Error("Unauthorized"), storage, () => { reloads += 1; }), false);
    assert.equal(reloads, 0);
  });
});