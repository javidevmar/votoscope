# Diseño — `web_polls`

> Enmienda 2026-12-04: tras completar `T1`–`T2` (walking skeleton) y `T3` (RED)
> sobre el diseño inicial de tabla multi-partido, el usuario solicita que **tanto
> el listado de encuestas (`/sondeos`) como la ficha individual de cada encuesta
> (`/sondeos/[id]`)** sigan exactamente el mismo diseño visual que las pantallas
> de resultados electorales utilizando **componentes reutilizables comunes**:
> 1. **Listado común (`/elecciones` y `/sondeos`)**: se extraen/comparten
>    `ScopeHeader` (haciendo `badges` opcional) e `IndexTable`
>    (`web/components/index-table.tsx`, tabla institucional con filas enlazadas
>    de extremo a extremo, colapso móvil y flecha decorativa `<ArrowRight>`),
>    reutilizados por `web/app/elecciones/page.tsx` y `web/app/sondeos/page.tsx`,
>    y se retira `web/components/polls-table.tsx` (junto al helper huérfano
>    `partitionPollResults` / `PRIMARY_POLL_PARTIES_LIMIT`). Cada fila de
>    `/sondeos` enlaza a `/sondeos/[id]`.
> 2. **Ficha compartida (`/sondeos/[id]`)**: nueva página Server Component
>    `force-dynamic` con validación de `id` (`notFound()` → `404`), breadcrumb a
>    `/sondeos` y reutilización directa de `ElectionScopeView` (`ScopeHeader`,
>    `SeatChart` con hemiciclo de escaños estimados usando la media aritmética
>    redondeada en rangos `seatsMin–seatsMax`, `ScopeSummaryCard` con 6 métricas
>    de la encuesta, `ResultsTable` sin columna `Votos` con mini barras
>    adaptativas `0–50%`, `%` y texto literal `min–max` preservado, y
>    `PollsAttribution` al pie).
> 3. **BFF de detalle**: se añade `SQL_POLL_BY_ID` (`poll_by_id` en `GOLD_SQL`,
>    20 entradas), `getPollRowsById`, `parsePollId`, `loadPollDetail`,
>    `handleGetPollDetail` y `GET /api/gold/polls/[id]` (8 Route Handlers).
> Sin migraciones, sin tocar `ingestor/` y sin nuevas dependencias npm.

> Enmienda 2026-12-05: por indicación del usuario, la atribución visible se
> simplifica sin tocar el BFF. `PollsAttribution` pasa a recibir solo
> `source?: string` y muestra la licencia **CC BY-SA 4.0** con su enlace y
> `Fuente: <source>.` cuando existe; se retiran la página de origen y el bloque
> «Revisiones cargadas» con sus enlaces `revisión <id>`/`oldid=`. El JSON del BFF
> conserva la atribución (`license`, `licenseUrl`, `wikipediaPage`,
> `wikipediaUrl`, `revisions` y el `source` de cada sondeo) para consumidores de
> la API.

> Enmienda 2026-12-05 (segunda): por indicación del usuario, la tarjeta «Resumen
> del sondeo» de `/sondeos/[id]` pasa de 8 a **6 métricas**: se retiran
> `Elección` (`Congreso`) y `Revisión` (`1383194971` y su detalle «Wikipedia ·
> CC BY-SA 4.0»), y `Fuente` deja de mostrar el detalle `literal Wikipedia`; se
> conservan `Encuestadora`, `Fuente`, `Trabajo de campo`, `Muestra` (+
> `entrevistas`), `Participación` (+ `estimada`) y `Escaños estimados` (+
> `media de rangos` si aplica). Solo cambia la UI: el DTO y el BFF conservan
> `electionType` y `revisionId`, y `ScopeSummaryCard` no cambia su contrato.

> Enmienda 2026-12-05 (tercera — auditoría de diseño P0): el usuario aprueba
> corregir los **3 bloqueantes P0** de
> [`progress/design_audit_web_polls.md`](../../progress/design_audit_web_polls.md)
> antes del commit (P1/P2 quedan fuera):
> 1. **P0-1 (`R28`)**: `ScopeSummaryCard` sustituye `content-between` por
>    `content-start gap-y-5`, añade `min-w-0` a cada celda y `break-words
>    [overflow-wrap:anywhere]` a `<dd>`; `ElectionScopeView` pasa la rejilla
>    `8`/`4` a `xl` (`xl:grid-cols-12`, `xl:col-span-8`, `xl:col-span-4`) para
>    garantizar `≥ 300 px` en 2 columnas (`≥ 1280 px`) y ancho completo a
>    `1024 px` sin regresión en `/elecciones`.
> 2. **P0-2 (`R29`)**: `IndexTable` añade `hideBelow: "xl"` (`hidden
>    xl:table-cell`), oculta la flecha en `< sm` (`hidden sm:table-cell`) y
>    rompe subtítulos largos (`break-words [overflow-wrap:anywhere]`); `/sondeos`
>    mueve `Muestra` y `Participación` a `hideBelow: "xl"` y apila `highlight` en
>    2 líneas bajo `sm`; `PollsPagination` añade `flex-wrap` en `<nav>` y muestra
>    «Página X de Y» (`sm:hidden`) en lugar de `<ul>` (`hidden sm:flex`) en móvil
>    para eliminar cualquier scroll horizontal en `1024 px` y `390 px`
>    (`page=12`).
> 3. **P0-3 (`R30`)**: `ResultsTable` añade `collapseSeatless?: boolean` (defecto
>    `true` en elecciones; `false` en `/sondeos/[id]`) para no ocultar partidos
>    con `%` publicado; `computePollMajorityThreshold` /
>    `buildPollSeatChartSummary` y `PollDetailResponse.seatChart` fijan
>    `majorityThreshold = 176` únicamente en sondeos `congress` completos
>    (`340..360` escaños) y `null` en vacíos/parciales (`< 340`)/inflados
>    (`> 360`)/otros tipos; `computeMajorityGuide` y `SeatChart` aceptan
>    `majorityThreshold?: number | null` (fallback `layout.majorityThreshold` en
>    elecciones, sin hardcodear `176`), ocultando guía y badge cuando es `null`
>    junto a la descripción explícita de `formatPollSeatChartDescription`.
> En `T13` se corrige además el comentario obsoleto de `web/lib/polls.ts:354`
> («The eight metrics…» → «The six metrics…»).

Feature `id 25` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). No introduce cambios en el modelo de datos, `ingestor/`,
`models.py`, `gold.py`, migraciones Alembic ni `docs/db/schema.drawio`, ni añade
dependencias npm: consume únicamente la vista de solo lectura `gold.poll_flat`
con el rol `votoscope_web` y los componentes `shadcn/ui`, `recharts` y tokens de
Stitch ya instalados en `web/`.

## Slice

- **Entry point:** Navegación en navegador al listado `/sondeos` (accesible
  desde la barra lateral y el cajón móvil con el enlace «Sondeos», con estado en
  URL `/sondeos?pollster=<slug>&party=<slug>&page=<n>&pageSize=<n>` y cada fila
  enlazada a su ficha individual) y a la ficha individual `/sondeos/[id]`, más
  los endpoints BFF
  `GET /api/gold/polls[?pollster=<slug>&party=<slug>&page=<n>&pageSize=<n>]` y
  `GET /api/gold/polls/[id]`.
- **Layers:** Páginas Server Component `force-dynamic`
  (`web/app/elecciones/page.tsx`, `web/app/sondeos/page.tsx`,
  `web/app/sondeos/[id]/page.tsx`) y navegación común
  (`web/components/site-nav.tsx`) → componentes compartidos reutilizables de
  listado y ficha (`web/components/scope-header.tsx`,
  `web/components/index-table.tsx`, `web/components/election-scope-view.tsx`,
  `web/components/seat-chart.tsx`, `web/components/scope-summary-card.tsx`,
  `web/components/results-table.tsx`) y auxiliares de sondeos
  (`web/components/polls-filters.tsx`, `web/components/polls-pagination.tsx`,
  `web/components/polls-attribution.tsx`) → lógica pura, formato y DTOs
  (`web/lib/polls.ts`, `web/lib/hemicycle.ts`, `web/lib/format.ts`,
  `web/lib/dto.ts`) → BFF en `web/app/api/` (`_lib/params.ts`, `_lib/gold.ts`,
  `_lib/polls.ts` y Route Handlers `gold/polls/route.ts` y
  `gold/polls/[id]/route.ts`) → vista `gold.poll_flat` de solo lectura en
  PostgreSQL (vía `votoscope_web`).
