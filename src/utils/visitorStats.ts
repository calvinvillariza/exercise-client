export interface Visitor {
  id: string;
  name: string;
  company: string;
  email: string | null;
  createdAt: string;
}

export interface Count {
  label: string;
  count: number;
}

/** Monday 00:00 of the week `date` is in, in the viewer's own time zone. */
const startOfWeek = (date: Date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
};

/** Visitors in each of the last `weeks` weeks, oldest first. Weeks without
 * visitors are included, or the chart would hide the gaps. */
export const countByWeek = (
  visitors: readonly Visitor[],
  weeks = 8,
  now = new Date(),
): Count[] =>
  Array.from({ length: weeks }, (_, i) => {
    const start = startOfWeek(now);
    start.setDate(start.getDate() - 7 * (weeks - 1 - i));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);

    return {
      label: start.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      count: visitors.filter((v) => {
        const at = new Date(v.createdAt);
        return at >= start && at < end;
      }).length,
    };
  });

/** Companies with the most visitors. "ACME" and "Acme " count as one. */
export const topCompanies = (
  visitors: readonly Visitor[],
  max = 5,
): Count[] => {
  const counts = new Map<string, Count>();
  for (const { company } of visitors) {
    const key = company.trim().toLowerCase();
    const entry = counts.get(key) ?? { label: company.trim(), count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, max);
};
