const RECOVERY_KEY = "provio-chunk-recovery-at";
const RECOVERY_COOLDOWN_MS = 60_000;

export function isChunkLoadError(error: unknown): boolean {
  const message = typeof error === "string" ? error :
    error && typeof error === "object" && "message" in error ? String(error.message) : "";
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading chunk [\w-]+ failed|ChunkLoadError/i.test(message);
}

export function recoverChunkLoad(
  error: unknown,
  storage: Pick<Storage, "getItem" | "setItem">,
  reload: () => void,
  now = Date.now(),
): boolean {
  if (!isChunkLoadError(error)) return false;
  try {
    const last = storage.getItem(RECOVERY_KEY);
    if (last !== null && now - Number(last) < RECOVERY_COOLDOWN_MS) return false;
    storage.setItem(RECOVERY_KEY, String(now));
  } catch {
    // Without a persistent guard, reloading could trap the user in a loop.
    return false;
  }
  reload();
  return true;
}

export function recoverBrowserChunk(error: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    return recoverChunkLoad(error, window.sessionStorage, () => window.location.reload());
  } catch {
    return false;
  }
}

let installed = false;
export function installChunkRecovery(): void {
  if (typeof window === "undefined" || installed) return;
  installed = true;
  window.addEventListener("vite:preloadError", (event) => {
    const payload = "payload" in event ? event.payload : undefined;
    if (recoverBrowserChunk(payload)) event.preventDefault();
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (recoverBrowserChunk(event.reason)) event.preventDefault();
  });
}