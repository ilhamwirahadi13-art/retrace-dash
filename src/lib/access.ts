import type { Position } from "./types";

// Aturan akses case:
// - Koordinator: bisa melihat & membuka semua case (monitoring).
// - Customer Service: hanya case yang dia buat sendiri.
// - Tim Operasional: boleh melihat semua case masuk, tapi kalau case sudah
//   di-accept admin lain, pengerjaannya dibatasi untuk admin tersebut saja.
// - Detail case dapat dibuka semua akun yang sudah login, terpisah dari hak kerja.

export type CaseOwner = {
  createdByName?: string | undefined;
  // Nama admin operasional yang sudah menerima case (acceptedBy / adminName).
  handledBy?: string | undefined;
  handledByAccountId?: string | undefined;
  completed?: boolean | undefined;
};

export function isCoordinator(position: Position | undefined | null) {
  return position === "Koordinator";
}

export function canViewCaseDetail(position: Position | undefined | null) {
  return position != null;
}

export function canViewCase(
  c: CaseOwner,
  opts: { position?: Position | undefined | null; role: "cs" | "gudang"; actorName: string },
) {
  if (isCoordinator(opts.position)) return true;
  if (opts.role === "cs") return (c.createdByName ?? "") === opts.actorName;
  return true;
}

export function canWorkCase(
  c: CaseOwner,
  opts: { position?: Position | undefined | null; role: "cs" | "gudang"; actorName: string; accountId?: string | undefined },
) {
  if (isCoordinator(opts.position)) return true;
  if (opts.role !== "gudang") return true;
  if (c.completed) return true;
  if (c.handledByAccountId) return c.handledByAccountId === opts.accountId;
  const handler = (c.handledBy ?? "").trim();
  return handler === "" || handler === opts.actorName;
}

export function filterVisibleCases<T extends CaseOwner>(
  rows: T[],
  opts: { position?: Position | undefined | null; role: "cs" | "gudang"; actorName: string },
): T[] {
  return rows.filter((r) => canViewCase(r, opts));
}
