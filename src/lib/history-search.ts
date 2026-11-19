export type HistoryModule = "pengiriman-ulang" | "task-force" | "follow-up-dispatched" | "heron" | "dispatched" | "jne";

export function validateHistorySearch(search: Record<string, unknown>): { modul?: HistoryModule; status?: "done" } {
  const modul = search["modul"];
  const validModule = modul === "pengiriman-ulang" || modul === "task-force" || modul === "follow-up-dispatched" || modul === "heron" || modul === "dispatched" || modul === "jne";
  return {
    ...(validModule ? { modul } : {}),
    ...(search["status"] === "done" && (modul === "task-force" || modul === "follow-up-dispatched" || modul === "heron" || modul === "pengiriman-ulang") ? { status: "done" as const } : {}),
  };
}

export function historyStatusFilter(module: HistoryModule, status?: "done"): string {
  return status === "done" ? (module === "pengiriman-ulang" ? "Selesai" : "done") : "all";
}