- **Demo:**
  ```sh
  cd web
  pnpm test
  pnpm lint
  pnpm build
  pnpm dev &
  # Descubrir IDs reales: el recargado de silver reasigna poll_id (Demo sin IDs fijos).
  RANGE_ID=$(docker compose -f ../docker-compose.yml exec -T db psql -U votoscope -d votoscope -tAc \
    "SELECT poll_id FROM gold.poll_flat WHERE seats_min IS NOT NULL AND seats_max IS NOT NULL AND seats_min <> seats_max GROUP BY poll_id HAVING SUM(GREATEST(0, ROUND((COALESCE(seats_min, seats_max) + COALESCE(seats_max, seats_min))::numeric / 2))) BETWEEN 340 AND 360 ORDER BY poll_id LIMIT 1")
  PARTIAL_ID=$(docker compose -f ../docker-compose.yml exec -T db psql -U votoscope -d votoscope -tAc \
    "SELECT poll_id FROM gold.poll_flat GROUP BY poll_id HAVING SUM(CASE WHEN seats_min IS NULL AND seats_max IS NULL THEN 0 ELSE GREATEST(0, ROUND((COALESCE(seats_min, seats_max) + COALESCE(seats_max, seats_min))::numeric / 2)) END) BETWEEN 1 AND 339 AND COUNT(*) FILTER (WHERE pct IS NOT NULL AND seats_min IS NULL AND seats_max IS NULL) > 0 ORDER BY poll_id LIMIT 1")
  NO_SEAT_ID=$(docker compose -f ../docker-compose.yml exec -T db psql -U votoscope -d votoscope -tAc \
    "SELECT poll_id FROM gold.poll_flat GROUP BY poll_id HAVING COUNT(*) FILTER (WHERE seats_min IS NOT NULL OR seats_max IS NOT NULL) = 0 ORDER BY poll_id LIMIT 1")
  # Esperar a http://localhost:3000 contra Postgres local:
  curl -sf "http://localhost:3000/elecciones" | grep -q "/elecciones/"
  curl -sf "http://localhost:3000/sondeos" | grep -q "/sondeos/"
  curl -sf "http://localhost:3000/sondeos" | grep -q "CC BY-SA"
  curl -sf "http://localhost:3000/sondeos?pollster=40db" | grep -q "40dB"
  curl -sf "http://localhost:3000/sondeos?party=alianca-cat" | grep -q "Aliança Catalana"
  curl -sf "http://localhost:3000/sondeos?page=2" | grep -q "26–50 de"
  curl -sf "http://localhost:3000/sondeos?page=12" | grep -q "Página 12 de"
  curl -sf "http://localhost:3000/sondeos?page=abc&pollster=BAD!" | grep -q "restablecid"
  # Ficha completa con rangos (mayoría 176, nunca 181), parcial (sin mayoría ni <details>) y sin escaños:
  curl -sf "http://localhost:3000/sondeos/$RANGE_ID" | grep -q "Hemiciclo estimado"
  curl -sf "http://localhost:3000/sondeos/$RANGE_ID" | grep -q "Mayoría absoluta: 176"
  curl -sf "http://localhost:3000/sondeos/$RANGE_ID" | grep -q "Escaños est."
  curl -sf "http://localhost:3000/sondeos/$RANGE_ID" | grep -q "Fuente:"
  curl -sf "http://localhost:3000/sondeos/$PARTIAL_ID" | grep -q "Proyección parcial"
  ! curl -sf "http://localhost:3000/sondeos/$PARTIAL_ID" | grep -q "Mayoría absoluta"
  ! curl -sf "http://localhost:3000/sondeos/$PARTIAL_ID" | grep -q "Otras candidaturas"
  curl -sf "http://localhost:3000/sondeos/$NO_SEAT_ID" | grep -q "Este sondeo no incluye proyección de escaños."
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/sondeos/abc"          # 404
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/sondeos/999999999"    # 404
  curl -sf -i "http://localhost:3000/api/gold/polls?page=1&pageSize=10" | grep -qi "cache-control: no-store"
  curl -sf -i "http://localhost:3000/api/gold/polls/$RANGE_ID" | grep -qi "cache-control: no-store"
  curl -sf "http://localhost:3000/api/gold/polls/$RANGE_ID" | grep -q '"majorityThreshold":176'
  curl -sf "http://localhost:3000/api/gold/polls/$PARTIAL_ID" | grep -q '"majorityThreshold":null'
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls?pollster=BAD!"   # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls?party=UPPER"     # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls?page=0"          # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls?pageSize=101"    # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls/abc"             # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/polls/999999999"       # 404
  ```
- **Enabler:** `no`. Es un incremento vertical completo y demostrable de extremo
  a extremo sobre `/sondeos`, `/sondeos/[id]`, `GET /api/gold/polls` y
  `GET /api/gold/polls/[id]` compartiendo los componentes de `/elecciones` y
  `/elecciones/[id]`.

## Referencia visual (Stitch — Institutional Democracy System)

El proyecto canónico de Stitch (`732536898121434022`) define el design system
`Institutional Democracy System` (verificado en `design_systems.json` y
materializado en `web/app/globals.css`, `web/components/app-shell.tsx`,
`web/app/elecciones/page.tsx` y `web/components/election-scope-view.tsx`). Tanto
el listado `/sondeos` como la ficha `/sondeos/[id]` reutilizan directamente los
mismos tokens y componentes que las vistas electorales:

- **Tokens y shell:** sin nuevos colores hex ad-hoc; uso exclusivo de variables
  semánticas (`--primary: #00447c`, `--primary-hover: #004e8f`,
  `--background: #f8fafc`, `--surface: #ffffff`, `--surface-container: #f1f5f9`,
  `--foreground: #0f172a`, `--muted-foreground: #475569`, `--border: #e2e8f0`,
  `PARTY_FALLBACK_COLOR: #94a3b8`), tipografía `Inter` con `tabular-nums`, sin
  sombra en reposo en tarjetas (`Card`), dentro del único `<main>`
  (`max-w-[1280px]`) de `AppShell`.
- **Listado unificado (`/elecciones` y `/sondeos`):** ambos renderizan
  `<ScopeHeader>` + `<IndexTable>` (`<Card className="overflow-hidden py-0">`
  + `<Table>` con `scope="col"` en todas las `<TableHead>`, un único `<Link>`
  estirado sobre cada `<TableRow>` con `after:absolute after:inset-0`, feedback
  `hover:bg-surface-container/60` y `focus-within:ring-2`, colapso móvil de
  columnas secundarias moviendo la fecha bajo el título en `< sm` y flecha
  decorativa `<ArrowRight aria-hidden>` en la columna final). En `/sondeos`, los
  controles de filtro (`PollsFilters`, estilo de inputs de Stitch) van entre
  `ScopeHeader` e `IndexTable`, y `PollsPagination` + `PollsAttribution` debajo.
- **Ficha unificada (`/elecciones/[id]` y `/sondeos/[id]`):** ambos renderizan
  `<ElectionScopeView>` con idéntica jerarquía espacial:
  1. `ScopeHeader` (botón volver, breadcrumb real, `h1`, subtítulo y badges).
  2. Fila `xl:grid-cols-12` (`gap-4`, ancho completo bajo `xl` / `1024 px` para
     garantizar `≥ 300 px` en 2 columnas): `SeatChart` en `xl:col-span-8`
     (hemiciclo SVG de círculos con guía discontinua y badge de mayoría solo
     cuando `majorityThreshold` no es `null`, y leyenda) + `ScopeSummaryCard` en
     `xl:col-span-4` (tarjeta única con `<dl>` de 2 columnas con `content-start
     gap-x-4 gap-y-5`, `min-w-0` y `break-words [overflow-wrap:anywhere]`; 8
     métricas en elecciones y 6 en sondeos).
  3. Sección a ancho completo debajo con `<h2>` + `ResultsTable` (punto de color,
     nombre truncado, columna de escaños conservando el rango `min–max`, mini
     barras adaptativas en escala `0–50%` ocultas en móvil y `%` en `es-ES`;
     `collapseSeatless={false}` en `/sondeos/[id]` para mostrar todas las
     candidaturas directamente sin ocultar partidos con `%` publicado).
  4. Slot `children` inferior (`TerritoryList` en elecciones; `PollsAttribution`
     en encuestas).

## Línea base observada en `gold.poll_flat`

Verificado en solo lectura sobre el Postgres local con `votoscope_web` (no
congelado en tests):

- `gold.poll_flat` contiene **6.285 filas** correspondientes a **588 sondeos**
  (`poll_id`), **29 encuestadoras** (`pollster_slug`), **17 partidos**
  (`party_slug`) y **1 revisión** (`revision_id = 1383194971`).
- **Distribución de escaños estimados:** de los 588 sondeos, **466** incluyen
  proyección de escaños y **122** solo incluyen `%` (sin escaños → `SeatChart`
  renderiza su estado vacío informativo y `ResultsTable` muestra todas las
  candidaturas directamente sin colapsar vacía).
- **Rangos y sumas de medias:** **100** sondeos incluyen rangos
  (`seats_min <> seats_max`, p. ej. `114–118`), **89** tienen al menos un
  partido con suma impar cuya media es semientera (p. ej. `6–7` → `6,5` →
  `Math.round(6.5) = 7`; `0–1` → `0,5` → `1`), y la suma de medias redondeadas
  por sondeo oscila entre **`206` y `364`** (`181` sondeos difieren de `350`,
  bien porque solo proyectan los principales partidos o por el redondeo de
  rangos). `buildHemicycleDots` ya calcula filas concéntricas proporcionales
  para cualquier `totalSeats >= 25`, y los casos `1..24` usan `half-donut`.
- Existen slugs que comienzan por dígito (`40db`), contienen dígitos al final
  (`opina-360`, `cluster17`, `data10`) o segmentos de un carácter (`u-p-n`), de
  hasta `60` caracteres (`String(60)` en `models.py`).
- `source` conserva el literal exacto de Wikipedia (`SocioMétrica/El Español`,
  `CIS (Target Point)`, `The Objective`), mientras `pollster_name` contiene la
  firma normalizada (`SocioMétrica`, `CIS`, `The Objective`).

## Línea base ya implementada en el working tree (tras T1–T2 y T3 pre-enmienda)

- **Se conservan sin cambios de alcance:** `web/components/site-nav.tsx` (enlace
  «Sondeos» `/sondeos`), `web/lib/format.ts` (`formatDateRange`,
  `formatSeatsRange`), `web/app/api/gold/polls/route.ts`, las 6 consultas y
  servicios de listado en `web/app/api/_lib/gold.ts` (faltan solo validación
  defensiva y `SQL_POLL_BY_ID`/`getPollRowsById`), `parseOptionalPollSlug`/
  `parsePollPage`/`parsePollPageSize`/`readPollsRouteParams` en
  `web/app/api/_lib/params.ts`, `loadPollsData`/`handleListPolls` en
  `web/app/api/_lib/polls.ts` y `web/components/polls-attribution.tsx` (la
  enmienda 2026-12-05 simplifica su contrato a solo `source?`, ver D6).
- **Se sustituyen / completan con la enmienda:**
  - `web/components/polls-table.tsx` se elimina al extraer el componente común
    `web/components/index-table.tsx` compartido con `web/app/elecciones/page.tsx`.
  - `PRIMARY_POLL_PARTIES_LIMIT` y los tests RED de `partitionPollResults`
    añadidos en T3 se retiran y sustituyen por `buildPollHref` y
    `selectPollHighlightParty` (listado) y `computeEstimatedSeats`/
    `buildPollStandings`/`buildPollSeatChartSummary`/`formatPollBreadcrumbLabel`/
    `buildPollSummaryMetrics` (ficha `/sondeos/[id]`).

