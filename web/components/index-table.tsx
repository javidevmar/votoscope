import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type IndexTableColumn = {
  id: string;
  label: string;
  align?: "left" | "right";
  hideBelow?: "sm" | "md" | "lg" | "xl";
  nowrap?: boolean;
  muted?: boolean;
};

export type IndexTableRow = {
  key: string | number;
  href: string;
  ariaLabel: string;
  title: string;
  subtitle?: string | null;
  mobileMeta?: ReactNode;
  badge?: string | null;
  cells: Readonly<Record<string, ReactNode>>;
};

export type IndexTableProps = {
  primaryColumnLabel: string;
  columns: readonly IndexTableColumn[];
  rows: readonly IndexTableRow[];
  emptyTitle?: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
};

const HIDE_BELOW_CLASS: Record<
  NonNullable<IndexTableColumn["hideBelow"]>,
  string
> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

/**
 * Shared Server Component listing for `/elecciones` and `/sondeos`: scoped
 * headers, one stretched link per row, decorative arrow, mobile column collapse
 * and an empty state with an optional recovery action.
 */
export function IndexTable({
  primaryColumnLabel,
  columns,
  rows,
  emptyTitle = "Sin datos",
  emptyDescription,
  emptyAction,
}: IndexTableProps) {
  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{emptyTitle}</CardTitle>
          <CardDescription>{emptyDescription}</CardDescription>
          {emptyAction ? <div className="pt-2">{emptyAction}</div> : null}
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden py-0">
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{primaryColumnLabel}</TableHead>
              {columns.map((column, index) => (
                <TableHead
                  key={column.id}
                  scope="col"
                  className={cn(
                    column.align === "right" && "text-right",
                    column.hideBelow && HIDE_BELOW_CLASS[column.hideBelow],
                    column.nowrap && "whitespace-nowrap",
                    index === columns.length - 1 && "max-sm:pr-6",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
              <TableHead scope="col" className="hidden w-10 sm:table-cell" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.key}
                className="group relative hover:bg-surface-container/60 focus-within:outline-none focus-within:ring-2 focus-within:ring-ring"
              >
                <TableCell className="whitespace-normal">
                  <Link
                    href={row.href}
                    aria-label={row.ariaLabel}
                    className="flex flex-col gap-1 after:absolute after:inset-0 after:content-['']"
                  >
                    <span className="font-medium">{row.title}</span>
                    {row.subtitle ? (
                      <span className="break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">
                        {row.subtitle}
                      </span>
                    ) : null}
                    {row.mobileMeta ? (
                      <span className="text-sm tabular-nums text-muted-foreground sm:hidden">
                        {row.mobileMeta}
                      </span>
                    ) : null}
                    {row.badge ? (
                      <Badge variant="secondary" className="w-fit font-normal">
                        {row.badge}
                      </Badge>
                    ) : null}
                  </Link>
                </TableCell>
                {columns.map((column, index) => (
                  <TableCell
                    key={column.id}
                    className={cn(
                      column.align === "right" && "text-right",
                      column.hideBelow && HIDE_BELOW_CLASS[column.hideBelow],
                      column.muted && "text-muted-foreground",
                      column.nowrap && "whitespace-nowrap",
                      index === columns.length - 1 && "max-sm:pr-6",
                    )}
                  >
                    {row.cells[column.id]}
                  </TableCell>
                ))}
                <TableCell className="hidden sm:table-cell">
                  <ArrowRight
                    aria-hidden
                    className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
