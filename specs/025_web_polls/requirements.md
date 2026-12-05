# Requisitos — `web_polls`

> Enmienda 2026-12-05 (tercera — auditoría de diseño P0): tras la auditoría de
> [`progress/design_audit_web_polls.md`](../../progress/design_audit_web_polls.md),
> el usuario aprueba corregir los **3 bloqueantes P0** antes del commit (P1/P2
> quedan fuera de alcance):
> - **P0-1 (`R28`)**: `ScopeSummaryCard` cambia a `content-start gap-y-5` (sin
>   `content-between`), `min-w-0` en cada celda y `break-words
>   [overflow-wrap:anywhere]` en `<dd>`; `ElectionScopeView` mueve el reparto
>   8/4 a `xl` (`xl:grid-cols-12`, `xl:col-span-8`, `xl:col-span-4`) para
>   garantizar `≥ 300 px` en 2 columnas y ancho completo a `1024 px`, sirviendo
>   también a `/elecciones` sin regresión.
> - **P0-2 (`R29`)**: `IndexTable` admite `hideBelow: "xl"`, oculta la columna
>   de flecha bajo `sm` (`hidden sm:table-cell`) y evita desbordes del subtítulo;
>   `/sondeos` mueve `Muestra` y `Participación` a `hideBelow: "xl"` y apila la
>   celda `highlight` en 2 líneas bajo `sm`; `PollsPagination` añade `flex-wrap`
>   y un indicador compacto «Página X de Y» bajo `sm` (`sm:hidden`, con `<ul>` en
>   `hidden sm:flex`) para eliminar todo scroll horizontal a `1024 px` y `390 px`
>   (incluido `page=12`).
> - **P0-3 (`R30`)**: `ResultsTable` añade `collapseSeatless?: boolean` (defecto
>   `true` en elecciones; `/sondeos/[id]` pasa `false`) para no ocultar nunca
>   partidos con `%` publicado; `buildPollSeatChartSummary` (vía
>   `computePollMajorityThreshold`) y `PollDetailResponse.seatChart` solo fijan
>   `majorityThreshold = 176` para proyecciones completas de `congress`
>   (`340–360` escaños) y devuelven `null` en proyecciones vacías, parciales
>   (`< 340`, p. ej. `220`/`251`/`268`), infladas (`> 360`, p. ej. `364`) o de
>   otro tipo, ocultando guía y badge de mayoría en `SeatChart` con una
>   descripción explícita (`formatPollSeatChartDescription`).
> Se añade `T13` (que incluye además corregir el comentario obsoleto
> `web/lib/polls.ts:354`, sin cambio de comportamiento).

> Enmienda 2026-12-05 (segunda): por indicación del usuario, la tarjeta «Resumen
> del sondeo» de `/sondeos/[id]` muestra **6 métricas** —`Encuestadora`, `Fuente`
> (sin detalle), `Trabajo de campo`, `Muestra` (+ `entrevistas`), `Participación`
> (+ `estimada`) y `Escaños estimados` (+ `media de rangos` si aplica)— y retira
> las métricas `Elección` (`Congreso`) y `Revisión` (`1383194971` y su detalle
> «Wikipedia · CC BY-SA 4.0»), junto con el detalle `literal Wikipedia` de
> `Fuente`. El DTO y el BFF conservan `electionType` y `revisionId`; solo cambia
> la tarjeta visible.

> Enmienda 2026-12-05: por indicación del usuario, la atribución visible de la UI
> de sondeos se simplifica sin tocar el BFF: `PollsAttribution` muestra la
> licencia **CC BY-SA 4.0** con su enlace y la línea `Fuente: <source>.` cuando
> el sondeo tiene `source`; se retiran de la interfaz la página de origen y el
> bloque «Revisiones cargadas» con sus enlaces `revisión <id>`/`oldid=`. El JSON
> del BFF conserva la atribución (`license`, `revisions` y el `source` de cada
> sondeo) para consumidores de la API.

> Enmienda 2026-12-04: por indicación del usuario, tanto el listado de encuestas
> (`/sondeos`) como la ficha individual de cada encuesta (`/sondeos/[id]`)
> siguen el mismo diseño institucional y reutilizan **componentes comunes** con
> las pantallas de resultados electorales: (a) `/elecciones` y `/sondeos`
> comparten la cabecera (`ScopeHeader`) y la tabla enlazada (`IndexTable`),
> retirando `polls-table.tsx` y enlazando cada encuesta a `/sondeos/[id]`; y (b)
> `/sondeos/[id]` reutiliza `ElectionScopeView` (`ScopeHeader` con breadcrumb a
> `/sondeos`, `SeatChart` con hemiciclo de escaños estimados calculados mediante
> la media redondeada en caso de rangos, `ScopeSummaryCard` con 6 métricas del
> sondeo y `ResultsTable` con mini barras adaptativas `0–50%`, `%` y rango de
> escaños `min–max` preservado), respaldado por el endpoint BFF
> `GET /api/gold/polls/[id]`.