## Files

| Acción | Ruta exacta | Qué cambia |
| --- | --- | --- |
| modificar | `web/lib/dto.ts` | Añadir `ScopeSummaryMetric` (compartido por elecciones y sondeos), `ScopePartyStandingDto` (super-tipo estructural de `NationalPartyStandingDto` con `votes?: number \| null` y `seatsDisplay?: string`), `PollSeatChartSummaryDto` y `PollDetailResponse`, conservando los DTOs de sondeos de T2 (`PollFlatRow`, `PollPartyResultDto`, `PollDto`, `PollsterOptionDto`, `PollPartyOptionDto`, `PollAttributionRevisionDto`, `PollAttributionDto`, `PollsPaginationDto`, `PollsListResponse`). |
| modificar | `web/lib/territory.ts` | Importar y re-exportar `ScopeSummaryMetric` desde `./dto.ts` para conservar compatibilidad sin duplicar el tipo. |
| modificar | `web/lib/hemicycle.ts` | Ampliar la firma de `buildHemicycleDots`, `splitSeatlessParties` y `computeVoteBarDomainMax` para aceptar `ScopePartyStandingDto` (100% compatible con `NationalPartyStandingDto`); añadir parámetro opcional `majorityThreshold?: number \| null` en `computeMajorityGuide(totalSeats, majorityThreshold?)` (defecto `computeMajorityThreshold(totalSeats)` para elecciones; `null` o fuera de `1..totalSeats-1` devuelve `null`). |
| modificar | `web/lib/polls.ts` | Retirar `PRIMARY_POLL_PARTIES_LIMIT`; añadir `buildPaginationWindow`, `formatPaginationRange`, `buildPollHref`, `selectPollHighlightParty`, `computeEstimatedSeats`, `buildPollStandings`, `CONGRESS_TOTAL_SEATS`, `CONGRESS_MAJORITY_THRESHOLD`, `CONGRESS_COMPLETE_SEATS_MIN`, `CONGRESS_COMPLETE_SEATS_MAX`, `computePollMajorityThreshold`, `buildPollSeatChartSummary(results, electionType?)`, `formatPollSeatChartDescription`, `formatPollBreadcrumbLabel` y `buildPollSummaryMetrics`, conservando las funciones de T2; corregir el comentario obsoleto de la línea 354 («The eight metrics…» → «The six metrics…»). |
| modificar | `web/app/api/_lib/params.ts` | Añadir `parsePollId(raw)` y `parsePollsSearchParams(raw)` junto a los parsers de T2. |
| modificar | `web/app/api/_lib/gold.ts` | Añadir validación defensiva (`RangeError` antes de `queryRows`) en `getPollsCount`, `getPollsPageIds` y `getPollRowsByIds`; añadir `SQL_POLL_BY_ID` registrada en `GOLD_SQL` como `poll_by_id` (20 entradas totales) y `getPollRowsById(pollId)` con validación defensiva. |
| modificar | `web/app/api/_lib/polls.ts` | Añadir `PollDetailReader`, `loadPollDetail(pollId, reader)` (pasando `poll.electionType` a `buildPollSeatChartSummary` para que `seatChart.majorityThreshold` sea `176` solo en `congress` `340..360` y `null` en otro caso) y `handleGetPollDetail(rawId, reader, log?)` (`200`/`400`/`404`/`500` con `NO_STORE_HEADERS` y log sin credenciales). |
| crear | `web/app/api/gold/polls/[id]/route.ts` | Route Handler `GET` `force-dynamic` que espera `context.params` y delega en `handleGetPollDetail` con `{ getPollRowsById }` y `logger` (8 Route Handlers totales). |
| modificar | `web/components/scope-header.tsx` | Hacer `badges?: readonly ScopeHeaderBadge[]` opcional (renderizando la fila de badges solo si `badges && badges.length > 0`) para reutilizarlo también en `/elecciones` y `/sondeos`. |
| crear | `web/components/index-table.tsx` | Componente Server Component reutilizable común para `/elecciones` y `/sondeos`: `<Card className="overflow-hidden py-0">`, `<Table>`, `scope="col"` en todas las cabeceras, fila entera enlazada (`after:absolute after:inset-0`, `min-w-0` y `break-words [overflow-wrap:anywhere]` en subtítulo), `hover`/`focus-within`, colapso responsive (`hideBelow: "sm" \| "md" \| "lg" \| "xl"` + `mobileMeta` en `sm:hidden`), flecha decorativa `<ArrowRight aria-hidden>` oculta bajo `sm` (`hidden sm:table-cell` en cabecera y celda, con `max-sm:pr-6` en la última columna de datos) y estado vacío con acción opcional (`emptyAction`). |
| eliminar | `web/components/polls-table.tsx` | Retirado en favor del componente compartido `web/components/index-table.tsx` (sin wrappers pasivos). |
| modificar | `web/components/scope-summary-card.tsx` | Importar `ScopeSummaryMetric` desde `@/lib/dto.ts`; sustituir `content-between` por `content-start gap-x-4 gap-y-5` en `<dl>`, añadir `min-w-0` en cada `<div>` de métrica y `break-words [overflow-wrap:anywhere]` en `<dd>` (P0-1). |
| modificar | `web/components/seat-chart.tsx` | Aceptar `standings: readonly ScopePartyStandingDto[]`, `description?: string` opcional y `majorityThreshold?: number \| null` opcional (cuando es `undefined` conserva `layout.majorityThreshold`; cuando es `null` oculta guía SVG, texto del umbral y badge `Mayoría absoluta`; nunca hardcodea `176`); pasar `majorityThreshold` a `computeMajorityGuide(layout.totalSeats, majorityThreshold)`; mostrar `party.seatsDisplay ?? formatInteger(party.seats)` en la leyenda. |
| modificar | `web/components/results-table.tsx` | Aceptar `standings: readonly ScopePartyStandingDto[]`, `showVotes?: boolean` (defecto `true`), `seatsColumnLabel?: string` (defecto `"Escaños"`) y `collapseSeatless?: boolean` (defecto `true`); mostrar `party.seatsDisplay ?? (party.seats > 0 ? formatInteger(party.seats) : "—")` en escaños; renderizar todas las filas directamente en el `<TableBody>` principal cuando `!collapseSeatless \|\| withSeats.length === 0` y mantener `<details>` «Otras candidaturas» únicamente cuando `collapseSeatless && withSeats.length > 0 && seatless.length > 0`. |
| modificar | `web/components/election-scope-view.tsx` | Aceptar `standings: readonly ScopePartyStandingDto[]`; mover el reparto `8`/`4` a `xl` (`xl:grid-cols-12`, `xl:col-span-8`, `xl:col-span-4`, P0-1); reenviar las props opcionales `seatChartDescription`, `seatChartMajorityThreshold`, `resultsShowVotes`, `resultsSeatsColumnLabel` y `resultsCollapseSeatless` a `SeatChart` y `ResultsTable`. |
| crear | `web/components/polls-filters.tsx` | Server Component con `<form method="GET" action="/sondeos">` (selects etiquetados de `pollster`, `party` y `pageSize`, botón «Aplicar», enlace «Limpiar filtros» y aviso `role="status"` cuando `invalidParams.length > 0`). |
| crear | `web/components/polls-pagination.tsx` | Server Component `<nav aria-label="Paginación de sondeos">` con `flex-wrap`, rango mostrado, indicador compacto `sm:hidden` («Página X de Y») bajo `sm`, ventana compacta de páginas (`<ul className="hidden items-center gap-1 sm:flex">`, `aria-current="page"`) desde `sm` y botones «Anterior»/«Siguiente» vía `buildPollsHref` (P0-2). |
| modificar | `web/components/polls-attribution.tsx` | Simplificar el contrato a solo `source?: string` (sin `attribution`): tarjeta con la licencia CC BY-SA 4.0 enlazada y, con `source`, la línea `Fuente: <source>.`; retirar la página de origen, el bloque «Revisiones cargadas» y cualquier enlace `revisión <id>`/`oldid=`. |
| modificar | `web/app/elecciones/page.tsx` | Refactorizar para reutilizar `ScopeHeader` e `IndexTable` manteniendo apariencia, columnas, colapso móvil, estado vacío y sin duplicar el badge de tipo cuando `electionName` es nulo. |
| modificar | `web/app/sondeos/page.tsx` | Esperar `searchParams`, validar con `parsePollsSearchParams` antes de `loadPollsData` y componer `ScopeHeader`, `PollsFilters`, `IndexTable` (`fieldwork` en `hideBelow: "sm"`, `sample` y `turnout` en `hideBelow: "xl"`, celda `highlight` apilada en 2 líneas bajo `sm` con `flex-col` + `sm:flex-row`, cada fila enlazada con `buildPollHref` y partido destacado con `selectPollHighlightParty`), `PollsPagination` y `<PollsAttribution />` (sin `source`). |
| crear | `web/app/sondeos/[id]/page.tsx` | Server Component `force-dynamic` que espera `params`, valida `id` con `parsePollId` (`notFound()` ante error o ausencia en BD), construye `seatSummary = buildPollSeatChartSummary(poll.results, poll.electionType)` y `summaryMetrics` y monta `ElectionScopeView` (`seatChartVariant="circles"`, `seatChartMajorityThreshold={seatSummary.majorityThreshold}`, `seatChartDescription={formatPollSeatChartDescription(seatSummary)}`, `resultsShowVotes={false}`, `resultsSeatsColumnLabel="Escaños est."`, `resultsCollapseSeatless={false}`) + `<PollsAttribution source={poll.source} />`. |
| modificar | `docs/db/gold.md` · `web/AGENTS.md` · `web/README.md` | Actualizar las filas `Sondeos — tabla` y `Sondeos — ficha` del contrato `gold ↔ front` y la documentación del frontend con `/sondeos`, `/sondeos/[id]`, `/api/gold/polls`, `/api/gold/polls/[id]`, los componentes compartidos (`IndexTable`, `ScopeHeader`, `ElectionScopeView`, `SeatChart`, `ResultsTable`, `ScopeSummaryCard`), las 20 entradas de `GOLD_SQL` y la retirada de `polls-table.tsx`; la atribución se documenta como **UI: licencia CC BY-SA + `Fuente: <source>`** y **API: `source`/`revision_id`**, sin `oldid=` en la interfaz. |
| modificar (`test-generator`) | `web/tests/polls.test.ts` · `hemicycle.test.ts` · `gold_contract.test.ts` · `bff.test.ts` · `structure.test.ts` · `gold_live.test.ts` · `docs.test.ts` | Refrescar tests herméticos y live para R1–R30, `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`. |

