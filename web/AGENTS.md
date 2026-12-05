# AGENTS.md — web

Contexto del frontend. Antes de tocar nada, lee también el `AGENTS.md` de la raíz del repo.

Proceso: toda feature con `sdd: true` en [`../feature_list.json`](../feature_list.json) pasa por su spec en `../specs/<name>/` antes de tocar código; ver [`../AGENTS.md`](../AGENTS.md) y [`../.agents/specs.md`](../.agents/specs.md).

## Qué es

Frontend del agregador, en Next.js (App Router). Consume las vistas del esquema `gold` a través de un **BFF obligatorio** en `app/api/`: toda consulta a PostgreSQL o a servicios externos vive ahí y el navegador nunca recibe credenciales ni SQL. Las páginas se renderizan en servidor (Server Components).

## Estado

Next.js 16 (App Router, TypeScript), pnpm 10.28, Tailwind CSS 4 y shadcn/ui. Layout común de Stitch (tokens de color, tipografía `Inter`, sidebar de escritorio, cabecera/drawer móvil y pie de atribución), feature 23 (portada, índice `/elecciones`, ficha `/elecciones/[id]` y BFF de listado, detalle y series), feature 24 (páginas independientes `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]` con breadcrumbs, ficha compartida con donut completo en CCAA y provincia, 8 métricas de participación y votos agregadas desde `gold.station_turnout` y BFF `/api/gold/elections/[id]/territory`) y feature 25 (`/sondeos` y `/sondeos/[id]` con filtros por encuestadora y partido, paginación en servidor, hemiciclo de escaños estimados por la media redondeada de los rangos y atribución CC BY-SA, reutilizando `ScopeHeader`, `IndexTable` y `ElectionScopeView`, y BFF `GET /api/gold/polls` y `GET /api/gold/polls/[id]`). El contrato pantalla ↔ vista está en [`../docs/db/gold.md`](../docs/db/gold.md).

## Estructura

