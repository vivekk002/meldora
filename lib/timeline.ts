export const timelineTypes = {
  all: "All activity", tasks: "Tasks", documents: "Documents", decisions: "Decisions", links: "Decision links", github: "GitHub links",
};
type Params = Record<string, string | string[] | undefined>;
function date(raw: Params[string]) {
  if (typeof raw !== "string" || !/^\d{4}-\d\d-\d\d$/.test(raw)) return "";
  const d = new Date(raw);
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === raw ? raw : "";
}

export function timelineQuery(params: Params) {
  const type = typeof params.type === "string" && Object.hasOwn(timelineTypes, params.type) ? params.type : "all";
  const from = date(params.from), to = date(params.to);
  const invalid = Boolean((params.from && !from) || (params.to && !to) || (from && to && from > to));
  const raw = params.after ?? params.before;
  const cursor = typeof raw === "string" && /^(\d{1,15}):(activity|link|revision|pull|issue):([\w-]{1,128})$/.exec(raw);
  const newer = Boolean(cursor && params.after);
  const dir = newer ? "asc" as const : "desc" as const;
  const pageSize = 30;
  function windowFor(source: string) {
    const range = { createdAt: {
      ...(from && { gte: new Date(from) }),
      ...(to && { lt: new Date(Date.parse(to) + 86400000) }),
    } };
    if (!cursor) return range;
    const at = new Date(Number(cursor[1]));
    const same = source === cursor[2];
    const includeTie = newer ? source > cursor[2] : source < cursor[2];
    const side = newer ? { gt: at } : { lt: at };
    return { AND: [range, { OR: [
      { createdAt: side },
      ...(same ? [{ createdAt: at, id: newer ? { gt: cursor[3] } : { lt: cursor[3] } }] : includeTie ? [{ createdAt: at }] : []),
    ] }] };
  }
  function href(item: {at: Date; id: string}, side: "after" | "before") {
    const query = new URLSearchParams({ type, from, to, [side]: item.at.getTime() + ":" + item.id });
    return "/dashboard/timeline?" + query;
  }
  return { type, from, to, invalid, windowFor, newer, dir, pageSize, href, paged: !!cursor };
}
