import Link from "next/link";
import { SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-16 text-center">
      <span className="text-xs font-semibold text-muted-foreground">
        Error 404
      </span>
      <SearchX className="size-12 text-primary" aria-hidden />
      <h1 className="text-3xl font-semibold tracking-tight">
        Página no encontrada
      </h1>
      <p className="text-muted-foreground">
        La página o la elección que buscas no existe o ya no está disponible.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Volver al inicio</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/elecciones">Ver todas las elecciones</Link>
        </Button>
      </div>
    </div>
  );
}
