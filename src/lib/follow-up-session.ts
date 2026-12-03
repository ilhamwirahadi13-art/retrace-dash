// Browser preflight only; the server still verifies the signature and current role.
export function followUpSessionUsable(token: string | null, accountId: string, now = Date.now()): token is string {
  if (!token) return false;
  const [owner, expiry, signature, extra] = token.split(".");
  return owner === accountId && !!expiry && /^\d+$/.test(expiry) && Number(expiry) > now && !!signature && extra === undefined;
}

export function isFollowUpSessionError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("Sesi Follow Up Dispatched tidak aktif");
}