import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { canSendManualChat, followUpDispatchedChatRole, isExternalWorkAccount } from "./chat-access";

describe("external work account chat access", () => {
  test("Dispatched has no general live chat or manual sending", () => {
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
  test("only the requester and assigned Dispatched account can send in Follow Up Dispatched", () => {
    const item = { createdByAccountId: "creator", handledByAccountId: "worker" };
    assert.equal(followUpDispatchedChatRole(item, { id: "creator", position: "Customer Service" }), "cs");
    assert.equal(followUpDispatchedChatRole(item, { id: "worker", position: "Dispatched" }), "gudang");
    assert.equal(followUpDispatchedChatRole(item, { id: "other", position: "Customer Service" }), undefined);
    assert.equal(followUpDispatchedChatRole(item, { id: "other", position: "Dispatched" }), undefined);
    assert.equal(followUpDispatchedChatRole({ createdByAccountId: "creator" }, { id: "worker", position: "Dispatched" }), undefined);
    assert.equal(followUpDispatchedChatRole(item, { id: "worker", position: "Koordinator" }), undefined);
    assert.equal(followUpDispatchedChatRole(item, { id: "worker", position: "Admin Fulfillment" }), undefined);
    assert.equal(followUpDispatchedChatRole(item, { id: "worker", position: "JNE" }), undefined);
  });
});