# Votoscope — web

Frontend del agregador de resultados electorales de España. Next.js (App Router, TypeScript) que lee las vistas `gold` en servidor a través de un BFF en `app/api/`. El contrato de datos está en [`../docs/db/gold.md`](../docs/db/gold.md) y las reglas para agentes en [`AGENTS.md`](AGENTS.md).

## Requisitos

- Node **≥ 24** (el runner de tests usa el *type stripping* nativo de TypeScript).
- pnpm **10.28** (el `packageManager` del `package.json` lo fija con Corepack: `corepack enable`).
- El Postgres local del repo (`docker compose up -d --wait`) con las migraciones aplicadas (`cd ingestor && uv run alembic upgrade head`).

## Instalación y entorno

```bash
cd web
pnpm install
cp .env.example .env.local
```

`.env.local` (gitignored) necesita:

- `DATABASE_URL` con el rol de solo lectura `votoscope_web`, por defecto `postgresql://votoscope_web:votoscope_web@localhost:5434/votoscope`.
- `LOG_LEVEL` (`debug`/`info`/`warn`/`error`; por defecto `info`).

La contraseña del rol no está en la migración: se fija por entorno. En local, una vez:

```bash
docker compose exec db psql -U votoscope -d votoscope \
  -c "ALTER ROLE votoscope_web PASSWORD 'votoscope_web'"
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | servidor de desarrollo en <http://localhost:3000> |
| `pnpm build` | build de producción (no necesita base: la portada es `force-dynamic`) |
| `pnpm start` | sirve el build |
| `pnpm lint` | ESLint (`eslint-config-next`) |
| `pnpm test` | tests con `node --test` (carga `.env.local` si existe) |

## Estructura

```
app/
├── api/                    # BFF: única frontera de datos
│   ├── _lib/               # db.ts, gold.ts (SQL de gold.*), params.ts, elections.ts
│   └── gold/               # latest-election, national-results y elections (índice, detalle y series)
├── elecciones/
│   ├── page.tsx            # índice /elecciones
│   └── [id]/page.tsx       # ficha /elecciones/[id]
├── layout.tsx · page.tsx · not-found.tsx · globals.css
components/                 # app-shell, site-nav, seat-hemicycle, national-results-*, ui/
lib/                        # format.ts, hemicycle.ts, logging.ts y utils.ts
tests/                      # *.test.ts con node --test
```

- **Rutas**: `/` (portada), `/elecciones` (todas las elecciones por fecha descendente) y `/elecciones/[id]` (resumen, participación/abstención, hemiciclo, barras y tabla; `404` si el id es inválido o no existe).
- **BFF**: toda consulta a PostgreSQL o a servicios externos vive en `app/api/`; las páginas y componentes no importan `pg` ni contienen SQL. Las páginas (Server Components `force-dynamic`) importan los servicios de `app/api/_lib/gold.ts` y los ejecutan en servidor; el navegador solo puede llamar a `/api/*`. Endpoints `GET` con `Cache-Control: no-store`: `/api/gold/latest-election`, `/api/gold/national-results`, `/api/gold/elections`, `/api/gold/elections/[id]` y `/api/gold/elections/[id]/series` (detalle y series validan `id` y `method`).
- **Rol `votoscope_web`**: solo lectura sobre `gold` (sin acceso a `silver`/`bronze`), creado por la migración del ingestador.
- **UI**: Tailwind CSS 4 + shadcn/ui (`components.json`, tokens de Stitch en `app/globals.css`, tipografía `Inter`) y gráficos con `recharts`/`react-is`. Para añadir componentes: `pnpm dlx shadcn@latest add <componente>`.

## Tests

- Herméticos (sin base): estructura y frontera del BFF, contrato del SQL, formato, hemiciclo, logging y documentación.
- Live: `tests/gold_live.test.ts` consulta la base local; se salta sin `DATABASE_URL` o si Postgres no responde.
- El render de las páginas se comprueba con `pnpm dev` (el runner nativo no transforma `.tsx`).
