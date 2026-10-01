// A browser that refreshes, navigates away, or closes the tab cuts off any
// request still in flight. The server then sees "AbortError" / "Error: aborted".
// Those are not app bugs, so they must not be logged or turned into error pages.
export function isClientAbort(error: unknown, request?: Request): boolean {
  if (request?.signal?.aborted) return true;
  let cur: unknown = error;
  for (let depth = 0; cur && depth < 5; depth++) {
    if (typeof cur !== "object") break;
    const e = cur as { name?: unknown; message?: unknown; code?: unknown; cause?: unknown };
    if (e.name === "AbortError") return true;
    if (e.message === "aborted" || e.code === "ECONNRESET") return true;
    cur = e.cause;
  }
  return false;
}

export function clientAbortResponse(): Response {
  // 499 = client closed request; nobody is listening for the body anyway.
  return new Response(null, { status: 499 });
}