Feature `id 25` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). Alcance: enlace «Sondeos» (`/sondeos`) en la navegación común
del layout Stitch; componentes compartidos de cabecera (`ScopeHeader`) y listado
enlazado (`IndexTable`) reutilizados por `/elecciones` y `/sondeos`; página
Server Component `force-dynamic` `/sondeos` que lista las encuestas cargadas en
`gold.poll_flat` agrupadas por sondeo (`poll_id`) en orden cronológico
descendente con filtros por encuestadora (`pollster`) y partido (`party`),
paginación en servidor (`page`, `pageSize`) reflejada en los query params
validados de la URL y cada fila enlazada a `/sondeos/[id]`; página Server
Component `force-dynamic` `/sondeos/[id]` con validación de `id` (`404` si
inválido o inexistente), breadcrumb a `/sondeos` y ficha visual compartida
(`ElectionScopeView`: hemiciclo de escaños estimados en `SeatChart` usando la
media aritmética redondeada ante rangos, resumen de 6 métricas en
`ScopeSummaryCard` y tabla de partidos en `ResultsTable` con mini barras
adaptativas `0–50%`, `%` y rangos `min–max` preservados); atribución **CC BY-SA
4.0** en la UI con enlace a Creative Commons y `Fuente: <source>`, mientras el
BFF conserva `source` y `revision_id` para la API; endpoints
BFF `GET /api/gold/polls` y `GET /api/gold/polls/[id]` con parámetros validados,
respuestas `200`/`400`/`404`/`500` con cabecera `Cache-Control: no-store` y cero
SQL ni credenciales fuera de `web/app/api/`; tests herméticos con `node --test`
y comprobación live opcional; y actualización del contrato en `docs/db/gold.md`,
`web/AGENTS.md` y `web/README.md`.

Fuera de alcance: gráfico de tendencia temporal `/sondeos/tendencia` sobre
`gold.poll_trend` (feature 26 `web_poll_trend`), medias móviles o agregadores de
encuestas, columnas adicionales (`media`/`reestimator`) ausentes en
`gold.poll_flat`, nuevas dependencias npm y cualquier cambio en el esquema de
base de datos, `ingestor/`, `models.py`, `gold.py`, migraciones Alembic o
`docs/db/schema.drawio`.

## R1

El sistema MUST incluir el enlace «Sondeos» apuntando a `/sondeos` en
`web/components/site-nav.tsx` para la barra lateral de escritorio y el cajón
móvil `Sheet`, marcándolo como activo con `aria-current="page"` en `/sondeos` y
en sus subrutas (`/sondeos/[id]`).

## R2

El sistema MUST compartir los componentes Server Component
`web/components/scope-header.tsx` (`ScopeHeader`) y
`web/components/index-table.tsx` (`IndexTable`, con `<Card>`, `<Table>`,
`scope="col"` en todas las cabeceras `<TableHead>`, un único `<Link>` estirado
por fila con `after:absolute after:inset-0`, feedback `hover`/`focus-within`,
colapso móvil de columnas secundarias, flecha decorativa `<ArrowRight
aria-hidden>` y estado vacío en `<Card>`) entre el listado de elecciones
(`web/app/elecciones/page.tsx`) y el listado de encuestas
(`web/app/sondeos/page.tsx`), retirando `web/components/polls-table.tsx`.

## R3

WHEN el usuario solicita `/sondeos`, el sistema MUST ejecutar el Server
Component `web/app/sondeos/page.tsx` declarado con
`export const dynamic = "force-dynamic"`, esperando `searchParams` y
validándolos con `parsePollsSearchParams` antes de leer exclusivamente desde los
servicios BFF de `gold.poll_flat` en `web/app/api/_lib/gold.ts` y
`web/app/api/_lib/polls.ts`.

## R4