**Sin cambios:** `ingestor/`, `docs/db/schema.drawio`, `web/package.json`,
`web/pnpm-lock.yaml`, `web/app/globals.css`, `web/app/layout.tsx`,
`web/app/page.tsx`, `web/app/not-found.tsx`, `web/app/elecciones/[id]/**`,
`web/app/api/_lib/db.ts`, `web/app/api/_lib/elections.ts`,
`web/app/api/_lib/territory.ts`, `web/components/app-shell.tsx`,
`web/components/territory-list.tsx`, `web/components/ui/*`, `web/lib/format.ts`
(ya ampliado en T2).

## Nuevas firmas y contratos

### `web/lib/dto.ts`

```ts
export type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

/**
 * Standing común para `SeatChart`, `ResultsTable` y `ElectionScopeView`.
 * `NationalPartyStandingDto` satisface estructuralmente este tipo sin cambios;
 * en sondeos, `votes` es `null` y `seatsDisplay` conserva el rango `min–max`.
 */
export type ScopePartyStandingDto = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes?: number | null;
  pct: number | null;
  seats: number;
  seatsDisplay?: string;
};

export type PollSeatChartSummaryDto = {
  totalSeats: number;
  /**
   * Para sondeos de `congress`: `176` solo si la proyección es completa
   * (`340 <= totalSeats <= 360`); `null` si es vacía (`0`), parcial (`< 340`),
   * inflada (`> 360`) o de otro tipo de elección.
   */
  majorityThreshold: number | null;
  seatChartMode: SeatChartMode;
  hasRanges: boolean;
  standings: ScopePartyStandingDto[];
};

export type PollDetailResponse = {
  poll: PollDto;
  seatChart: {
    totalSeats: number;
    /** `176` en `congress` completo (`340..360`), `null` en cualquier otro caso. */
    majorityThreshold: number | null;
    seatChartMode: SeatChartMode;
    hasRanges: boolean;
    seats: ScopePartyStandingDto[];
  };
  attribution: PollAttributionDto;
};
```

La forma JSON de `PollDetailResponse.seatChart` conserva exactamente las mismas
5 claves (cero cambio de esquema): únicamente corrige la semántica de
`majorityThreshold` para no devolver umbrales inventados (`111`, `126`, `135`,
`181`, `183`) sobre sumas parciales o infladas.

Se conservan sin cambios los DTOs añadidos en T2 (`PollFlatRow`,
`PollPartyResultDto`, `PollDto`, `PollsterOptionDto`, `PollPartyOptionDto`,
`PollAttributionRevisionDto`, `PollAttributionDto`, `PollsPaginationDto`,
`PollsListResponse`). Los módulos de `web/app/api/` importan estos tipos con
`import type` y **no** los re-exportan.

### `web/lib/hemicycle.ts`

Se ensanchan los tipos de entrada (100% compatibles hacia atrás con
`NationalPartyStandingDto`) y se añade un segundo parámetro opcional a
`computeMajorityGuide`:

```ts
export function buildHemicycleDots(
  parties: readonly ScopePartyStandingDto[],
): HemicycleLayout;

/**
 * Ángulo radial (radianes, pi = izquierda, 0 = derecha) de la guía discontinua
 * de mayoría absoluta: punto medio entre el escaño `threshold` y el siguiente.
 * - `majorityThreshold === undefined`: usa `computeMajorityThreshold(totalSeats)`
 *   (comportamiento íntegro de elecciones).
 * - `majorityThreshold === null`, no entero seguro, `<= 0` o `>= totalSeats`:
 *   devuelve `null` (sin guía).
 */
export function computeMajorityGuide(
  totalSeats: number,
  majorityThreshold?: number | null,
): number | null;

export function splitSeatlessParties<T extends Pick<ScopePartyStandingDto, "seats">>(
  standings: readonly T[],
): { withSeats: T[]; seatless: T[] };

export function computeVoteBarDomainMax(
  standings: readonly Pick<ScopePartyStandingDto, "pct">[],
): number;
```

### `web/lib/polls.ts`

Conserva `WIKIPEDIA_POLLS_PAGE`, `WIKIPEDIA_POLLS_URL`, `CC_BY_SA_LICENSE`,
`CC_BY_SA_URL`, `buildWikipediaRevisionUrl`, `buildPollAttribution`,
`groupPollFlatRows`, `computePollsPagination` y `buildPollsHref` (retirando
`PRIMARY_POLL_PARTIES_LIMIT`), y añade:

```ts
export type PaginationItem =
  | { kind: "page"; page: number; current: boolean }
  | { kind: "ellipsis"; key: string };

/**
 * Construye la ruta individual `/sondeos/<pollId>`.
 * Lanza RangeError si `pollId` no es un entero positivo seguro.
 */
export function buildPollHref(pollId: number): string;

/**
 * Devuelve el partido destacado para una fila del listado `/sondeos`:
 * si existe `selectedPartySlug` y coincide con un resultado del sondeo,
 * devuelve ese partido; en caso contrario devuelve el primer resultado
 * (primera fuerza) o `null` si `results` está vacío.
 */
export function selectPollHighlightParty(
  results: readonly PollPartyResultDto[],
  selectedPartySlug?: string | null,
): PollPartyResultDto | null;

/**
 * Calcula los escaños enteros estimados para el hemiciclo a partir de
 * `(seatsMin, seatsMax)`:
 * - `(null, null)` -> `0`
 * - un solo extremo no nulo -> `Math.max(0, Math.round(valor))`
 * - rango `(min, max)` -> `Math.max(0, Math.round((min + max) / 2))`
 *   (media aritmética con redondeo estándar half-up: 114–118 -> 116,
 *   6–7 -> 7, 0–1 -> 1, 0–0 -> 0).
 */
export function computeEstimatedSeats(
  seatsMin: number | null,
  seatsMax: number | null,
): number;

/**
 * Adapta los resultados de un sondeo al contrato común `ScopePartyStandingDto`
 * de `SeatChart`, `ResultsTable` y `ElectionScopeView`:
 * - `votes`: `null`
 * - `seats`: `computeEstimatedSeats(seatsMin, seatsMax)`
 * - `seatsDisplay`: `formatSeatsRange(seatsMin, seatsMax)` (preserva `min–max`)
 * - orden: `seats DESC, pct DESC NULLS LAST, seatsMax DESC NULLS LAST,
 *   seatsMin DESC NULLS LAST, partyName ASC (es), partyId ASC`.
 */
export function buildPollStandings(
  results: readonly PollPartyResultDto[],
): ScopePartyStandingDto[];

export const CONGRESS_TOTAL_SEATS = 350;
export const CONGRESS_MAJORITY_THRESHOLD = 176;
export const CONGRESS_COMPLETE_SEATS_MIN = 340;
export const CONGRESS_COMPLETE_SEATS_MAX = 360;

/**
 * Umbral de mayoría absoluta para la proyección de escaños de un sondeo:
 * - Para `electionType === "congress"` con suma estimada dentro de
 *   `[340, 360]` (banda completa de 350 ± 10 escaños por redondeo de medias de
 *   rangos): devuelve `176` (nunca `181` en sumas de 360).
 * - Para proyecciones vacías (`0`), parciales (`< 340`, p. ej. `15`, `220`,
 *   `251`, `268`, `339`), infladas (`> 360`, p. ej. `361`, `364`) o tipos de
 *   elección distintos de `"congress"`: devuelve `null` (nunca `111`/`126`/`135`).
 */
export function computePollMajorityThreshold(
  totalSeats: number,
  electionType?: string,
): number | null;

/**
 * Resumen de proyección de escaños para el hemiciclo y `GET /api/gold/polls/[id]`:
 * calcula `standings`, `totalSeats`, `majorityThreshold`
 * (`computePollMajorityThreshold(totalSeats, electionType)` con defecto
 * `electionType = "congress"`), `seatChartMode` (`selectSeatChartMode`) y
 * `hasRanges` (`seatsMin !== seatsMax`).
 */
export function buildPollSeatChartSummary(
  results: readonly PollPartyResultDto[],
  electionType?: string,
): PollSeatChartSummaryDto;

/**
 * Descripción editorial del hemiciclo de sondeos:
 * - `totalSeats === 0`: `"Este sondeo no incluye proyección de escaños."`
 * - `majorityThreshold !== null` (proyección completa):
 *   - `hasRanges`: `"Escaños estimados con la media redondeada de los rangos publicados."`
 *   - sin rangos: `"Escaños estimados publicados por la encuestadora."`
 * - `totalSeats > 0 && majorityThreshold === null`:
 *   - si `totalSeats < CONGRESS_COMPLETE_SEATS_MIN`:
 *     `` `Proyección parcial (${formatInteger(totalSeats)} escaños estimados): no cubre la cámara completa; se omite la mayoría absoluta.` ``
 *   - en otro caso (p. ej. `> 360` o tipo no `congress`):
 *     `` `Proyección de ${formatInteger(totalSeats)} escaños estimados: no corresponde al reparto estándar de 350 escaños; se omite la mayoría absoluta.` ``
 */
export function formatPollSeatChartDescription(
  summary: Pick<
    PollSeatChartSummaryDto,
    "totalSeats" | "majorityThreshold" | "hasRanges"
  >,
): string;

/**
 * Etiqueta concisa para el breadcrumb de `/sondeos/[id]`:
 * `${poll.pollsterName} · ${formatDateRange(start, end)}` si hay alguna fecha,
 * o `poll.pollsterName` cuando ambas son nulas.
 */
export function formatPollBreadcrumbLabel(
  poll: Pick<PollDto, "pollsterName" | "fieldworkStart" | "fieldworkEnd">,
): string;

/**
 * Construye las 6 métricas de la tarjeta «Resumen del sondeo» en
 * `ScopeSummaryCard` (grid de 2 columnas con 6 celdas):
 * 1. `Encuestadora`: `poll.pollsterName`
 * 2. `Fuente`: `poll.source` (sin `detail`)
 * 3. `Trabajo de campo`: `formatDateRange(poll.fieldworkStart, poll.fieldworkEnd)`
 * 4. `Muestra`: `formatInteger(sampleSize)` + `detail: "entrevistas"` (o `"—"` sin detail)
 * 5. `Participación`: `formatPercent(turnout)` + `detail: "estimada"` (o `"—"` sin detail)
 * 6. `Escaños estimados`: `formatInteger(estimatedTotalSeats)` (+ `detail: "media de rangos"` si `hasSeatRanges`) o `"—"` si `0`
 *
 * No incluye las métricas `Elección` ni `Revisión`: `poll.electionType`,
 * `poll.revisionId` y `poll.revisionUrl` siguen en el DTO y el BFF.
 */
export function buildPollSummaryMetrics(
  poll: PollDto,
  estimatedTotalSeats: number,
  hasSeatRanges: boolean,
): ScopeSummaryMetric[];

/** Ventana compacta de páginas (todas si totalPages <= 7; si no, extremos, entorno y elipsis). */
export function buildPaginationWindow(
  page: number,
  totalPages: number,
): PaginationItem[];

/** Rango 1-based `{ from, to }` mostrado, o `null` si `total === 0` o `page > totalPages`. */
export function formatPaginationRange(
  total: number,
  page: number,
  pageSize: number,
): { from: number; to: number } | null;
```

