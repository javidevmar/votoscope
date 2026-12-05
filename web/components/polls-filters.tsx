import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { PollPartyOptionDto, PollsterOptionDto } from "@/lib/dto.ts";

export type PollsFiltersProps = {
  pollsters: readonly PollsterOptionDto[];
  parties: readonly PollPartyOptionDto[];
  pollster: string | null;
  party: string | null;
  pageSize: number;
  invalidParams: readonly ("pollster" | "party" | "page" | "pageSize")[];
};

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

const selectClassName =
  "h-9 rounded-md border border-border bg-surface px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Native GET filter form: the state lives in the URL and PostgreSQL filters. */
export function PollsFilters({
  pollsters,
  parties,
  pollster,
  party,
  pageSize,
  invalidParams,
}: PollsFiltersProps) {
  return (
    <div className="space-y-3">
      {invalidParams.length > 0 ? (
        <p
          role="status"
          className="rounded-md border border-border bg-surface-container px-4 py-2 text-sm text-muted-foreground"
        >
          Los filtros no válidos se han restablecido al valor por defecto:{" "}
          {invalidParams.join(", ")}.
        </p>
      ) : null}

      <form
        method="GET"
        action="/sondeos"
        className="flex flex-wrap items-end gap-3"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="polls-pollster" className="text-sm font-medium">
            Encuestadora
          </label>
          <select
            id="polls-pollster"
            name="pollster"
            defaultValue={pollster ?? ""}
            className={selectClassName}
          >
            <option value="">Todas</option>
            {pollsters.map((option) => (
              <option key={option.pollsterSlug} value={option.pollsterSlug}>
                {option.pollsterName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="polls-party" className="text-sm font-medium">
            Partido
          </label>
          <select
            id="polls-party"
            name="party"
            defaultValue={party ?? ""}
            className={selectClassName}
          >
            <option value="">Todos</option>
            {parties.map((option) => (
              <option key={option.partySlug} value={option.partySlug}>
                {option.partyName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="polls-page-size" className="text-sm font-medium">
            Por página
          </label>
          <select
            id="polls-page-size"
            name="pageSize"
            defaultValue={String(pageSize)}
            className={selectClassName}
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <Button type="submit">Aplicar</Button>
        <Button asChild variant="ghost">
          <Link href="/sondeos">Limpiar filtros</Link>
        </Button>
      </form>
    </div>
  );
}
