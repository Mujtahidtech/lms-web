"use client";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button, Card, Skeleton } from "@/src/shared/ui";

export type DataColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  searchValue?: (row: T) => string;
};

/**
 * Simple data table (SRS 6.2): search + basic sorting + pagination, kept in
 * component state (nuqs URL sync intentionally deferred — documented in the
 * phase report). On small screens the table collapses into stacked cards.
 */
export function DataTable<T extends { id: string }>({
  columns, rows, loading, error, emptyText, onRetry, pageSize = 10, searchPlaceholder,
}: {
  columns: DataColumn<T>[];
  rows: T[];
  loading?: boolean;
  error?: boolean;
  emptyText: string;
  onRetry?: () => void;
  pageSize?: number;
  searchPlaceholder?: string;
}) {
  const t = useTranslations("table");
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let out = rows;
    const needle = q.trim().toLowerCase();
    if (needle) {
      out = out.filter((r) => columns.some((c) => (c.searchValue ? c.searchValue(r) : "").toLowerCase().includes(needle)));
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        out = [...out].sort((a, b) => {
          const va = col.sortValue!(a); const vb = col.sortValue!(b);
          return (va < vb ? -1 : va > vb ? 1 : 0) * sortDir;
        });
      }
    }
    return out;
  }, [rows, q, sortKey, sortDir, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) { setSortDir((d) => (d === 1 ? -1 : 1)); }
    else { setSortKey(key); setSortDir(1); }
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder={searchPlaceholder ?? t("search")}
          aria-label={searchPlaceholder ?? t("search")}
          className="min-h-10 w-full rounded-lg border border-border bg-surface ps-9 pe-3 text-sm outline-none focus:border-primary"
        />
      </div>

      {loading ? (
        <div className="space-y-2" aria-label={t("loading")}>
          <Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" />
        </div>
      ) : error ? (
        <Card className="py-8 text-center">
          <p className="text-muted-foreground">{t("error")}</p>
          {onRetry && <Button className="mt-4" variant="outline" onClick={onRetry}>{t("retry")}</Button>}
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="py-8 text-center"><p className="text-muted-foreground">{q ? t("noResults") : emptyText}</p></Card>
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-start">
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className="px-4 py-3 font-semibold text-muted-foreground">
                      {c.sortValue ? (
                        <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-foreground" aria-label={`${t("sortBy")} ${c.header}`}>
                          {c.header}
                          {sortKey === c.key ? (sortDir === 1 ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />) : <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />}
                        </button>
                      ) : c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0 hover:bg-background/60">
                    {columns.map((c) => <td key={c.key} className="px-4 py-3">{c.render(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {pageRows.map((r) => (
              <Card key={r.id} className="p-4">
                <dl className="space-y-2">
                  {columns.map((c) => (
                    <div key={c.key} className="flex items-start justify-between gap-4">
                      <dt className="text-xs font-semibold text-muted-foreground">{c.header}</dt>
                      <dd className="text-end text-sm">{c.render(r)}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            ))}
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} aria-label={t("prev")}>
                <ChevronRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" aria-hidden /> {t("prev")}
              </Button>
              <span className="text-sm text-muted-foreground">{t("pageOf", { page: safePage, pages })}</span>
              <Button variant="outline" size="sm" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)} aria-label={t("next")}>
                {t("next")} <ChevronLeft className="h-4 w-4 ltr:rotate-180" aria-hidden />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