### `web/components/index-table.tsx`

```ts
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
  mobileMeta?: React.ReactNode;
  badge?: string | null;
  cells: Readonly<Record<string, React.ReactNode>>;
};

export type IndexTableProps = {
  primaryColumnLabel: string;
  columns: readonly IndexTableColumn[];
  rows: readonly IndexTableRow[];
  emptyTitle?: string;
  emptyDescription: string;
  emptyAction?: React.ReactNode;
};

export function IndexTable(props: IndexTableProps): React.JSX.Element;
```

Clases clave de `IndexTable` tras la enmienda P0-2 (`R29`):
- `HIDE_BELOW_CLASS` añade `xl: "hidden xl:table-cell"` junto a `sm`, `md`, `lg`.
- Columna de flecha final: `<TableHead scope="col" className="hidden w-10 sm:table-cell" />` y `<TableCell className="hidden sm:table-cell"><ArrowRight aria-hidden ... /></TableCell>` (conservando `scope="col"` en todas las cabeceras).
- Última columna de datos (`index === columns.length - 1`): añade `max-sm:pr-6` en `<TableHead>` y `<TableCell>` para mantener simetría con `first:pl-6` cuando la flecha se oculta bajo `sm`.
- Celda primaria: `<Link ... className="flex min-w-0 flex-col gap-1 after:absolute after:inset-0 after:content-['']">` y `row.subtitle` con `break-words [overflow-wrap:anywhere]` para que fuentes sin espacios como `EM-Analytics/Electomanía` no fuercen scroll horizontal a `390 px`.

Mapeo exacto en ambas páginas de listado:

- **`web/app/elecciones/page.tsx`**:
  - `<ScopeHeader title="Elecciones" subtitle="Resultados de todas las elecciones cargadas." />`
  - `<IndexTable primaryColumnLabel="Elección" columns={[{ id: "date", label: "Fecha", hideBelow: "sm", muted: true, nowrap: true }, { id: "turnout", label: "Participación", align: "right" }]} ... />`
  - `badge`: `election.electionName ? formatElectionType(election.electionType) : null` (conserva Audit 4 sin repetir el tipo cuando `electionName` es nulo).
  - `mobileMeta`: `formatDate(election.electionDate)`.
  - `href`: `` `/elecciones/${election.electionId}` ``.
- **`web/app/sondeos/page.tsx`**:
  - `<ScopeHeader title="Sondeos" subtitle="Encuestas electorales agrupadas por sondeo y ordenadas por trabajo de campo." badges={[{ label: `${formatInteger(data.pagination.total)} sondeos`, variant: "secondary" }]} />`
  - `<PollsFilters ... />`
  - `<IndexTable primaryColumnLabel="Sondeo" columns={[{ id: "fieldwork", label: "Trabajo de campo", hideBelow: "sm", muted: true, nowrap: true }, { id: "sample", label: "Muestra", hideBelow: "xl", align: "right" }, { id: "turnout", label: "Participación", hideBelow: "xl", align: "right" }, { id: "highlight", label: data.filters.party ? "Partido filtrado" : "Primera fuerza", align: "right" }]} ... />`
  - `title`: `poll.pollsterName`; `subtitle`: `poll.source !== poll.pollsterName ? poll.source : null`; `badge`: `formatElectionType(poll.electionType)`; `mobileMeta`: fecha de trabajo de campo (+ muestra si existe); `href`: `buildPollHref(poll.pollId)`.
  - Celda `highlight`: apilada en 2 líneas bajo `sm` y en línea desde `sm`:
    ```tsx
    <span className="flex flex-col items-end gap-0.5 tabular-nums sm:flex-row sm:items-center sm:justify-end sm:gap-2">
      <span className="inline-flex max-w-full items-center gap-1.5 sm:gap-2">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: highlight.partyColor ?? PARTY_FALLBACK_COLOR }} />
        <span className="truncate">{highlight.partyName}</span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-2 sm:text-sm">
        <span>{formatPercent(highlight.pct)}</span>
        <span aria-hidden className="sm:hidden">·</span>
        <span>{formatSeatsRange(highlight.seatsMin, highlight.seatsMax)}</span>
      </span>
    </span>
    ```
  - `<PollsPagination ... />` + `<PollsAttribution />` (la atribución visible no
    recibe `attribution`; el BFF sigue exponiéndola en el JSON).

### `web/components/polls-pagination.tsx` (P0-2)

- `<nav aria-label="Paginación de sondeos" className="flex flex-wrap items-center gap-2">`.
- Bajo `sm` (`< 640 px`): indicador compacto `<span className="px-2 text-sm tabular-nums text-muted-foreground sm:hidden">Página {formatInteger(pagination.page)} de {formatInteger(pagination.totalPages)}</span>` entre «Anterior» y «Siguiente» (~`314 px` en `390 px` para `page=12`, sin desbordar jamás gracias además a `flex-wrap`).
- Desde `sm`: `<ul className="hidden items-center gap-1 sm:flex">` conserva íntegra la ventana compacta de números y `aria-current="page"`.

### `web/components/scope-summary-card.tsx` (P0-1)

- `<dl className="grid grid-cols-2 content-start gap-x-4 gap-y-5">` (se elimina `content-between` y `h-full` del `<dl>`; `<Card className="h-full">` + `<CardContent className="flex-1">` se conservan para igualar la altura de la tarjeta junto a `SeatChart` en `xl` sin abrir huecos de `102–125 px` ni pegarlos a `0 px`).
- Cada métrica envuelve `<dt>` y `<dd>` en `<div key={metric.label} className="min-w-0">`.
- `<dd className="font-medium tabular-nums break-words [overflow-wrap:anywhere]">` rompe literales largos sin espacios (`EM-Analytics/Electomanía`, `Hamalgama Métrica/Vozpópuli`) dentro de su pista sin desbordar la tarjeta en `1440 px`, `1024 px` ni `390 px`.

### `web/components/polls-attribution.tsx`

```ts
export type PollsAttributionProps = {
  source?: string;
};

/** Atribución visible: licencia CC BY-SA 4.0 y `Fuente: <source>` si existe. */
export function PollsAttribution(props: PollsAttributionProps): React.JSX.Element;
```

No importa `PollAttributionDto`, `WIKIPEDIA_POLLS_URL` ni
`buildWikipediaRevisionUrl`; las constantes y helpers de Wikipedia siguen en
`web/lib/polls.ts` para la atribución del BFF. La tarjeta no renderiza la página
de origen, «Revisiones cargadas», `revisión <id>` ni `oldid=`.

### `web/components/seat-chart.tsx`, `results-table.tsx` y `election-scope-view.tsx`

- **`SeatChartProps`**:
  ```ts
  export type SeatChartProps = {
    standings: readonly ScopePartyStandingDto[];
    variant?: SeatChartVariant;
    title?: string;
    description?: string;
    emptyMessage?: string;
    majorityThreshold?: number | null;
  };
  ```
  - `description` toma por defecto `` `${formatInteger(layout.totalSeats)} escaños repartidos` ``; la leyenda muestra `party.seatsDisplay ?? formatInteger(party.seats)`.
  - `const majorityThreshold = majorityThresholdProp === undefined ? layout.majorityThreshold : majorityThresholdProp;` (conserva el umbral calculado automáticamente en todas las fichas electorales que omiten la prop; nunca hardcodea `176` en `seat-chart.tsx`).
  - `const majorityGuide = computeMajorityGuide(layout.totalSeats, majorityThreshold);`: cuando `majorityThreshold` es `null` (p. ej. sondeos parciales o inflados), se ocultan el `<Badge>` «Mayoría absoluta», la `<line>` discontinua y el `<text>` del umbral; cuando es `176` en un sondeo completo de `340–360` escaños, la guía cae entre el escaño `176` y el `177` y tanto el badge como el `<text>` rotulan `176` (usando el identificador `majorityThreshold`).
