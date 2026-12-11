export async function fillChatHistoryGap<T extends { id: string }>(
  latest: T[],
  hasMore: boolean,
  knownIds: ReadonlySet<string>,
  loadBefore: (id: string) => Promise<{ items: T[]; hasMore: boolean }>,
) {
  let items = latest;
  while (hasMore && items.length > 0 && !items.some((item) => knownIds.has(item.id))) {
    const older = await loadBefore(items[0].id);
    if (older.items.length === 0) break;
    items = [...older.items, ...items];
    hasMore = older.hasMore;
  }
  return { items, hasMore };
}
