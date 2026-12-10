// Conservative event identity: shared artwork alone is never sufficient.
export function activityIdentity(id: string, title: unknown, organizer: unknown, venue: unknown): string {
  const normalize = (value: unknown) => typeof value === "string" ? value.normalize("NFKC").toLowerCase().replace(/\s+/g, "").trim() : "";
  const parts = [title, organizer, venue].map(normalize);
  return parts.every(part => part && !/待定|待確認|待确认|tbc|unknown|untitled/i.test(part)) ? JSON.stringify(parts) : "id:" + id;
}

export function groupActivities<T extends { id: string }>(records: readonly T[], keyOf: (record: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  const seen = new Set<string>();
  for (const record of records) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    const key = keyOf(record);
    const group = groups.get(key) || [];
    group.push(record);
    groups.set(key, group);
  }
  return [...groups.values()];
}
