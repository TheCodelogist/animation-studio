// One page of a list for server-paged screens (src/components/ui/Pager.tsx draws the buttons). Page counted from 1, clamped.
export const pageOf = <T>(all: T[], page: number, per: number) => {
  const pages = Math.max(1, Math.ceil(all.length / per)),
    p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: all.slice((p - 1) * per, p * per), page: p, pages, total: all.length };
};
