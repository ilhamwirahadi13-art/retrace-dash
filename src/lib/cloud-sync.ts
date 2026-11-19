import { useEffect, useRef, useState, type RefObject } from "react";
import { listRecords, syncRecords } from "./records.functions";
import type { DeletionAudit } from "./deletion-audit";

type Collection = "requests" | "taskforce" | "heron" | "dispatch" | "follow-up-dispatched";

const POLL_MS = 2000;

// Catat id yang sudah dihapus permanen supaya tidak "hidup lagi" saat sinkron
// berikutnya menarik data lama dari server.
const tombstoneKey = (collection: string) => `cloud-tombstones:${collection}`;

function loadTombstones(collection: string): Set<string> {
  try {
    const raw = localStorage.getItem(tombstoneKey(collection));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** Server is authoritative: replace the device cache with the server's current deleted set. */
function replaceTombstones(collection: string, ids: string[]) {
  try {
    localStorage.setItem(tombstoneKey(collection), JSON.stringify(ids.slice(-1000)));
  } catch {
    /* noop */
  }
}

function addTombstones(collection: string, ids: string[]) {
  if (!ids.length) return;
  try {
    const set = loadTombstones(collection);
    for (const id of ids) set.add(id);
    // Batasi ukuran agar localStorage tidak membengkak.
    const arr = [...set].slice(-1000);
    localStorage.setItem(tombstoneKey(collection), JSON.stringify(arr));
  } catch {
    /* noop */
  }
}

/**
 * Sinkronkan array state dengan database online supaya semua akun & perangkat
 * melihat data yang sama. localStorage tetap dipakai sebagai cache.
 */
export function useCloudSync<T>(
  collection: Collection,
  items: T[],
  setItems: (items: T[]) => void,
  hydrated: boolean,
  idOf: (item: T) => string,
  onDeletions?: (records: Record<string, DeletionAudit>) => void,
  serverRevision?: RefObject<number>,
  onReady?: (ready: boolean) => void,
) {
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const synced = useRef<Map<string, string> | null>(null); // id -> json terakhir di server
  const pending = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const idRef = useRef(idOf);
  idRef.current = idOf;
  const deletionCallback = useRef(onDeletions);
  deletionCallback.current = onDeletions;
  const serverOwned = collection === "follow-up-dispatched";

  // Ambil data dari server (awal + polling).
  useEffect(() => {
    if (!hydrated) return;
    let stop = false;
    let inFlight = false;

    async function pull(initial: boolean) {
      if (pending.current > 0 || inFlight) return;
      // Jangan ambil data saat tab tersembunyi — mengurangi request terputus.
      if (!initial && typeof document !== "undefined" && document.visibilityState === "hidden") return;
      inFlight = true;
      const revision = serverRevision?.current;
      try {
        const result = await listRecords({ data: { collection, includeDeleted: true } });
        if (stop || pending.current > 0 || revision !== serverRevision?.current) return;
        const deleted = result.filter(r => r.deleted).map(r => r.id);
        deletionCallback.current?.(Object.fromEntries(result.filter(r => r.deleted).map(r => [r.id, JSON.parse(r.data) as DeletionAudit])));
        setDeletedIds(prev => prev.length === deleted.length && prev.every((id, i) => id === deleted[i]) ? prev : deleted);
        // Restored cases must reappear, so stale device tombstones are dropped.
        replaceTombstones(collection, deleted);
        const rows = result.filter(r => !r.deleted);
        const tomb = loadTombstones(collection);
        const alive = tomb.size ? rows.filter((r) => !tomb.has(r.id)) : rows;
        const map = new Map(alive.map((r) => [r.id, r.data]));
        if (!serverOwned && initial && alive.length === 0 && itemsRef.current.length > 0) {
          // Pertama kali: unggah data lama dari perangkat ini.
          synced.current = new Map();
          setItems(itemsRef.current.filter(item => !tomb.has(idRef.current(item))));
          onReady?.(true);
          return;
        }
        const prev = synced.current;
        synced.current = map;
        const same =
          prev &&
          prev.size === map.size &&
          [...map].every(([id, json]) => prev.get(id) === json);
        if (!same || initial || serverOwned) {
          const list = alive.map((r) => JSON.parse(r.data) as T & { createdAt?: string; submittedAt?: string });
          list.sort((a, b) =>
            String(b.createdAt ?? b.submittedAt ?? "").localeCompare(
              String(a.createdAt ?? a.submittedAt ?? ""),
            ),
          );
          if (!serverOwned || !same || list.length !== itemsRef.current.length || list.some((item, i) => JSON.stringify(item) !== JSON.stringify(itemsRef.current[i]))) setItems(list);
        }
        onReady?.(true);
      } catch {
        /* offline / request terputus — coba lagi nanti */
      } finally {
        inFlight = false;
      }
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") void pull(false);
    };
    void pull(true);
    const t = setInterval(() => void pull(false), POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [collection, hydrated, onReady, setItems, serverOwned, serverRevision]);

  // Kirim perubahan lokal ke server.
  useEffect(() => {
    if (collection === "follow-up-dispatched") return;
    const prev = synced.current;
    if (!hydrated || !prev) return;
    const next = new Map<string, string>();
    for (const it of items) next.set(idRef.current(it), JSON.stringify(it));
    const upserts: { id: string; data: string }[] = [];
    const deletes: string[] = [];
    for (const [id, json] of next) if (prev.get(id) !== json) upserts.push({ id, data: json });
    for (const id of prev.keys()) if (!next.has(id)) deletes.push(id);
    if (!upserts.length && !deletes.length) return;
    addTombstones(collection, deletes);
    synced.current = next;
    pending.current++;
    syncRecords({ data: { collection, upserts, deletes } })
      .catch(() => {
        synced.current = prev; // gagal: coba lagi di perubahan berikutnya
      })
      .finally(() => {
        pending.current--;
      });
  }, [items, hydrated, collection]);
  return deletedIds;
}