WHEN `gold.poll_flat` devuelve filas de sondeos, el sistema MUST agruparlas por
`poll_id` mediante `groupPollFlatRows` ordenando los sondeos por fecha de
trabajo de campo descendente
(`COALESCE(fieldwork_end, fieldwork_start) DESC NULLS LAST, poll_id DESC`) y los
resultados de partido de cada sondeo por `pct DESC NULLS LAST`,
`seatsMax DESC NULLS LAST`, `seatsMin DESC NULLS LAST` y `partyName ASC`.

## R5

WHEN `/sondeos` renderiza sondeos agrupados mediante `IndexTable`, el sistema
MUST mostrar en cada fila la encuestadora (`pollsterName`), el literal de fuente
(`source` cuando difiere de `pollsterName`), el tipo de elección en badge
secundario, el rango de fechas de trabajo de campo (visible también bajo el
título en móvil), la muestra, la participación y el partido destacado (`Primera
fuerza` o `Partido filtrado` seleccionado por `selectPollHighlightParty` con su
color `partyColor ?? PARTY_FALLBACK_COLOR`, `%` y proyección de escaños en
formato `es-ES` con `tabular-nums` y `"—"` ante nulos), enlazando toda la fila a
`/sondeos/<pollId>` mediante `buildPollHref`.

## R6

WHILE la consulta de `/sondeos` devuelve `0` sondeos (por ausencia de datos en
`gold.poll_flat`, por filtros sin coincidencias o por página fuera de rango), el
sistema MUST renderizar el estado vacío informativo de `IndexTable` dentro de
una tarjeta `shadcn/ui` sin lanzar errores, ofreciendo un enlace de recuperación
construido con `buildPollsHref` cuando existan filtros activos o una página
fuera de rango.

## R7

WHEN el usuario aplica filtros por encuestadora (`pollster`), partido (`party`),
tamaño de página (`pageSize`) o navega por la paginación de `/sondeos`, el
sistema MUST reflejar el estado en los query params de la URL mediante un
formulario nativo `method="GET"` en `web/components/polls-filters.tsx` y enlaces
`<Link>` construidos con `buildPollsHref` en
`web/components/polls-pagination.tsx`, conservando los filtros activos al
cambiar de página y restableciendo `page` a `1` al aplicar nuevos filtros.

## R8

IF `/sondeos` recibe en `searchParams` valores no vacíos sintácticamente
inválidos (`pollster` o `party` fuera de `^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$`,
`page` fuera de los enteros `1..100000` o `pageSize` fuera de los enteros
`1..100`), THEN el sistema MUST descartar los parámetros inválidos antes de
consultar PostgreSQL sustituyéndolos por sus valores por defecto (`pollster =
null`, `party = null`, `page = 1`, `pageSize = 25`) y renderizar un aviso
`role="status"` en `web/components/polls-filters.tsx`.

## R9

WHEN el usuario solicita `/sondeos/[id]` con un identificador válido de sondeo
existente, el sistema MUST ejecutar el Server Component
`web/app/sondeos/[id]/page.tsx` declarado con
`export const dynamic = "force-dynamic"`, esperando `params`, validando `id` con
`parsePollId` antes de consultar PostgreSQL y cargando los datos del sondeo
exclusivamente desde `loadPollDetail` y `getPollRowsById` sobre `gold.poll_flat`.

## R10

IF se solicita `/sondeos/[id]` con un `id` sintácticamente inválido (rechazado
por `parsePollId`) o con un `id` entero positivo válido ausente en
`gold.poll_flat`, THEN el sistema MUST invocar `notFound()` de Next.js para
responder HTTP `404` renderizando `web/app/not-found.tsx` dentro del layout
común, sin consultar PostgreSQL cuando el `id` sea sintácticamente inválido.

## R11

WHEN `/sondeos/[id]` renderiza un sondeo existente, el sistema MUST reutilizar
`ElectionScopeView` (`ScopeHeader` con enlace de vuelta a `/sondeos`, breadcrumb
enlazado `Sondeos` → `/sondeos` y etiqueta del sondeo con `aria-current="page"`,
título `pollsterName`, subtítulo y badges; rejilla `xl:grid-cols-12` con
`SeatChart` en `xl:col-span-8` y `ScopeSummaryCard` en `xl:col-span-4`
alimentado por `buildPollSummaryMetrics` con las 6 métricas del sondeo
(`Encuestadora`, `Fuente` sin detalle, `Trabajo de campo`, `Muestra` +
`entrevistas`, `Participación` + `estimada` y `Escaños estimados` + `media de
rangos` si aplica), sin las métricas `Elección` ni `Revisión`;
`ResultsTable` a ancho completo debajo; y `PollsAttribution` al pie).