- **`ResultsTableProps`**:
  ```ts
  export type ResultsTableProps = {
    standings: readonly ScopePartyStandingDto[];
    emptyMessage?: string;
    showVotes?: boolean;
    seatsColumnLabel?: string;
    collapseSeatless?: boolean;
  };
  ```
  - `showVotes` vale `true` por defecto (las elecciones conservan las 4 columnas `Candidatura`, `Escaños`, `Votos` y `%`). Con `showVotes={false}` (en `/sondeos/[id]`) se omiten la columna `<col>`, el `<TableHead>` y el `<TableCell>` de `Votos`, conservando `<TableHead scope="col">` en el 100% de las cabeceras renderizadas, el `seatsDisplay` con rangos y las mini barras adaptativas `0–50%` (`computeVoteBarDomainMax(standings)` + `computeVoteBarWidthPct(party.pct, domainMax)`).
  - `collapseSeatless` vale `true` por defecto: las fichas electorales conservan el plegado en `<details>` («Otras candidaturas») cuando `withSeats.length > 0 && seatless.length > 0`. Cuando `collapseSeatless={false}` (en `/sondeos/[id]`) o `withSeats.length === 0`, `<TableBody>` renderiza directamente `standings.map(...)` y omite `<details>`, evitando ocultar partidos con `%` publicado pero `seats = null` (como el PP con `33,10 %` en `/sondeos/4577`).
- **`ElectionScopeViewProps`**:
  ```ts
  export type ElectionScopeViewProps = {
    header: ScopeHeaderProps;
    standings: readonly ScopePartyStandingDto[];
    seatChartVariant: SeatChartVariant;
    seatChartTitle?: string;
    seatChartDescription?: string;
    seatChartEmptyMessage?: string;
    seatChartMajorityThreshold?: number | null;
    summaryTitle?: string;
    summaryMetrics: readonly ScopeSummaryMetric[];
    resultsTitle: string;
    resultsEmptyMessage?: string;
    resultsShowVotes?: boolean;
    resultsSeatsColumnLabel?: string;
    resultsCollapseSeatless?: boolean;
    children?: React.ReactNode;
  };
  ```
  - Fila superior (`P0-1`): `<section className="grid gap-4 xl:grid-cols-12">` con `<div className="min-w-0 xl:col-span-8"><SeatChart ... majorityThreshold={seatChartMajorityThreshold} /></div>` y `<div className="min-w-0 h-full xl:col-span-4"><ScopeSummaryCard ... /></div>`.
  - Tabla inferior (`P0-3`): `<ResultsTable ... collapseSeatless={resultsCollapseSeatless} />`.

### `web/app/api/_lib/params.ts`

Conserva `DEFAULT_POLLS_PAGE`, `DEFAULT_POLLS_PAGE_SIZE`, `MAX_POLLS_PAGE`,
`MAX_POLLS_PAGE_SIZE`, `parseOptionalPollSlug`, `parsePollPage`,
`parsePollPageSize` y `readPollsRouteParams`, y añade:

```ts
/**
 * Valida un `pollId` de ruta: entero decimal positivo sin ceros a la izquierda
 * (`^[1-9]\d*$`) y `Number.isSafeInteger(value)`; cualquier otro valor lanza
 * RangeError.
 */
export function parsePollId(raw: string | null): number;

export type ParsedPollsSearchParams = {
  pollster: string | null;
  party: string | null;
  page: number;
  pageSize: number;
  invalidParams: PollsParamName[];
};

/**
 * Valida los `searchParams` de `/sondeos`: trata `undefined` y `""` (envío de
 * `<form method="GET">` con opción "Todas") como parámetro omitido; cualquier
 * valor no vacío rechazado por los validadores se descarta, vuelve a su valor
 * por defecto seguro y queda registrado en `invalidParams` en orden
 * `pollster`, `party`, `page`, `pageSize`.
 */
export function parsePollsSearchParams(
  raw: Record<string, string | string[] | undefined>,
): ParsedPollsSearchParams;
```

### `web/app/api/_lib/gold.ts`

Se añade una séptima consulta SQL de solo lectura sobre `gold.poll_flat`
(llevando `GOLD_SQL` a **20 entradas**):

```ts
export const SQL_POLL_BY_ID = `
  SELECT poll_id, pollster_id, pollster_slug, pollster_name,
         source, election_type, election_id,
         fieldwork_start, fieldwork_end, sample_size, turnout, revision_id,
         party_id, party_slug, party_name, party_color,
         pct, seats_min, seats_max
  FROM gold.poll_flat
  WHERE poll_id = $1
  ORDER BY pct DESC NULLS LAST,
           seats_max DESC NULLS LAST,
           seats_min DESC NULLS LAST,
           party_name ASC,
           party_slug ASC`;
```

Clave añadida a `GOLD_SQL`: `poll_by_id: SQL_POLL_BY_ID`.

Servicio nuevo + validación defensiva en `web/app/api/_lib/gold.ts`:

```ts
/**
 * Devuelve todas las filas de `gold.poll_flat` para un único `pollId`.
 * Valida que `pollId` sea un entero positivo seguro (RangeError) antes de BD.
 */
export async function getPollRowsById(pollId: number): Promise<PollFlatRow[]>;
```

Además, `getPollsCount` valida `pollster`/`party` con `parseOptionalPollSlug`,
`getPollsPageIds` valida `pollster`/`party`/`page`/`pageSize` (enteros seguros
en rango) y `getPollRowsByIds` valida que cada elemento de `pollIds` sea entero
positivo seguro antes de llamar a `queryRows` (manteniendo el cortocircuito
`[]` sin BD).

### `web/app/api/_lib/polls.ts` y `web/app/api/gold/polls/[id]/route.ts`

```ts
export type PollDetailReader = {
  getPollRowsById: (pollId: number) => Promise<PollFlatRow[]>;
};

/**
 * Orquestador compartido por `GET /api/gold/polls/[id]` y
 * `web/app/sondeos/[id]/page.tsx`: lee las filas del sondeo, devuelve `null` si
 * no existe o el `PollDetailResponse` con `poll`, `seatChart` (solo partidos
 * con escaños estimados > 0 en `seats`, `totalSeats`, `majorityThreshold`
 * calculado por `computePollMajorityThreshold(totalSeats, poll.electionType)` —
 * `176` solo en `congress` completo `340..360` y `null` en el resto —,
 * `seatChartMode` y `hasRanges`) y `attribution`.
 */
export async function loadPollDetail(
  pollId: number,
  reader: PollDetailReader,
): Promise<PollDetailResponse | null>;

/**
 * Handler inyectable para `GET /api/gold/polls/[id]`:
 * - valida `rawId` con `parsePollId` antes de tocar `reader` (400 + no-store)
 * - responde 404 `{ error: "poll_not_found" }` + no-store si no existe
 * - responde 200 con `PollDetailResponse` + no-store si existe
 * - enmascara fallos inesperados como 500 `{ error: "internal" }` + no-store
 *   registrando un mensaje fijo en `log?.error(...)` sin filtrar credenciales.
 */
export async function handleGetPollDetail(
  rawId: string | null | undefined,
  reader: PollDetailReader,
  log?: Pick<Logger, "error">,
): Promise<Response>;
```

Matriz de respuestas HTTP de `GET /api/gold/polls`:

| Caso | HTTP | Cabecera | Cuerpo JSON |
| --- | --- | --- | --- |
| Parámetros válidos u omitidos (con o sin coincidencias, incluida página fuera de rango) | `200` | `Cache-Control: no-store` | `PollsListResponse` |
| `pollster` presente e inválido (incluido `""`) | `400` | `Cache-Control: no-store` | `{ "error": "invalid_pollster" }` |
| `party` presente e inválido (incluido `""`) | `400` | `Cache-Control: no-store` | `{ "error": "invalid_party" }` |
| `page` presente e inválido | `400` | `Cache-Control: no-store` | `{ "error": "invalid_page" }` |
| `pageSize` presente e inválido | `400` | `Cache-Control: no-store` | `{ "error": "invalid_page_size" }` |
| Error inesperado de lectura / BD | `500` | `Cache-Control: no-store` | `{ "error": "internal" }` |

Matriz de respuestas HTTP de `GET /api/gold/polls/[id]`:

| Caso | HTTP | Cabecera | Cuerpo JSON |
| --- | --- | --- | --- |
| `id` válido y existente en `gold.poll_flat` | `200` | `Cache-Control: no-store` | `PollDetailResponse` |
| `id` sintácticamente inválido (`abc`, `0`, `01`, `-1`, `1.5`, `""`) | `400` | `Cache-Control: no-store` | `{ "error": "invalid_poll_id" }` |
| `id` entero positivo válido ausente en `gold.poll_flat` | `404` | `Cache-Control: no-store` | `{ "error": "poll_not_found" }` |
| Error inesperado de lectura / BD | `500` | `Cache-Control: no-store` | `{ "error": "internal" }` |

## Modelo de datos y adiciones exactas a `docs/db/gold.md`

No cambia ninguna tabla, vista, vista materializada, índice, migración ni el ERD
(`docs/db/schema.drawio`). En `## Contrato gold ↔ front` de
[`docs/db/gold.md`](../../docs/db/gold.md) se actualiza la fila `Sondeos — tabla`
y se añade la fila `Sondeos — ficha` conservando todas las filas previas:

| Pantalla | Vista(s) | Filtro / orden |
| --- | --- | --- |
| Sondeos — tabla (`/sondeos`) | `poll_flat` | filtros opcionales por `pollster_slug` y `party_slug`; agrupación por `poll_id` con paginación en servidor (`GROUP BY poll_id, fieldwork_end, fieldwork_start ORDER BY COALESCE(fieldwork_end, fieldwork_start) DESC NULLS LAST, poll_id DESC LIMIT $3 OFFSET $4` + `WHERE poll_id = ANY($1::int[])`); fechas, muestra, participación, partido destacado, enlace a `/sondeos/[id]` y atribución de la UI con licencia CC BY-SA y `Fuente: <source>`; el JSON del BFF conserva `source`/`revision_id` (BFF `GET /api/gold/polls`) |
| Sondeos — ficha (`/sondeos/[id]`) | `poll_flat` | `WHERE poll_id = $1` ordenado por `pct DESC NULLS LAST, seats_max DESC NULLS LAST, seats_min DESC NULLS LAST, party_name ASC, party_slug ASC`; hemiciclo de escaños estimados por media redondeada de rangos, resumen de 6 métricas, tabla con mini barras adaptativas `0–50%`, `%` y rangos `min–max` preservados y atribución de la UI con licencia CC BY-SA y `Fuente: <source>`; el JSON del BFF conserva `source`/`revision_id` (BFF `GET /api/gold/polls/[id]`) |

