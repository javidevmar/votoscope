import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type BreadcrumbItem = { label: string; href?: string };

export type ScopeHeaderBadge = {
  label: string;
  variant?: "default" | "outline" | "secondary";
};

export type ScopeHeaderProps = {
  backHref?: string;
  backLabel?: string;
  breadcrumbs?: readonly BreadcrumbItem[];
  title: string;
  subtitle: string;
  badges?: readonly ScopeHeaderBadge[];
};

/**
 * Shared scope header: optional back button, optional breadcrumb with real
 * links and `aria-current="page"`, the h1, its subtitle and the badges row.
 */
export function ScopeHeader({
  backHref,
  backLabel,
  breadcrumbs,
  title,
  subtitle,
  badges,
}: ScopeHeaderProps) {
  return (
    <header className="space-y-3">
      {backHref && backLabel ? (
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link href={backHref}>
              <ArrowLeft aria-hidden />
              {backLabel}
            </Link>
          </Button>
        </div>
      ) : null}

      {breadcrumbs && breadcrumbs.length > 0 ? (
        <nav
          aria-label="Ruta de navegación"
          className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
        >
          <ol className="flex flex-wrap items-center gap-2">
            {breadcrumbs.map((item, index) => {
              const current = index === breadcrumbs.length - 1;
              return (
                <li key={`${item.label}-${index}`} className="flex items-center gap-2">
                  {item.href && !current ? (
                    <Link
                      href={item.href}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={current ? "page" : undefined}
                      className={current ? "text-foreground" : undefined}
                    >
                      {item.label}
                    </span>
                  )}
                  {current ? null : (
                    <ChevronRight aria-hidden className="size-4" />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="text-muted-foreground">{subtitle}</p>
      {badges && badges.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {badges.map((badge) => (
            <Badge
              key={badge.label}
              variant={badge.variant}
              className="tabular-nums"
            >
              {badge.label}
            </Badge>
          ))}
        </div>
      ) : null}
    </header>
  );
}