## R12

WHEN un sondeo tiene proyección de escaños (`totalSeats > 0`), el sistema MUST
calcular los escaños enteros de cada partido mediante
`computeEstimatedSeats(seatsMin, seatsMax)` usando la media aritmética
redondeada (`Math.round((seatsMin + seatsMax) / 2)`, o el extremo único cuando
solo uno existe, y `0` cuando ambos son nulos) y renderizarlos en el hemiciclo
compartido `SeatChart` con `variant="circles"` (círculos concéntricos SVG con
guía discontinua de mayoría únicamente cuando `majorityThreshold` no sea `null`
según R30, y `half-donut` si `totalSeats < 25`), conservando la leyenda con el
texto del rango original (`seatsDisplay`).

## R13

WHILE un sondeo suma `0` escaños estimados en `gold.poll_flat`, `SeatChart` MUST
renderizar su estado vacío informativo («Este sondeo no incluye proyección de
escaños.») sin errores ni divisiones por cero.

## R14

WHEN `/sondeos/[id]` renderiza la tabla de resultados mediante `ResultsTable`
(`showVotes={false}` y `collapseSeatless={false}`), el sistema MUST ordenar las
candidaturas mediante `buildPollStandings` (`seats DESC, pct DESC NULLS LAST,
seatsMax DESC NULLS LAST, seatsMin DESC NULLS LAST, partyName ASC, partyId
ASC`), mostrar las mini barras adaptativas en escala `0–50%`
(`computeVoteBarDomainMax` y `computeVoteBarWidthPct`), el porcentaje `pct` en
formato `es-ES` (`"—"` ante nulo) y los escaños estimados preservando el rango
literal `min–max` (`formatSeatsRange` vía `seatsDisplay`), mostrando
directamente todas las candidaturas del sondeo sin ocultarlas en `<details>`
(mientras las fichas electorales conservan el defecto `collapseSeatless={true}`
con `<details>` «Otras candidaturas»).

## R15

WHEN `/sondeos` o `/sondeos/[id]` renderizan `PollsAttribution`
(`web/components/polls-attribution.tsx`), el sistema MUST mostrar la licencia
**CC BY-SA 4.0** enlazada a `https://creativecommons.org/licenses/by-sa/4.0/` y,
cuando se recibe un `source`, la línea `Fuente: <source>.`.

## R16

El sistema MUST concentrar todas las consultas SQL de sondeos
(`SQL_POLLS_COUNT`, `SQL_POLLS_PAGE_IDS`, `SQL_POLL_ROWS_BY_IDS`,
`SQL_POLL_BY_ID`, `SQL_POLL_POLLSTERS`, `SQL_POLL_PARTIES` y
`SQL_POLL_REVISIONS`) exclusivamente en `web/app/api/_lib/gold.ts` registradas
en `GOLD_SQL` (20 entradas totales), cada una como una única sentencia `SELECT`
de solo lectura sobre `gold.poll_flat` sin punto y coma ni referencias a
`silver` o `bronze`.

## R17

IF `getPollsCount`, `getPollsPageIds`, `getPollRowsByIds` o `getPollRowsById`
reciben un slug inválido, un `page` o `pageSize` fuera de rango o un
identificador de sondeo que no sea un entero positivo seguro, THEN el servicio
MUST lanzar `RangeError` antes de consultar PostgreSQL.

## R18

Las páginas, componentes y módulos fuera de `web/app/api/` MUST NOT importar
`pg`, contener sentencias SQL, referenciar `NEXT_PUBLIC_DATABASE_URL`, declarar
Server Actions (`"use server"`) ni importar módulos de `web/app/api/` desde
`web/lib/`.

## R19

WHEN se invoca `GET /api/gold/polls` con parámetros válidos u omitidos
(`pollster`, `party`, `page` con defecto `1` y `pageSize` con defecto `25`), el
sistema MUST responder HTTP `200` con cabecera `Cache-Control: no-store` y
payload JSON tipado
`{ polls, pagination, filters, availableFilters, attribution }` donde
`attribution` conserva `license`, `licenseUrl`, `wikipediaPage`, `wikipediaUrl`
y `revisions` (`revisionId` y `url`) y cada sondeo conserva su `source`,
aplicando el filtrado y la paginación en servidor sobre `gold.poll_flat`.

## R20

