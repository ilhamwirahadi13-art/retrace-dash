export type HistoryModule = "pengiriman-ulang" | "task-force" | "heron" | "dispatched" | "jne";

export function validateHistorySearch(search: Record<string, unknown>): { modul?: HistoryModule; status?: "done" } {
  const modul = search["modul"];
  const validModule = modul === "pengiriman-ulang" || modul === "task-force" || modul === "heron" || modul === "dispatched" || modul === "jne";
  return {
    ...(validModule ? { modul } : {}),
    ...(search["status"] === "done" && (modul === "task-force" || modul === "heron") ? { status: "done" as const } : {}),
  };
}