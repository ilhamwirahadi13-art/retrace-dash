import { describe, expect, test } from "bun:test";
import { canSendManualChat, isExternalWorkAccount } from "./chat-access";

describe("external work account chat access", () => {
  test("Dispatched has no live chat or manual sending", () => {
    expect(isExternalWorkAccount("Dispatched")).toBe(true);
    expect(canSendManualChat("Dispatched")).toBe(false);
  });
  test("JNE has no live chat or manual sending", () => {
    expect(isExternalWorkAccount("JNE")).toBe(true);
    expect(canSendManualChat("JNE")).toBe(false);
  });
  test("CS and Admin retain manual chat", () => {
    expect(canSendManualChat("Customer Service")).toBe(true);
    expect(canSendManualChat("Admin Fulfillment")).toBe(true);
    expect(isExternalWorkAccount("Customer Service")).toBe(false);
    expect(isExternalWorkAccount("Admin Fulfillment")).toBe(false);
  });
});