IF `GET /api/gold/polls` recibe un parámetro `pollster`, `party`, `page` o
`pageSize` sintácticamente inválido (incluida la cadena vacía `""` cuando la
clave está presente en la URL), THEN el sistema MUST responder HTTP `400` con
cabecera `Cache-Control: no-store` y JSON
`{ error: "invalid_pollster" | "invalid_party" | "invalid_page" | "invalid_page_size" }`
sin consultar PostgreSQL.

## R21

WHEN se invoca `GET /api/gold/polls/[id]` con un `id` válido existente en
`gold.poll_flat`, el sistema MUST responder HTTP `200` con cabecera
`Cache-Control: no-store` y payload JSON tipado `{ poll, seatChart, attribution }`
donde `poll` conserva `source`, `attribution` conserva `license`, `licenseUrl`,
`wikipediaPage`, `wikipediaUrl` y `revisions` (`revisionId` y `url`), y
`seatChart` incluye `totalSeats`, `majorityThreshold` (`176` únicamente para
proyecciones completas de `congress` en `340..360` escaños y `null` en cualquier
otro caso según R30), `seatChartMode`, `hasRanges` y `seats` (escaños estimados
por media redondeada conservando `seatsDisplay`).

## R22

IF `GET /api/gold/polls/[id]` recibe un `id` rechazado por `parsePollId`, THEN
el sistema MUST responder HTTP `400` con cabecera `Cache-Control: no-store` y
JSON `{ error: "invalid_poll_id" }` sin consultar PostgreSQL.

## R23

IF `GET /api/gold/polls/[id]` recibe un `id` entero positivo válido ausente en
`gold.poll_flat`, THEN el sistema MUST responder HTTP `404` con cabecera
`Cache-Control: no-store` y JSON `{ error: "poll_not_found" }`.

## R24

IF ocurre un error inesperado al atender `GET /api/gold/polls` o
`GET /api/gold/polls/[id]`, THEN el sistema MUST registrar el fallo en el logger
de servidor sin filtrar `DATABASE_URL` ni credenciales y responder HTTP `500`
con cabecera `Cache-Control: no-store` y JSON `{ error: "internal" }`.

## R25

El sistema MUST proveer tests herméticos ejecutables con `pnpm test`
(`node --test`, sin PostgreSQL) que cubran agrupación, ordenación, selección de
partido destacado, enlaces a `/sondeos/[id]`, cálculo de escaños estimados por
media de rangos, `buildPollStandings`, `buildPollSeatChartSummary`,
`buildPollSummaryMetrics`, `formatPollBreadcrumbLabel`, formato de fechas y
escaños, paginación y URLs de Wikipedia, validadores y servicios defensivos,
contrato SQL de las 20 entradas de `GOLD_SQL`, endpoints `GET /api/gold/polls` y
`GET /api/gold/polls/[id]` (`200`/`400`/`404`/`500`, `no-store` e inventario
exacto de 8 Route Handlers), los componentes compartidos (`IndexTable`,
`ScopeHeader`, `ElectionScopeView`, `SeatChart`, `ResultsTable`,
`ScopeSummaryCard`), las páginas `/elecciones`, `/sondeos` y `/sondeos/[id]` y
la frontera BFF, junto con comprobación live en `web/tests/gold_live.test.ts`
que se salta sin base de datos.

## R26

El sistema MUST actualizar en el mismo cambio `docs/db/gold.md` (filas «Sondeos
— tabla» y «Sondeos — ficha» del contrato `gold ↔ front` con `/sondeos`,
`/sondeos/[id]`, filtros, paginación en servidor, escaños estimados, atribución
de la UI —licencia CC BY-SA y `Fuente: <source>`— y del BFF —`source` y
`revision_id`— y endpoints BFF `GET /api/gold/polls` y
`GET /api/gold/polls/[id]`, conservando todas las filas previas), `web/AGENTS.md`
y `web/README.md`, sin añadir dependencias npm ni modificar el esquema de base
de datos, migraciones Alembic ni `docs/db/schema.drawio`.

## R27

WHEN `/sondeos` o `/sondeos/[id]` renderizan `PollsAttribution`, el sistema MUST
NOT mostrar la página de origen de Wikipedia, el bloque «Revisiones cargadas» ni
enlaces `revisión <id>`/`oldid=`.

## R28

