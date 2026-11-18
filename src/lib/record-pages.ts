/** Read complete snapshots; never treat a partial or failed page as the collection. */
export async function readRecordPages<T extends { id: string }>(
  readPage: (after: string | undefined, size: number) => Promise<T[]>,
  size = 500,
): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await readPage(after, size);
    const last = page.at(-1);
    if (!last) return rows;
    rows.push(...page);
    if (page.length < size) return rows;
    after = last.id;
  }
}

/** Keep each ID lookup below the Data API's row and request-size ceilings. */
export async function readSelectedRecords<T extends { id: string }>(
  ids: readonly string[],
  readBatch: (ids: string[]) => Promise<T[]>,
  size = 100,
): Promise<T[]> {
  const ordered = [...new Set(ids)];
  const found = new Map<string, T>();
  for (let i = 0; i < ordered.length; i += size) {
    for (const row of await readBatch(ordered.slice(i, i + size))) found.set(row.id, row);
  }
  return ordered.flatMap((id) => {
    const row = found.get(id);
    return row ? [row] : [];
  });
}