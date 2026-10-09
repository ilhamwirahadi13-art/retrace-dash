import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { canSendManualChat, isExternalWorkAccount } from "./chat-access";

describe("external work account chat access", () => {
  test("Dispatched has no live chat or manual sending", () => {
    assert.equal(isExternalWorkAccount("Dispatched"), true);
    assert.equal(canSendManualChat("Dispatched"), false);
  });
  test("JNE has no live chat or manual sending", () => {
    assert.equal(isExternalWorkAccount("JNE"), true);
    assert.equal(canSendManualChat("JNE"), false);
  });
  test("CS and Admin retain manual chat", () => {
    assert.equal(canSendManualChat("Customer Service"), true);
    assert.equal(canSendManualChat("Admin Fulfillment"), true);
    assert.equal(isExternalWorkAccount("Customer Service"), false);
    assert.equal(isExternalWorkAccount("Admin Fulfillment"), false);
  });
});