WHEN `ElectionScopeView` y `ScopeSummaryCard` renderizan la fila superior de una
ficha (tanto en `/sondeos/[id]` como en las fichas de `/elecciones`), el sistema
MUST activar la rejilla de `12` columnas (`8`/`4`) únicamente a partir de `xl`
(`xl:grid-cols-12`, `xl:col-span-8` y `xl:col-span-4`, sin `lg:grid-cols-12` ni
`grid-cols-12` en móvil, de modo que a `1024 px` la tarjeta resumen ocupe el
ancho completo y a `≥ 1280 px` disponga de `≥ 300 px`) y disponer el `<dl>` de
`ScopeSummaryCard` con `grid-cols-2 content-start gap-x-4 gap-y-5` (sin
`content-between`), `min-w-0` en cada celda `<div>` y `break-words
[overflow-wrap:anywhere]` en `<dd>` para evitar desbordamientos, colisiones de
texto y huecos verticales desproporcionados en `1440 px`, `1024 px` y `390 px`
sin regresiones en `/elecciones`.

## R29

WHEN `/sondeos` renderiza el listado `IndexTable` y la paginación
`PollsPagination`, el sistema MUST admitir `hideBelow: "xl"` (`hidden
xl:table-cell`) en `IndexTable`, asignar `hideBelow: "xl"` a las columnas
`Muestra` y `Participación` en `/sondeos` (manteniendo `Trabajo de campo` en
`hideBelow: "sm"` para que la tabla quepa en `1024 px`), ocultar la columna de
flecha de `IndexTable` bajo `sm` (`hidden sm:table-cell` en su `<TableHead>` y
`<TableCell>`, evitando también desbordes de `row.subtitle`), apilar la celda
`highlight` de `/sondeos` en dos líneas bajo `sm` (`flex-col items-end` con
partido arriba y `%` + escaños en `text-xs` abajo, volviendo a una línea con
`sm:flex-row`) y evitar el desbordamiento horizontal de `PollsPagination` en
`390 px` (incluido `page=12`) mediante `flex-wrap` en `<nav>` junto a un
indicador compacto `sm:hidden` («Página X de Y») que sustituye bajo `sm` a la
lista `<ul>` (`hidden sm:flex`), sin scroll horizontal en `1440 px`, `1024 px`
ni `390 px`.

## R30

WHEN `/sondeos/[id]` o `GET /api/gold/polls/[id]` representan los resultados y
escaños estimados de un sondeo, el sistema MUST preservar la veracidad de los
datos añadiendo `collapseSeatless?: boolean` (defecto `true` para conservar
`<details>` «Otras candidaturas» en elecciones) en `ResultsTable`, pasándolo
como `false` desde `/sondeos/[id]` vía `ElectionScopeView` para mostrar
directamente todas las candidaturas sin ocultar partidos con `%` publicado,
calculando `majorityThreshold` en `buildPollSeatChartSummary` (vía
`computePollMajorityThreshold`) como `176` únicamente para sondeos de `congress`
con proyección completa (`340 <= totalSeats <= 360`) y `null` ante proyecciones
vacías, parciales (`< 340`, p. ej. `220`/`251`/`268`), infladas (`> 360`, p. ej.
`364`) o de otro tipo de elección (reflejado tanto en
`PollDetailResponse.seatChart` como en `SeatChart` mediante `majorityThreshold?:
number | null` y `computeMajorityGuide(totalSeats, majorityThreshold)`), y
ocultando en `SeatChart` la guía discontinua y el badge de mayoría junto con una
descripción explícita de proyección parcial o no comparable
(`formatPollSeatChartDescription`) cuando `majorityThreshold` sea `null`.

## Correspondencia `acceptance ↔ R<n>`

