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
│   ├── _lib/               # db.ts, gold.ts (SQL de gold.*), params.ts, elections.ts, territory.ts, polls.ts
│   └── gold/               # latest-election, national-results, elections (índice, detalle, series y territory) y polls (listado y detalle)
├── elecciones/
│   ├── page.tsx            # índice /elecciones
│   ├── [id]/page.tsx       # ficha /elecciones/[id] (nacional + listado de CCAA)
│   ├── [id]/ccaa/[code]/page.tsx       # ficha /elecciones/[id]/ccaa/[code]
│   └── [id]/provincia/[code]/page.tsx  # ficha /elecciones/[id]/provincia/[code]
├── sondeos/
│   ├── page.tsx            # listado /sondeos (filtros y paginación en la URL)
│   └── [id]/page.tsx       # ficha /sondeos/[id] (hemiciclo estimado y atribución)
├── layout.tsx · page.tsx · not-found.tsx · globals.css
components/                 # app-shell, site-nav, index-table, scope-header, scope-summary-card, seat-chart, results-table, election-scope-view, territory-list, polls-filters, polls-pagination, polls-attribution, ui/
lib/                        # format.ts, dto.ts, hemicycle.ts, territory.ts, polls.ts, logging.ts y utils.ts
tests/                      # *.test.ts con node --test
```

- **Rutas**: `/` (portada), `/elecciones` (todas las elecciones por fecha descendente), `/elecciones/[id]` (ficha nacional: resumen con 8 métricas de participación/votos, hemiciclo de círculos, tabla y listado enlazado de CCAA), `/elecciones/[id]/ccaa/[code]` (ficha de la CCAA con donut completo limpio, breadcrumbs, tabla y «Provincias de …» enlazadas), `/elecciones/[id]/provincia/[code]` (ficha provincial con breadcrumb completo y enlace de vuelta a su CCAA), `/sondeos` (listado de encuestas agrupadas por sondeo, con filtros por encuestadora y partido y paginación en servidor reflejada en la URL) y `/sondeos/[id]` (ficha del sondeo con la ficha electoral compartida: hemiciclo de escaños estimados por la media de los rangos, resumen de 6 métricas, tabla con mini barras y atribución CC BY-SA). Las fichas devuelven `404` si el `id` o el código INE son inválidos o no existen.
- **BFF**: toda consulta a PostgreSQL o a servicios externos vive en `app/api/`; las páginas y componentes no importan `pg` ni contienen SQL. Las páginas (Server Components `force-dynamic`) importan los servicios de `app/api/_lib/gold.ts` y los ejecutan en servidor; el navegador solo puede llamar a `/api/*`. Endpoints `GET` con `Cache-Control: no-store`: `/api/gold/latest-election`, `/api/gold/national-results`, `/api/gold/elections`, `/api/gold/elections/[id]`, `/api/gold/elections/[id]/series`, `/api/gold/elections/[id]/territory`, `/api/gold/polls` (filtros y paginación en servidor) y `/api/gold/polls/[id]` (detalle). Validan `id`, `method`, los códigos/nivel territoriales, los filtros de sondeos y `parsePollId`; el listado de sondeos valida además los `searchParams` con `parsePollsSearchParams` antes de consultar. El turnout territorial se agrega en servidor desde `gold.station_turnout` por `community_ine_code`/`province_ine_code` mediante `getCommunityTurnout`/`getProvinceTurnout`.
- **Rol `votoscope_web`**: solo lectura sobre `gold` (sin acceso a `silver`/`bronze`), creado por la migración del ingestador.
- **UI**: Tailwind CSS 4 + shadcn/ui (`components.json`, tokens de Stitch en `app/globals.css`, tipografía `Inter`) y gráficos con `recharts`/`react-is`. Para añadir componentes: `pnpm dlx shadcn@latest add <componente>`.

## Tests

- Herméticos (sin base): estructura y frontera del BFF, contrato del SQL, formato, hemiciclo, sondeos (agrupación, filtros, paginación, escaños estimados y atribución), logging y documentación.
- Live: `tests/gold_live.test.ts` consulta la base local; se salta sin `DATABASE_URL` o si Postgres no responde.
- El render de las páginas se comprueba con `pnpm dev` (el runner nativo no transforma `.tsx`).