## Decisiones técnicas

### D1 — Componentes reutilizables comunes entre Elecciones y Sondeos (cero duplicación)

- **Listado (`/elecciones` y `/sondeos`):** ambos comparten `ScopeHeader`
  (haciendo `badges` opcional) e `IndexTable` (`web/components/index-table.tsx`),
  que encapsula el patrón exacto de tarjeta sin sombra, tabla con `scope="col"`,
  fila entera clicable (`after:absolute after:inset-0` sin controles anidados
  incompatibles con accesibilidad), colapso responsive de columnas secundarias,
  flecha `<ArrowRight aria-hidden>` y estado vacío con acción opcional.
  `web/components/polls-table.tsx` se elimina en lugar de mantenerse como
  wrapper pasivo (misma disciplina que la feature 24).
- **Ficha (`/elecciones/[id]`, `/ccaa/[code]`, `/provincia/[code]` y
  `/sondeos/[id]`):** las cuatro páginas montan `<ElectionScopeView>` (mismo
  nombre de archivo para no romper tests históricos de la feature 24 ya
  cerrada), reutilizando `ScopeHeader`, `SeatChart`, `ScopeSummaryCard` y
  `ResultsTable` mediante el super-tipo estructural `ScopePartyStandingDto` y
  props opcionales (`description`, `showVotes`, `seatsColumnLabel`).

### D2 — Cálculo de escaños estimados en el hemiciclo (media en rangos sin reescalar)

- Para cada partido de un sondeo, `computeEstimatedSeats(seatsMin, seatsMax)`
  calcula:
  - `(null, null)` → `0`
  - un extremo nulo → `Math.max(0, Math.round(valor))`
  - rango `(min, max)` → `Math.max(0, Math.round((min + max) / 2))` (media
    aritmética con redondeo estándar half-up; p. ej. `114–118` → `116`, `6–7` →
    `7`, `0–1` → `1`, `0–0` → `0`).
- **No se reescala artificialmente a 350:** los 466 sondeos con escaños en
  `gold.poll_flat` suman entre `206` y `364` medias (según cuántos partidos
  proyecte la casa o el redondeo de rangos). Conservar la media exacta por
  partido garantiza que cada círculo contado en el hemiciclo cae siempre dentro
  de `[seatsMin, seatsMax]` del encuestador y no inventa escaños inexistentes.
  `buildHemicycleDots` ya traza arcos concéntricos proporcionales dentro de
  `HEMICYCLE_VIEWBOX` para cualquier `totalSeats >= 25` (y `half-donut` en
  `1..24`, `"empty"` en `0`); el umbral de mayoría **no** se deriva de
  `computeMajorityThreshold(totalSeats)` en sondeos sino de
  `computePollMajorityThreshold(totalSeats, electionType)` (ver D11).
- Tanto la leyenda de `SeatChart` como la columna `Escaños est.` de
  `ResultsTable` muestran `seatsDisplay` (`formatSeatsRange(seatsMin, seatsMax)`),
  conservando el rango literal `114–118` junto a la visualización por media.

### D3 — Comportamiento de `ResultsTable` en sondeos vs elecciones (`collapseSeatless`)

- En elecciones (`collapseSeatless = true` por defecto), cuando
  `withSeats.length > 0`, `ResultsTable` mantiene visibles las candidaturas con
  escaño y pliega en `<details>` («Otras candidaturas») las que tienen `0`
  escaños (p. ej. decenas de candidaturas minoritarias).
- En `/sondeos/[id]` (`collapseSeatless={false}` vía `ElectionScopeView`), los
  sondeos listan `6–14` candidaturas y un partido con `%` relevante puede tener
  `seats = null` (p. ej. PP con `33,10 %` en `/sondeos/4577`): `ResultsTable`
  renderiza todas las candidaturas directamente en el `<TableBody>` principal
  sin `<details>` (cubriendo tanto proyecciones parciales como los `122` sondeos
  sin proyección de escaños), evitando ocultar nunca un partido con porcentaje
  publicado.
- En `/sondeos/[id]`, `ResultsTable` recibe `showVotes={false}` porque
  `gold.poll_flat` no almacena recuentos de votos absolutos, manteniendo las 3
  columnas significativas (`Candidatura`, `Escaños est.` y `%` con mini barra).

### D4 — Paginación en servidor en dos pasos y filtro `party` en `/sondeos`

- Se mantienen las 6 consultas SQL de listado en dos pasos de un único `SELECT`
  cada una (`SQL_POLLS_COUNT` + `SQL_POLLS_PAGE_IDS` en paralelo y
  `SQL_POLL_ROWS_BY_IDS` solo si `pollIds.length > 0`), cumpliendo el contrato
  de un único `SELECT` en `gold_contract.test.ts` en `< 10 ms`.
- Cuando el usuario filtra `/sondeos?party=<slug>`, la columna destacada de
  `IndexTable` cambia de `Primera fuerza` a `Partido filtrado` y
  `selectPollHighlightParty` muestra el dato de ese partido (`%` y escaños) en
  cada fila del listado, mientras el clic en la fila abre `/sondeos/[id]` con el
  contexto completo del sondeo.

### D5 — Validación diferenciada: listado `/sondeos` vs detalle `/sondeos/[id]` vs API

- `/sondeos` (colección): `parsePollsSearchParams` trata `""` procedente del
  `<form method="GET">` como omitido y restablece parámetros inválidos a sus
  defectos seguros con aviso `role="status"` antes de tocar BD.
- `/sondeos/[id]` (recurso individual): `parsePollId` valida `id` antes de
  consultar BD; cualquier `id` inválido o ausente dispara `notFound()` (`404`),
  idéntico a `/elecciones/[id]`.
- `GET /api/gold/polls` y `GET /api/gold/polls/[id]`: validación estricta con
  `RangeError` → `400` (`Cache-Control: no-store`) sin tocar BD, `404` por
  ausencia en `[id]` y `500` enmascarado con log sin credenciales.

### D6 — Atribución CC BY-SA 4.0: licencia y `Fuente` en la UI; JSON intacto

- `/sondeos` sigue mostrando `source` en cada fila cuando difiere de
  `pollsterName` (sin duplicar literales idénticos) y monta
  `<PollsAttribution />` al pie, sin `source`.
- `/sondeos/[id]` monta `<PollsAttribution source={poll.source} />` al pie de
  `ElectionScopeView`.
- La tarjeta muestra únicamente «Datos de encuestas publicados en Wikipedia bajo
  la licencia **CC BY-SA 4.0**» (enlace a
  `https://creativecommons.org/licenses/by-sa/4.0/`) y, con `source`, la línea
  `Fuente: <source>.`. No renderiza la página de origen, «Revisiones cargadas»,
  `revisión <id>` ni enlaces `oldid=`.
- El contrato del componente queda en `{ source?: string }`: no recibe
  `attribution`.
- El BFF no cambia: `GET /api/gold/polls` mantiene `attribution` (`license`,
  `licenseUrl`, `wikipediaPage`, `wikipediaUrl` y `revisions` con `revisionId` y
  `url`) y `GET /api/gold/polls/[id]` añade `poll.source`; `revision_id` sigue
  disponible para consumidores de la API.

### D7 — Demo de paginación alineado con la UI aprobada

- El `Demo` comprobaba el literal `Página 2`, que la UI no renderiza:
  `PollsPagination` muestra el rango (`26–50 de … sondeos`) y la página actual
  como número con `aria-current="page"` (descrito en D4 y en el contrato de
  componentes). El 2026-12-05 el humano aprobó sustituir esa comprobación por el
  rango visible, sin cambiar la UI ni los tests.

### D8 — Demo independiente de los datos locales

- La recarga de `silver.poll` reasigna los `poll_id` sustitutos y el total de
  sondeos cambia con la revisión, así que los literales `3492`/`4075`/`588` no
  son estables. El 2026-12-05 el humano aprobó que el `Demo` descubra con
  `psql` un sondeo con rangos y otro sin proyección de escaños, y que compruebe
  el hemiciclo, la etiqueta `Escaños est.`, la atribución y el mensaje vacío de
  R13 en lugar de IDs/totales fijos.

### D9 — P0-1: `ScopeSummaryCard` sin desbordes/colisiones y reparto 8/4 en `xl` (`R28`)

- `AppShell` activa el sidebar de `272 px` + `lg:px-10` (`80 px`) exactamente en
  `lg` (`1024 px`), dejando solo `672 px` de ancho útil al contenido. Con
  `lg:grid-cols-12`, la tarjeta `col-span-4` se comprimía a `~208 px` (`~71 px`
  por columna) provocando superposición directa entre etiquetas (`Encuestadora`/
  `Fuente`, `Participación`/`Escaños estimados`) tanto en `/sondeos/[id]` como
  en `/elecciones/[id]`.
- Subir la rejilla `8`/`4` a `xl` (`xl:grid-cols-12`, `xl:col-span-8`,
  `xl:col-span-4`) hace que a `1024 px` `ScopeSummaryCard` ocupe los `672 px`
  completos y que al activarse el reparto a `1280 px` (`xl`) disponga de
  `≥ 304 px` (`~357 px` a `1440 px`), suficiente para 2 columnas limpias en
  todas las fichas (elecciones y sondeos).
- En `ScopeSummaryCard`, sustituir `content-between` por `content-start gap-x-4
  gap-y-5` resuelve ambos extremos: elimina los huecos de `102–125 px` en
  tarjetas estiradas de 6 métricas y el hueco de `0 px` en tarjetas sin estirar
  (`390 px`, `768 px`, sondeos sin hemiciclo). Añadir `min-w-0` a cada `<div>` y
  `break-words [overflow-wrap:anywhere]` a `<dd>` evita que literales sin
  espacios (`EM-Analytics/Electomanía`, >40 % de los sondeos) sobresalgan del
  borde derecho de la tarjeta.

### D10 — P0-2: `/sondeos` e `IndexTable` + `PollsPagination` sin scroll horizontal en `1024 px` y `390 px` (`R29`)

