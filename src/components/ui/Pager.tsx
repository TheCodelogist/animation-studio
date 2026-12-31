"use client";
// Page buttons for server-paged lists: Previous, the first / last page and the ones around the current, Next.
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  if (pages <= 1) return null;
  const nums = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return (
    <nav className="flex items-center justify-center gap-1 py-3" aria-label="Pages">
      <button type="button" className="btn h-8" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-xs text-muted-foreground">…</span>}
          <button
            type="button"
            aria-current={n === page ? "page" : undefined}
            className={`btn h-8 w-8 justify-center px-0 ${n === page ? "btn-on" : ""}`}
            onClick={() => onPage(n)}
          >
            {n}
          </button>
        </span>
      ))}
      <button type="button" className="btn h-8" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
