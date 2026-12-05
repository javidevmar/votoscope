import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { PollsPaginationDto } from "@/lib/dto.ts";
import { formatInteger } from "@/lib/format.ts";
import {
  buildPaginationWindow,
  buildPollsHref,
  formatPaginationRange,
} from "@/lib/polls.ts";

export type PollsPaginationProps = {
  pagination: PollsPaginationDto;
  pollster: string | null;
  party: string | null;
};

/** Accessible server pagination: visible range, compact window and prev/next. */
export function PollsPagination({
  pagination,
  pollster,
  party,
}: PollsPaginationProps) {
  const range = formatPaginationRange(
    pagination.total,
    pagination.page,
    pagination.pageSize,
  );
  const paginationWindow = buildPaginationWindow(
    pagination.page,
    pagination.totalPages,
  );

  if (pagination.totalPages <= 1) return null;

  const hrefFor = (page: number) =>
    buildPollsHref({
      pollster,
      party,
      page,
      pageSize: pagination.pageSize,
    });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm tabular-nums text-muted-foreground">
        {range
          ? `${formatInteger(range.from)}–${formatInteger(range.to)} de ${formatInteger(pagination.total)} sondeos`
          : `${formatInteger(pagination.total)} sondeos`}
      </p>

      <nav
        aria-label="Paginación de sondeos"
        className="flex flex-wrap items-center gap-2"
      >
        {pagination.hasPrevious ? (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(pagination.page - 1)}>Anterior</Link>
          </Button>
        ) : null}

        <span className="text-sm tabular-nums text-muted-foreground sm:hidden">
          Página {pagination.page} de {pagination.totalPages}
        </span>

        <ul className="hidden items-center gap-1 sm:flex">
          {paginationWindow.map((item) =>
            item.kind === "ellipsis" ? (
              <li
                key={item.key}
                aria-hidden
                className="px-1 text-sm text-muted-foreground"
              >
                …
              </li>
            ) : item.current ? (
              <li key={item.page}>
                <span
                  aria-current="page"
                  className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-sm font-medium tabular-nums text-primary-foreground"
                >
                  {item.page}
                </span>
              </li>
            ) : (
              <li key={item.page}>
                <Link
                  href={hrefFor(item.page)}
                  className="inline-flex size-8 items-center justify-center rounded-md text-sm tabular-nums text-muted-foreground hover:bg-surface-container hover:text-foreground"
                >
                  {item.page}
                </Link>
              </li>
            ),
          )}
        </ul>

        {pagination.hasNext ? (
          <Button asChild variant="outline" size="sm">
            <Link href={hrefFor(pagination.page + 1)}>Siguiente</Link>
          </Button>
        ) : null}
      </nav>
    </div>
  );
}