- `app/` — App Router: `layout.tsx` (`Inter` de `next/font/google` + `AppShell`), `page.tsx` (portada), `elecciones/page.tsx` (índice), `elecciones/[id]/page.tsx` (ficha nacional + listado enlazado de CCAA), `elecciones/[id]/ccaa/[code]/page.tsx` (ficha de la CCAA + «Provincias de …» enlazadas), `elecciones/[id]/provincia/[code]/page.tsx` (ficha provincial con breadcrumb completo y vuelta a su CCAA), `sondeos/page.tsx` (listado paginado de sondeos con filtros en la URL) y `sondeos/[id]/page.tsx` (ficha individual del sondeo con la ficha compartida), `not-found.tsx` (404 común) y `globals.css` (Tailwind + tokens de Stitch). Las fichas y los listados son Server Components `force-dynamic`; las de elecciones y la de sondeo validan `id` y código INE con `notFound()` antes de consultar la base y `/sondeos` valida sus `searchParams` antes de leer el BFF.
- `app/api/` — **BFF**, única frontera de datos:
  - `app/api/_lib/db.ts` — `getPool()` y `queryRows()` con `pg`.
  - `app/api/_lib/gold.ts` — único sitio con SQL: constantes `gold.*` (`SQL_LATEST_ELECTION`, `SQL_ELECTIONS`, `SQL_ELECTION_BY_ID`, `SQL_NATIONAL_RESULTS`, `SQL_NATIONAL_SEATS`, `SQL_COMMUNITY_RESULTS`, `SQL_COMMUNITY_SEATS`, `SQL_PROVINCE_RESULTS_BY_COMMUNITY`, `SQL_PROVINCE_SEATS_BY_COMMUNITY`, `SQL_PROVINCE_RESULTS_BY_CODE`, `SQL_PROVINCE_SEATS_BY_CODE`, `SQL_COMMUNITY_TURNOUT`, `SQL_PROVINCE_TURNOUT`, `SQL_POLLS_COUNT`, `SQL_POLLS_PAGE_IDS`, `SQL_POLL_ROWS_BY_IDS`, `SQL_POLL_BY_ID`, `SQL_POLL_POLLSTERS`, `SQL_POLL_PARTIES`, `SQL_POLL_REVISIONS`) registradas en `GOLD_SQL` (20 entradas), mapeo de filas y servicios `getElections()`, `getLatestElection()`, `getElectionById()`, `getNationalResults()`, `getNationalSeats()`, `getCommunityResults()`, `getCommunitySeats()`, `getProvinceResultsByCommunity()`, `getProvinceSeatsByCommunity()`, `getProvinceResultsByCode()`, `getProvinceSeatsByCode()`, `getCommunityTurnout()`, `getProvinceTurnout()`, `getPollsCount()`, `getPollsPageIds()`, `getPollRowsByIds()`, `getPollRowsById()`, `getPollPollsters()`, `getPollParties()` y `getPollRevisions()`; los servicios de sondeos validan `RangeError` antes de consultar.
  - `app/api/_lib/params.ts` — validación de query params (`parseElectionId`, `parseSeatMethod`, `parseTerritoryLevel`, `parseCommunityIneCode`, `parseProvinceIneCode`, `parsePollId`, `parseOptionalPollSlug`, `parsePollPage`, `parsePollPageSize`, `parsePollsSearchParams` y `readPollsRouteParams`).
  - `app/api/_lib/elections.ts` — DTOs y handlers inyectables `handleListElections`, `handleGetElectionDetail` y `handleGetElectionSeries` (`Cache-Control: no-store`; `400`/`404`/`500` enmascarados y logueados).
  - `app/api/_lib/territory.ts` — `TerritoryReader` y handler inyectable `handleGetElectionTerritory` para `GET /api/gold/elections/[id]/territory` (`level=community|province`, filtros `community`/`province`; `400`/`404`/`500` con `no-store`).
  - `app/api/_lib/polls.ts` — `PollsReader`/`loadPollsData` y `handleListPolls` para `GET /api/gold/polls` (filtros, paginación y atribución), más `PollDetailReader`, `loadPollDetail` y `handleGetPollDetail` para `GET /api/gold/polls/[id]` (`200`/`400`/`404`/`500` con `no-store` y log sin credenciales).
  - `app/api/gold/latest-election/route.ts`, `app/api/gold/national-results/route.ts`, `app/api/gold/elections/route.ts`, `app/api/gold/elections/[id]/route.ts`, `app/api/gold/elections/[id]/series/route.ts`, `app/api/gold/elections/[id]/territory/route.ts`, `app/api/gold/polls/route.ts` y `app/api/gold/polls/[id]/route.ts` — los 8 Route Handlers `GET` `force-dynamic` con `no-store`.