| # | Criterio en `feature_list.json` (id 25) | Requisitos |
| --- | --- | --- |
| 1 | «/sondeos y /elecciones comparten componentes reutilizables comunes de cabecera y listado enlazado (ScopeHeader e IndexTable); /sondeos lista las encuestas de gold.poll_flat agrupadas por sondeo en orden cronológico descendente (encuestadora, fuente, trabajo de campo, muestra, participación y partido líder/filtrado) con cada fila enlazada a /sondeos/[id]» | R1, R2, R3, R4, R5, R6 |
| 2 | «filtros por encuestadora y partido y paginación en servidor, con el estado en la URL (query params validados)» | R5, R6, R7, R8, R19, R20 |
| 3 | «/sondeos/[id] es un Server Component force-dynamic con validación de id (404 si inválido/inexistente), breadcrumb a /sondeos y la misma ficha compartida que las fichas electorales (ElectionScopeView: ScopeHeader, SeatChart hemiciclo de escaños estimados usando la media redondeada en caso de rangos, ScopeSummaryCard con métricas de la encuesta y ResultsTable con mini barras adaptativas, % y escaños conservando el rango min–max)» | R9, R10, R11, R12, R13, R14 |
| 4 | «atribución simplificada en la UI de /sondeos y /sondeos/[id]: licencia CC BY-SA 4.0 con enlace a Creative Commons y, cuando el sondeo tiene source, «Fuente: <source>.»; sin página de origen ni revisiones cargadas/oldid=; el BFF mantiene la atribución de la API (attribution con license/revisions y el source de cada sondeo)» | R5, R11, R15, R19, R21, R27 |
| 5 | «BFF: endpoints GET /api/gold/polls (paginado) y GET /api/gold/polls/[id] (detalle) con parámetros validados, 400/404/500 y Cache-Control: no-store; sin SQL ni credenciales fuera del BFF» | R3, R9, R16, R17, R18, R19, R20, R21, R22, R23, R24 |
| 6 | «tests herméticos y docs al día (web/AGENTS.md, web/README.md y contrato en docs/db/gold.md)» | R25, R26 |
| 7 | «correcciones P0 de diseño y veracidad de datos en 1440/1024/390 px: ScopeSummaryCard sin desbordamientos ni colisiones (content-start, gap-y-5, min-w-0, break-words y reparto 8/4 de ElectionScopeView en xl, sin regresión en /elecciones); /sondeos sin scroll horizontal en tabla ni paginación (hideBelow: "xl" en Muestra y Participación, highlight apilado en 2 líneas y flecha oculta en <sm, PollsPagination con flex-wrap e indicador compacto en <sm); y /sondeos/[id] + GET /api/gold/polls/[id] veraces (ResultsTable con collapseSeatless=false sin ocultar partidos con % publicado; majorityThreshold=176 solo en proyecciones completas del Congreso 340–360 y null sin guía ni badge de mayoría con aviso de proyección parcial en el resto)» | R11, R12, R14, R21, R25, R28, R29, R30 |

## Nota de verificación

- **R1, R2, R3, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R18, R27**:
  verificados herméticamente en `web/tests/structure.test.ts` (enlace «Sondeos»
  `/sondeos` en `site-nav.tsx`; componentes compartidos `components/index-table.tsx`,
  `components/scope-header.tsx`, `components/election-scope-view.tsx`,
  `components/seat-chart.tsx`, `components/results-table.tsx` y
  `components/scope-summary-card.tsx`; retirada de `components/polls-table.tsx`;
  reutilización de `ScopeHeader` e `IndexTable` tanto en `app/elecciones/page.tsx`
  como en `app/sondeos/page.tsx`; `app/sondeos/page.tsx` con `force-dynamic`,
  `await searchParams` y `parsePollsSearchParams` antes de `loadPollsData`,
  `PollsFilters`, `PollsPagination`, `<PollsAttribution />` sin `attribution` ni
  `source` y enlace de recuperación; `app/sondeos/[id]/page.tsx` con
  `force-dynamic`, `await params`, `parsePollId` + `notFound()` antes de
  `loadPollDetail`, `ElectionScopeView` con `seatChartVariant="circles"`,
  `resultsShowVotes={false}`, `buildPollSeatChartSummary`,
  `buildPollSummaryMetrics`, breadcrumbs a `/sondeos` y
  `<PollsAttribution source={poll.source} />`; `components/polls-attribution.tsx`
  con props solo `source?: string`, licencia CC BY-SA 4.0 enlazada y
  `Fuente: <source>` cuando existe, sin página de origen, «Revisiones cargadas»,
  `revisión <id>` ni `oldid=`; y frontera BFF limpia sin `pg`, SQL ni Server
  Actions). Dado que `node --test` no transforma JSX (`.tsx`), el render HTML
  real y los códigos HTTP `200`/`404` se verifican además con `pnpm build` (sin
  BD) y smoke HTTP sobre `pnpm dev` contra Postgres local registrado en
  `progress/impl_web_polls.md`.
- **R4, R5, R7, R12, R13, R14, R25 (lógica pura y formato)**: verificados
  herméticamente en `web/tests/polls.test.ts` (`groupPollFlatRows`,
  `selectPollHighlightParty`, `buildPollHref`, `computeEstimatedSeats`,
  `buildPollStandings`, `buildPollSeatChartSummary`,
  `formatPollBreadcrumbLabel`, `buildPollSummaryMetrics`,
  `computePollsPagination`, `buildPaginationWindow`, `formatPaginationRange`,
  `buildPollsHref`, `buildWikipediaRevisionUrl` y `buildPollAttribution`) y
  `web/tests/format.test.ts` (`formatDateRange` y `formatSeatsRange`).
  `buildWikipediaRevisionUrl`/`buildPollAttribution` siguen verificando la
  atribución que el BFF conserva para la API (R19/R21).