- **Presupuesto a `1024 px` (`655 px` útiles con scrollbar):** con 6 columnas la
  tabla medía `814 px` (`+159 px` de desborde). Mover solo `Participación`
  (`~112 px`) a `xl` seguía desbordando (`~702 px > 655 px`); mover tanto
  `Muestra` (`~87 px`) como `Participación` (`~112 px`) a `hideBelow: "xl"` deja
  4 columnas (`Sondeo`, `Trabajo de campo`, `Primera fuerza`/`Partido filtrado`,
  `→`) en `~615 px <= 655 px` sin perder la muestra en móvil (ya incluida en
  `mobileMeta`) ni en `/sondeos/[id]` ni en `≥ 1280 px`.
- **Presupuesto a `390 px` (`~341–356 px` útiles):** ocultar la flecha decorativa
  de `IndexTable` bajo `sm` (`hidden sm:table-cell` en cabecera y celda, más
  `max-sm:pr-6` en la última columna de datos y `break-words
  [overflow-wrap:anywhere]` en `row.subtitle`), junto con apilar la celda
  `highlight` en dos líneas bajo `sm` (`flex-col items-end gap-0.5` con partido
  arriba y `% · escaños` en `text-xs` abajo, volviendo a `sm:flex-row` desde
  `sm`), mantiene la tabla dentro de `≤ 341 px` sin mutilar porcentajes ni
  escaños (y beneficia también a `/elecciones` en móvil).
- **`PollsPagination` a `390 px` (`page=12`):** la lista de números completa con
  «Anterior» y «Siguiente» medía `409 px > 343 px`. Mostrar «Página X de Y» en
  `sm:hidden` (`~314 px` totales en una sola fila) ocultando `<ul>` bajo `sm`
  (`hidden sm:flex`) y añadir `flex-wrap` en `<nav>` como red de seguridad
  elimina el desborde del documento manteniendo idéntica la ventana paginada en
  `≥ 640 px`.

### D11 — P0-3: veracidad de mayoría absoluta en sondeos (`176` solo en Congreso completo `340–360`) (`R30`)

- Distribución medida sobre los `588` sondeos reales en `gold.poll_flat` (todos
  `election_type = "congress"`): `122` con `0` escaños, `3` entre `206–228`,
  `99` entre `311–339`, `363` entre `340–360` (285 exactos en `350`, 1 en `360`
  como `/sondeos/4574`) y `1` en `364` (por `colspan` duplicado).
- Aplicar `floor(totalSeats / 2) + 1` sobre la suma de medias redondeadas
  producía falsedades institucionales (`Mayoría absoluta: 181` en `360` escaños,
  `Mayoría absoluta: 111` en `220` escaños, `126` en `251`, `135` en `268`).
- `computePollMajorityThreshold(totalSeats, electionType = "congress")` fija la
  regla explícita: solo cuando `electionType === "congress"` y
  `340 <= totalSeats <= 360` (`350 ± 10` por redondeo de rangos) la mayoría
  absoluta es `176`; en cualquier otro caso (`0`, parcial `< 340`, inflado
  `> 360`, u otro `electionType`) devuelve `null`.
- `buildPollSeatChartSummary(results, electionType)` propaga este valor a
  `PollDetailResponse.seatChart.majorityThreshold` (API) y a `/sondeos/[id]`
  (UI). `SeatChart` acepta `majorityThreshold?: number | null` (fallback a
  `layout.majorityThreshold` cuando se omite en elecciones, sin hardcodear `176`)
  y pasa ese valor a `computeMajorityGuide(layout.totalSeats, majorityThreshold)`
  para situar la guía exactamente entre el escaño `176` y el `177` (incluso
  cuando el hemiciclo dibuja `340–360` puntos) u ocultar guía, etiqueta y badge
  cuando es `null`, acompañado de la descripción de
  `formatPollSeatChartDescription`.

## Alternativas descartadas

1. **Mantener `web/components/polls-table.tsx` con filas multi-partido +
   `<details>` y enlaces externos anidados en `/sondeos`:** descartada por
   indicación directa del usuario — rompía la coherencia visual con
   `/elecciones` y además impedía usar el patrón accesible de fila entera
   enlazada (`after:inset-0`) hacia `/sondeos/[id]` sin anidar elementos
   interactivos.
2. **Duplicar componentes propios de ficha (`PollHeader`, `PollSeatChart`,
   `PollSummaryCard`, `PollResultsTable`):** descartada por indicación directa
   del usuario; extender de forma compatible los componentes compartidos
   (`ScopeHeader`, `IndexTable`, `ElectionScopeView`, `SeatChart`,
   `ScopeSummaryCard`, `ResultsTable`) garantiza paridad visual real entre
   elecciones y encuestas y una sola fuente de verdad de estilos.
3. **Reescalar proporcionalmente las medias de rangos para forzar suma = 350 en
   el hemiciclo:** descartada porque alteraría las cifras publicadas por la
   encuestadora fuera de sus propios rangos `[seatsMin, seatsMax]` o inventaría
   escaños en sondeos parciales (p. ej. 206 escaños); usar
   `Math.round((min + max) / 2)` tal cual y aprovechar las filas proporcionales
   ya existentes de `buildHemicycleDots` es fiel a los datos.
4. **Renombrar `election-scope-view.tsx` a `scope-view.tsx`:** descartada para
   evitar churn innecesario en los tests históricos de la feature 24 (ya
   cerrada); el componente ya es agnóstico de dominio por props y se reutiliza
   directamente en `/sondeos/[id]`.
5. **Reutilizar `SQL_POLL_ROWS_BY_IDS` con un array de 1 elemento para
   `/sondeos/[id]` en lugar de `SQL_POLL_BY_ID`:** descartada porque una
   consulta dedicada `WHERE poll_id = $1` es explícita, consistente con
   `SQL_ELECTION_BY_ID` y evita pasar arrays cuando se consulta un único recurso.
6. **Paginar en SQL con CTE/subconsulta o traer todas las filas a Node.js:**
   descartada por el contrato de único `SELECT` en `gold_contract.test.ts` y por
   la paginación real en servidor.
7. **Mantener `lg:grid-cols-12` (con `lg:col-span-7`/`lg:col-span-5` o
   `@container`) o mover solo `Participación` a `xl` en `/sondeos`:** descartadas
   porque a `1024 px` con sidebar de `272 px` el ancho útil es solo `655–672 px`
   (`col-span-5` seguiría por debajo de `280 px` para 2 columnas y la tabla sin
   `Participación` aún mediría `~702 px > 655 px`). Pasar el reparto 8/4 a `xl` y
   mover `Muestra` + `Participación` a `hideBelow: "xl"` resuelve ambos casos con
   el mínimo diff.
8. **Hardcodear `176` dentro de `SeatChart` o añadir un campo booleano redundante
   en `PollDetailResponse.seatChart`:** descartadas porque `SeatChart` es un
   componente compartido multi-ámbito (y sus tests prohíben hardcodear `176`), y
   `majorityThreshold: 176 | null` junto a `totalSeats` ya expresa de forma
   unívoca si la mayoría aplica sin alterar la forma JSON del endpoint.

## Riesgos y notas de implementación

- **Migración de tests en `web/tests/structure.test.ts` (T4):** los tests
  existentes de `/elecciones` que buscaban `<TableHead>Fecha</TableHead>`,
  `elections.map(` y `<Link>` inline en `app/elecciones/page.tsx` pasan en T4 a
  verificar el contrato compartido en `components/index-table.tsx` (colapso
  móvil, `scope="col"`, fila entera clicable con `after:absolute after:inset-0`,
  `hover`/`focus-within` y `<ArrowRight aria-hidden>`) y que
  `app/elecciones/page.tsx` y `app/sondeos/page.tsx` reutilizan `ScopeHeader` e
  `IndexTable` conservando todas las invariantes de auditoría (incluida Audit 4:
  no duplicar el badge de tipo cuando `electionName` es nulo).
- **Retirada limpia de código y tests pre-enmienda:** en T4/T5 se retiran
  `web/components/polls-table.tsx`, `PRIMARY_POLL_PARTIES_LIMIT` y los tests RED
  de `partitionPollResults` de T3 para no dejar código ni tests huérfanos.
- **Inventarios exactos en tests:** `APPROVED_ROUTES` en `structure.test.ts` y
  `bff.test.ts` pasa de **7** a **8** al añadir `app/api/gold/polls/[id]/route.ts`
  (en T6), y `GOLD_SQL` en `gold_contract.test.ts` pasa de **19** a **20** al
  añadir `poll_by_id` (`SQL_POLL_BY_ID`, en T6).
- **Reglas de `node --test`, `ResultsTable` y `SeatChart`:** todos los imports
  relativos entre `.ts` mantienen extensión `.ts`; `ResultsTable` conserva
  `withSeats.map` antes de `<details` y `seatless.map` dentro de `<details>`
  (con `!collapseSeatless || withSeats.length === 0` en el `<TableBody>`
  principal y `collapseSeatless && withSeats.length > 0 && seatless.length > 0`
  en `<details>`) para mantener íntegras las aserciones de elecciones mientras
  muestra todas las candidaturas directamente cuando `collapseSeatless={false}`;
  `SeatChart` resuelve `const majorityThreshold = majorityThresholdProp ===
  undefined ? layout.majorityThreshold : majorityThresholdProp;` manteniendo el
  identificador `majorityThreshold` tras `<line` y sin incluir nunca el literal
  `176` en el componente.
- **Actualización controlada de tests previos en T13:** las cuatro aserciones
  anteriores que fijaban el comportamiento reemplazado se actualizan en T13 RED
  por el `test-generator`: (1) `election-scope-view` pasa de `lg:grid-cols-12`/
  `lg:col-span-8`/`lg:col-span-4` a `xl:`; (2) `sondeos page` pasa `sample` y
  `turnout` de `md`/`lg` a `xl`; (3) `polls.test.ts` actualiza
  `majorityThreshold` de `268`/`15` escaños de `135`/`8` a `null` y añade casos
  de `340`/`350`/`360`/`364`/no-`congress`; (4) `bff.test.ts` actualiza
  `majorityThreshold` del sondeo de `251` escaños de `126` a `null` y añade
  casos completos (`350`/`360` → `176`) e inflados (`364` → `null`).