- `components/` — `app-shell.tsx` (sidebar de escritorio, cabecera móvil, único `<main>` y pie de atribución de Stitch), `site-nav.tsx` (Client Component con `Sheet`; enlace «Sondeos» a `/sondeos`, activo con `aria-current="page"` también en `/sondeos/[id]`), el listado compartido `components/index-table.tsx` (Card + Table con `scope="col"`, fila entera enlazada, colapso móvil y estado vacío, usado por `/elecciones` y `/sondeos`), los seis componentes compartidos de la ficha: `components/scope-header.tsx` (título, breadcrumbs, badges opcionales), `components/scope-summary-card.tsx` (tarjeta resumen), `components/seat-chart.tsx` (gráfico de escaños: `circles` con guía discontinua de mayoría y donut completo `360°` sin línea divisoria en CCAA y provincia; en sondeos, hemiciclo de escaños estimados por media de rangos), `components/results-table.tsx` (tabla de candidaturas, con `showVotes={false}` y rangos `min–max` en sondeos), `components/election-scope-view.tsx` (composición 12 columnas reutilizada por `/sondeos/[id]`) y `components/territory-list.tsx` (listado enlazado de sub-ámbitos); los auxiliares de sondeos `components/polls-filters.tsx` (formulario GET con aviso de parámetros restablecidos), `components/polls-pagination.tsx` (nav con ventana compacta y «Anterior»/«Siguiente») y `components/polls-attribution.tsx` (CC BY-SA 4.0 y `Fuente: <source>` cuando existe); `components/ui/` con los componentes shadcn/ui (`badge`, `button`, `card`, `chart`, `separator`, `sheet`, `table`).
- `lib/` — `lib/format.ts` (formato `es-ES` y fechas sin deriva horaria), `lib/hemicycle.ts` (geometría del hemiciclo, selección del modo de gráfico territorial y métricas de participación), `lib/dto.ts` (DTOs, incluidos `TerritoryLevel`, `TerritoryAreaDto`, `AreaTurnout`, `ElectionTerritoryResponse`, `SeatChartMode`, `ScopeSummaryMetric`, `ScopePartyStandingDto`, `PollSeatChartSummaryDto` y `PollDetailResponse`), `lib/territory.ts` (lógica pura: `groupCommunityStandings`, `groupProvinceStandings`, `buildCommunityHref`, `buildProvinceHref`, `findSelectedArea`, `getLeadingStanding`, `formatElectionBreadcrumbLabel` y `buildTurnoutSummaryMetrics` con las 8 métricas compartidas), `lib/polls.ts` (lógica pura de sondeos: `groupPollFlatRows`, `computePollsPagination`, `buildPollsHref`, `buildPollHref`, `selectPollHighlightParty`, `buildPaginationWindow`, `formatPaginationRange`, `computeEstimatedSeats`, `buildPollStandings`, `buildPollSeatChartSummary`, `formatPollBreadcrumbLabel`, `buildPollSummaryMetrics`, `buildWikipediaRevisionUrl` y `buildPollAttribution`), `logging.ts` y `utils.ts` (`cn`).
- `tests/` — tests con `node --test` (ver abajo).

## Comandos

```bash
pnpm install          # dependencias
pnpm dev              # http://localhost:3000
pnpm build            # build de producción (sin base: la portada es force-dynamic)
pnpm start            # servir el build
pnpm test             # node --test (carga .env.local si existe)
pnpm lint             # ESLint (eslint-config-next)
pnpm dlx shadcn@latest add <componente>   # añadir UI de shadcn
```

## Configuración

- Copiar `.env.example` a `.env.local` (gitignored). Next carga `.env.local` solo en servidor.
- `DATABASE_URL` usa el rol de solo lectura `votoscope_web` (`postgresql://…`, sin `+psycopg`). **Nunca** `NEXT_PUBLIC_DATABASE_URL`: la credencial no llega al cliente.
- `LOG_LEVEL` (`debug`/`info`/`warn`/`error`; por defecto `info`) fija el nivel del logging de servidor.

## Rol de base de datos

- `votoscope_web` lo crea la migración del ingestador (`ingestor/alembic/versions/*_web_readonly_role.py`): `LOGIN`, sin atributos de administración, `USAGE` en `gold`, `SELECT` en sus vistas y privilegios por defecto para vistas futuras. No tiene acceso a `silver`/`bronze` ni escritura/`CREATE` en `gold`.
- La migración **no fija contraseña**. En local, una vez:

  ```bash
  docker compose exec db psql -U votoscope -d votoscope \
    -c "ALTER ROLE votoscope_web PASSWORD 'votoscope_web'"
  ```

  En producción la contraseña se configura en el panel del proveedor y se pasa como secreto (`DATABASE_URL`) al runtime de Vercel.

## Reglas

