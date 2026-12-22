/** Decision dates are calendar days stored at UTC midnight. */
export function reviewWindow(today = new Date()) {
  const start = new Date(today.toISOString().slice(0, 10) + "T00:00:00Z");
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  return { start, end };
}

export function reviewLabel(date: string, today = new Date()) {
  const key = date.slice(0, 10);
  const now = today.toISOString().slice(0, 10);
  if (key === now) return "Review today";
  return (key < now ? "Overdue since " : "Review by ") + key;
}
