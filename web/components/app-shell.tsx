import Link from "next/link";
import { Landmark } from "lucide-react";

import { SiteNav } from "@/components/site-nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-6">
          <Landmark className="size-6" aria-hidden />
          <span className="text-lg font-semibold tracking-tight">Votoscope</span>
        </div>
        <div className="flex-1 px-3 py-4">
          <SiteNav variant="desktop" />
        </div>
      </aside>

      <div className="flex min-h-svh flex-col lg:pl-[272px]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 lg:hidden">
          <SiteNav variant="mobile" />
          <Link href="/" className="text-base font-semibold tracking-tight">
            Votoscope
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-10">
          {children}
        </main>

        <footer className="border-t border-border bg-surface">
          <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-10">
            <p>
              Resultados electorales:{" "}
              <a
                href="https://infoelectoral.interior.gob.es"
                className="font-medium text-primary hover:text-primary-hover"
                target="_blank"
                rel="noreferrer"
              >
                infoelectoral.interior.gob.es
              </a>{" "}
              (Ministerio del Interior).
            </p>
            <p>
              Datos de sondeos: Wikipedia, bajo licencia{" "}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                className="font-medium text-primary hover:text-primary-hover"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-SA
              </a>
              .
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
