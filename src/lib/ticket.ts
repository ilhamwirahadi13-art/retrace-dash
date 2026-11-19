// Penomoran tiket bersama untuk semua modul.
// Format: {3 huruf nama agent}-{YYMMDD}-{kode modul}-{urutan 4 digit}
// Contoh: INK-260918-FU-0001

export type TicketCode = "FU" | "HC" | "PU" | "FD";

export function agentInitials(name: string): string {
  const letters = (name || "").replace(/[^a-zA-Z]/g, "").toUpperCase();
  return (letters.slice(0, 3) || "XXX").padEnd(3, "X");
}

export function ticketDateKey(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/** Buat nomor tiket baru berdasarkan nama agent, kode modul, dan tiket yang sudah ada. */
export function makeTicketNo(
  agentName: string,
  code: TicketCode,
  now: Date,
  existingIds: string[],
): string {
  const day = ticketDateKey(now);
  const marker = `-${day}-${code}-`;
  const seq = existingIds.filter((id) => id.includes(marker)).length + 1;
  return `${agentInitials(agentName)}-${day}-${code}-${String(seq).padStart(4, "0")}`;
}