- **Solo lectura**: la web nunca escribe ni migra la base de datos; de eso se encarga el ingestador.
- **BFF obligatorio**: toda llamada a PostgreSQL o a servicios externos vive bajo `web/app/api/`; las páginas, componentes y `lib/` no importan `pg` ni contienen SQL. El navegador solo puede llamar a los Route Handlers `/api/*` (nunca a la base). Nada de Server Actions que sirvan datos.
- Los Route Handlers validan la entrada, responden `Cache-Control: no-store` y traducen cualquier fallo a `500 { error: "internal" }` sin filtrar SQL, credenciales ni stack.
- Consultar las vistas `gold.*`, no las tablas `silver` directamente. Si falta un dato para una pantalla, se añade la vista en el ingestador (ERD ↔ modelos ↔ migración). Contrato de datos: [`../docs/db/gold.md`](../docs/db/gold.md).
- Las credenciales de Postgres nunca llegan al cliente: los datos se leen en servidor.
- **Dependencias**: pnpm y la lista aprobada en [`../specs/016_web_scaffold/design.md`](../specs/016_web_scaffold/design.md). Ninguna nueva sin consentimiento explícito del usuario (ver [`../.agents/conventions.md`](../.agents/conventions.md)).

## Logging

- `lib/logging.ts`, sin dependencias: `LogLevel`, `parseLogLevel`, `createLogger(sink?)` y `logger`.
- Niveles `debug`/`info`/`warn`/`error`; `debug`/`info` → `console.log`, `warn` → `console.warn`, `error` → `console.error`.
- El nivel efectivo se calcula en cada llamada desde `LOG_LEVEL`; si falta o no es válido, `info`. Formato: fecha ISO, nivel y ámbito `[votoscope-web]`.
- Nunca se loguean la URL de conexión ni credenciales.

## Diseño (Stitch)

MCP remoto `stitch` (`https://stitch.googleapis.com/mcp`), disponible en OpenCode
y Antigravity. En OpenCode la clave se lee de
`~/.config/opencode/stitch-api-key` (`{file:…}` en `opencode.json`), nunca del
repositorio.

El proyecto canónico de este frontend es
[Votoscope](https://stitch.google.com/projects/732536898121434022)
(`projectId` `732536898121434022`): úsalo en `list_screens`, `get_screen`,
`download_file`, etc. Sus pantallas (nacional, CCAA, provincia y municipio;
desktop/tablet/mobile) son la referencia visual de `web/`. Stitch es solo una
herramienta de diseño: el código de producción no depende de él en runtime.

La tipografía es `Inter` (`next/font/google`, variable `--font-sans`) y los
gráficos usan la pila aprobada `recharts` (`^3`) + `react-is` (`^19`) a través
de los componentes `chart` de shadcn/ui; no se añaden otras librerías de
gráficos. Los tokens de Stitch viven en `app/globals.css`.

## Tests

- Runner nativo de Node: `node --test` (sin framework ni transpilador; Node ≥ 24). Los tests viven en `web/tests/*.test.ts`.
- Imports relativos **con extensión explícita** (`.ts`); `tsconfig.json` tiene `allowImportingTsExtensions`.
- Herméticos (sin base): `structure.test.ts` (layout, tokens, componentes, rutas y frontera BFF), `bff.test.ts` (Route Handlers y handlers inyectables), `gold_contract.test.ts` (contrato SQL), `territory.test.ts` (agrupación territorial, rutas `/ccaa/` y `/provincia/`, breadcrumb y las 8 métricas de turnout), `polls.test.ts` (agrupación de sondeos, filtros, paginación, URLs de Wikipedia, escaños estimados, standings, resumen y breadcrumb), `format.test.ts` (formato `es-ES`), `hemicycle.test.ts` (geometría, fusión y métricas), `logging.test.ts` y `docs.test.ts` (estos documentos, `docs/db/gold.md`, `.agents/conventions.md` y `README.md`).
- Live (se saltan sin `DATABASE_URL`, base o datos): `gold_live.test.ts` ejecuta los servicios reales contra `gold` (`getElections`, `getElectionById`, `getNationalSeats`, `getPollsPageIds`, `getPollRowsByIds`, `getPollRowsById`).
- `pnpm test` carga `.env.local` si existe (`--env-file-if-exists`). El render de `.tsx` no se testea con el runner nativo: se verifica con el smoke de `pnpm dev`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
