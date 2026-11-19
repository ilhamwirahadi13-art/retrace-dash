const encoder = new TextEncoder();
const scope = "provio:cctv-backup:v1:";

async function sessionKey(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function issueScopedAccountSession(secret: string, accountId: string, purpose: string) {
  const body = `${accountId}.${Date.now() + 12 * 60 * 60 * 1000}`;
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", await sessionKey(secret), encoder.encode(purpose + body)));
  return `${body}.${btoa(String.fromCharCode(...bytes))}`;
}

export async function readScopedAccountSession(secret: string, session: string, purpose: string) {
  const [accountId, expiry, signature, extra] = session.split(".");
  if (!accountId || !expiry || !signature || extra !== undefined || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) return null;
  try {
    const valid = await crypto.subtle.verify("HMAC", await sessionKey(secret), Uint8Array.from(atob(signature), c => c.charCodeAt(0)), encoder.encode(`${purpose}${accountId}.${expiry}`));
    return valid ? accountId : null;
  } catch {
    return null;
  }
}

export const issueCctvBackupSession = (secret: string, accountId: string) => issueScopedAccountSession(secret, accountId, scope);
export const readCctvBackupSession = (secret: string, session: string) => readScopedAccountSession(secret, session, scope);