- **R16**: verificado herméticamente en `web/tests/gold_contract.test.ts` (único
  `SELECT` de solo lectura sobre relaciones `gold.*` del contrato para las 20
  entradas de `GOLD_SQL`, incluidas las 7 consultas sobre `gold.poll_flat`) y en
  vivo en `web/tests/gold_live.test.ts` (con `t.skip` sin `DATABASE_URL` o sin
  Postgres, incluyendo `getPollRowsById`).
- **R8, R17, R19, R20, R21, R22, R23, R24, R25**: verificados herméticamente en
  `web/tests/bff.test.ts` (`parseOptionalPollSlug`, `parsePollPage`,
  `parsePollPageSize`, `parsePollId`, `parsePollsSearchParams`, validación
  defensiva con `RangeError` en `getPollsCount`/`getPollsPageIds`/
  `getPollRowsByIds`/`getPollRowsById`, inventario exacto de 8 Route Handlers,
  invocación directa de `app/api/gold/polls/route.ts` y
  `app/api/gold/polls/[id]/route.ts` con `400` sin BD, y `handleListPolls` /
  `handleGetPollDetail` con lectores inyectados para `200`, `400`, `404`, `500`
  enmascarado con log sin credenciales y `Cache-Control: no-store`).
- **R26**: verificado herméticamente en `web/tests/docs.test.ts` sobre
  `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md`, y en
  `web/tests/structure.test.ts` (dependencias sin cambios).
- **R28, R29, R30 (enmienda P0)**:
  - Verificación hermética en `web/tests/structure.test.ts` (clases de
    `ScopeSummaryCard`: `content-start`, `gap-y-5`, sin `content-between`,
    `min-w-0` y `break-words` + `[overflow-wrap:anywhere]` en `<dd>`;
    `ElectionScopeView`: `xl:grid-cols-12`/`xl:col-span-8`/`xl:col-span-4` sin
    `lg:grid-cols-12`, reenvío de `seatChartMajorityThreshold` y
    `resultsCollapseSeatless`; `IndexTable`: `hideBelow: "xl"` → `hidden
    xl:table-cell`, flecha en `hidden sm:table-cell`, corte de `row.subtitle`;
    `app/sondeos/page.tsx`: `sample` y `turnout` con `hideBelow: "xl"` y celda
    `highlight` apilada `flex-col` + `sm:flex-row`; `PollsPagination`:
    `flex-wrap` en `<nav>`, `<ul>` en `hidden sm:flex` e indicador `sm:hidden`
    «Página X de Y»; `ResultsTable`: `collapseSeatless?: boolean` con defecto
    `true` y `<details>` condicionado a `collapseSeatless`; `SeatChart`:
    `majorityThreshold?: number | null` pasado a `computeMajorityGuide` sin
    hardcodear `176`; `app/sondeos/[id]/page.tsx`: `poll.electionType`,
    `seatChartMajorityThreshold={seatSummary.majorityThreshold}`,
    `formatPollSeatChartDescription(seatSummary)` y
    `resultsCollapseSeatless={false}`).
  - Verificación unitaria en `web/tests/polls.test.ts`
    (`computePollMajorityThreshold`, `buildPollSeatChartSummary` y
    `formatPollSeatChartDescription` para proyecciones vacías, parciales
    `15`/`220`/`251`/`268`/`339`, completas `340`/`350`/`360`, infladas
    `361`/`364` y otros `electionType`), `web/tests/hemicycle.test.ts`
    (`computeMajorityGuide(totalSeats, majorityThreshold?)` con `360/176`,
    `340/176`, `null` y límites inválidos) y `web/tests/bff.test.ts`
    (`handleGetPollDetail` devolviendo `majorityThreshold: null` en `251`/`364`/
    no-`congress` y `176` en `350`/`360`).
  - Los anchos efectivos, ausencia de scroll horizontal y ausencia de colisiones
    visuales a `1440 px`, `1024 px` y `390 px` (en `/sondeos`,
    `/sondeos?page=12`, `/sondeos/[id]`, `/elecciones` y `/elecciones/[id]`) se
    validan en el smoke sobre `pnpm dev` registrado en
    `progress/impl_web_polls.md`.
