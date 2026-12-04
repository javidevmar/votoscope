# Tests — `web_elections`

Trazabilidad requisito/tarea ↔ test de la feature `id 23`. Este archivo se
refresca en cada ciclo del `test-generator`: la cobertura actual corresponde a
los ciclos T1 (walking skeleton `/elecciones`), T3 (layout común de Stitch,
tokens, `Inter`, `shadcn/ui` y dependencias de gráficos), T5 (BFF de detalle y
series + lógica pura de hemiciclo, escaños y métricas), T7 (ficha
`/elecciones/[id]` con hemiciclo, tabla, métricas y `not-found`), T9
(documentación de `web/AGENTS.md`, `docs/db/gold.md`, `.agents/conventions.md` y
`web/README.md`), la corrección R11 (guía discontinua de mayoría absoluta en
modo círculos, a raíz del `reviewer`) y la **corrección de diseño** derivada de
`progress/design_audit_web_elections.md` (móvil, jerarquía y casa de estilo).
**T1–T11, la corrección de diseño, el cierre de observaciones del reviewer, el
ciclo «Escala de mini-barras de tabla 0–50 %», el ciclo «Filas enlazadas» y el
«Recorte ponytail» están en GREEN** (verificado: 106 tests, 106 pass, 0 fail, 0
skip con `.env.local`; `tsc --noEmit` sin errores). El ciclo **«Layout sin
barras»** (petición directa del usuario: quitar el gráfico de barras, compactar
la ficha en una tarjeta y poner hemiciclo + ficha en una fila de 12 columnas) está
en **RED**: 103 tests, 95 pass, 8 fail, 0 skip; `tsc --noEmit` sin errores.

Comando único: `cd web && pnpm test` (`node --env-file-if-exists=.env.local
--test`, Node ≥ 24, hermético, sin PostgreSQL).

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R6 | T1 | `elections query lists every election ordered by date and id descending` (`web/tests/gold_contract.test.ts`); `handleListElections returns 200 { elections } with ISO dates and no-store` (`web/tests/bff.test.ts`); `elecciones page: force-dynamic Server Component over getElections` (`web/tests/structure.test.ts`) |
| R7 | T1 | `formatInteger formats numbers in es-ES`, `formatPercent uses es-ES decimals and the em-dash fallback`, `toIsoDateString extracts the local calendar day as YYYY-MM-DD`, `formatDate renders the long es-ES date without timezone drift`, `formatElectionType maps congress and keeps unknown types verbatim` (`web/tests/format.test.ts`); `elecciones page: force-dynamic Server Component over getElections` (`web/tests/structure.test.ts`) |
| R8 | T1 | `elecciones page: force-dynamic Server Component over getElections` (estado vacío) (`web/tests/structure.test.ts`); `handleListElections returns 200 with an empty elections array` (`web/tests/bff.test.ts`) |
| R17 | T1 | `every GOLD_SQL entry is a single read-only SELECT over contract views`; `elections query lists every election ordered by date and id descending` (`web/tests/gold_contract.test.ts`) |
| R18 | T1 | `BFF boundary: SQL and pg only under app/api/`; `elecciones page: force-dynamic Server Component over getElections` (sin `pg`, SQL, `NEXT_PUBLIC_DATABASE_URL` ni `"use server"`) (`web/tests/structure.test.ts`) |
| R19 | T1 | `each Route Handler declares GET, force-dynamic and Cache-Control: no-store`; `handleListElections returns 200 { elections } with ISO dates and no-store` (`web/tests/bff.test.ts`); `elections query lists every election ordered by date and id descending` (`web/tests/gold_contract.test.ts`) |
| R23 | T1 | `handleListElections masks failures as 500 { error: internal } and logs them` (`web/tests/bff.test.ts`) |
| R24 | T1 | Toda la suite hermética anterior en `web/tests/{gold_contract,bff,structure,format}.test.ts` ejecutada con `cd web && pnpm test` |
| R1 | T3 | `globals.css: Stitch design tokens`; `layout: Inter from next/font/google and the common AppShell` (`web/tests/structure.test.ts`) |
| R2 | T3 | `layout: Inter from next/font/google and the common AppShell`; `app-shell: desktop sidebar, mobile header, single main and attribution footer`; `site-nav: active links to / and /elecciones with a Sheet drawer` (`web/tests/structure.test.ts`) |
| R3 | T3 | `app-shell: desktop sidebar, mobile header, single main and attribution footer` (atribución infoelectoral + `CC BY-SA`, sin «Junta Electoral Central») (`web/tests/structure.test.ts`) |
| R4 | T3 | `dependencies: approved chart stack and no other chart library`; `UI system: approved shadcn/ui components are installed` (`web/tests/structure.test.ts`) |
| R5 | T3 | `home page: dynamic Server Component inside the common layout` (`web/tests/structure.test.ts`) |
| R18 | T3 | `BFF boundary: SQL and pg only under app/api/`; `app-shell: …`; `site-nav: …`; `home page: …` (sin `pg`, SQL, `NEXT_PUBLIC_DATABASE_URL` ni `"use server"`) (`web/tests/structure.test.ts`) |
| R24 | T3 | Layout, tokens, dependencias y frontera BFF verificados herméticamente con `cd web && pnpm test` en `web/tests/structure.test.ts` |
| R10 | T5 | `computeTurnoutBreakdown derives abstention from the summary`; `computeTurnoutBreakdown handles null turnout and voters above census`; `mergeNationalResultsWithSeats sorts by seats, votes and party name` (`web/tests/hemicycle.test.ts`); `handleGetElectionDetail returns 200 with the merged standing and turnout` (`web/tests/bff.test.ts`) |
| R11 | T5 | `selectSeatChartMode switches on the 25-seat threshold`; `computeMajorityThreshold is floor(total/2)+1 with a null empty case`; `computeMajorityGuide marks the boundary after the majority seat` (ángulo medio entre el escaño mayoritario y el siguiente, `null` sin escaños); `buildHemicycleDots places exactly the 350 Stitch seats`; `buildHemicycleDots handles 25 and 37 seat charts` (`web/tests/hemicycle.test.ts`); `handleGetElectionSeries returns 200 with the seat and turnout payload`; `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (`web/tests/bff.test.ts`) |
| R12 | T5 | `selectSeatChartMode switches on the 25-seat threshold` (1/24 → `half-donut`); `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (`web/tests/{hemicycle,bff}.test.ts`) |
| R13 | T5 | `buildHemicycleDots is empty for no seats`; `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (`0` → `empty`, umbral `null`) (`web/tests/{hemicycle,bff}.test.ts`) |
| R14 | T5 | `mergeNationalResultsWithSeats sorts by seats, votes and party name`; `mergeNationalResultsWithSeats breaks seats ties by votes and name`; `mergeNationalResultsWithSeats keeps every party when the seats list is empty`; `splitSeatlessParties keeps seat holders visible and groups the rest` (`web/tests/hemicycle.test.ts`) |
| R17 | T5 | `every GOLD_SQL entry is a single read-only SELECT over contract views` (5 claves); `election by id query filters election_summary by $1`; `national seats query sums election_seat per party and method` (`web/tests/gold_contract.test.ts`); `live: elections descend, getElectionById resolves or misses and seats sum to 350` (`web/tests/gold_live.test.ts`) |
| R20 | T5 | `BFF inventory: exactly the five approved Route Handlers under app/api/gold`; `dynamic Route Handlers declare GET, force-dynamic and Cache-Control: no-store`; `detail and series Route Handlers answer 400 and no-store for invalid id or method`; `handleGetElectionDetail returns 200 with the merged standing and turnout`; `handleGetElectionSeries returns 200 with the seat and turnout payload` (`web/tests/bff.test.ts`) |
| R21 | T5 | `parseSeatMethod defaults to dhondt and enforces the method regex`; `detail and series Route Handlers answer 400 and no-store for invalid id or method`; `handleGetElectionDetail rejects invalid id or method with 400 before reading`; `handleGetElectionSeries answers 400/404 without reading results or seats` (`web/tests/bff.test.ts`) |
| R22 | T5 | `handleGetElectionDetail answers 404 without reading results or seats`; `handleGetElectionSeries answers 400/404 without reading results or seats` (`web/tests/bff.test.ts`) |
| R23 | T5 | `handleGetElectionDetail masks failures as 500 and logs without credentials`; `handleGetElectionSeries masks failures as 500 and logs without credentials` (`web/tests/bff.test.ts`) |
| R24 | T5 | BFF de detalle/series, contrato SQL y lógica pura de hemiciclo/escaños/métricas verificados herméticamente con `cd web && pnpm test` en `web/tests/{bff,gold_contract,gold_live,hemicycle}.test.ts` |
| R9 | T7 | `App Router: layout, pages and the BFF routes exist` (inventario exacto de los 5 `route.ts`); `election detail page: force-dynamic Server Component over the BFF services` (`getElectionById`, `getNationalResults`, `getNationalSeats`, `force-dynamic`, sin `"use client"`) (`web/tests/structure.test.ts`) |
| R10 | T7 | `election detail page: force-dynamic Server Component over the BFF services` (métricas `census`, `voters`, `turnoutPct`, `abstention`, `validVotes`, `blankVotes`, `nullVotes` con `formatInteger`/`formatPercent` y `tabular-nums`) (`web/tests/structure.test.ts`) |
| R11 | T7 | `seat-hemicycle: circles for >= 25, half-donut below and an empty state` (`buildHemicycleDots`, `selectSeatChartMode`, `computeMajorityGuide`, `<circle>`, `<line>` con `strokeDasharray` como guía discontinua de mayoría, badge `Mayoría absoluta` y contador central `escaños` conservados) (`web/tests/structure.test.ts`); `buildHemicycleDots places exactly the 350 Stitch seats`; `buildHemicycleDots handles 25 and 37 seat charts`; `computeMajorityGuide marks the boundary after the majority seat` (`web/tests/hemicycle.test.ts`) |
| R12 | T7 | `seat-hemicycle: circles for >= 25, half-donut below and an empty state` (`PieChart` con `startAngle={180}`/`endAngle={0}` dentro de `ChartContainer`) (`web/tests/structure.test.ts`); `selectSeatChartMode switches on the 25-seat threshold` (`web/tests/hemicycle.test.ts`) |
| R13 | T7 | `seat-hemicycle: circles for >= 25, half-donut below and an empty state` (rama `"empty"` para 0 escaños) (`web/tests/structure.test.ts`); `buildHemicycleDots is empty for no seats` (`web/tests/hemicycle.test.ts`) |
| R14 | T7 | `national-results-table: shadcn Table, em-dash fallback and empty state` (a ancho completo, color de partido con fallback) (`web/tests/structure.test.ts`); `mergeNationalResultsWithSeats sorts by seats, votes and party name`; `splitSeatlessParties keeps seat holders visible and groups the rest` (`web/tests/hemicycle.test.ts`) |
| R15 | T7 | `national-results-table: shadcn Table, em-dash fallback and empty state` (estado vacío) (`web/tests/structure.test.ts`) |
| R16 | T7 | `election detail page: force-dynamic Server Component over the BFF services` (`parseElectionId` + `notFound()`); `not-found page: Stitch 404 with links to / and /elecciones` (`web/tests/structure.test.ts`) |
| R18 | T7 | `BFF boundary: detail page, components and 404 stay outside the data layer` (sin `pg`, SQL, `NEXT_PUBLIC_DATABASE_URL` ni `"use server"` en la página, los dos componentes y el 404) (`web/tests/structure.test.ts`) |
| R24 | T7 | Ficha, hemiciclo, tabla, métricas y 404 verificados herméticamente con `cd web && pnpm test` en `web/tests/structure.test.ts` (y geometría pura en `web/tests/hemicycle.test.ts`) |
| R25 | T9 | `web/AGENTS.md documents the elections UI, chart stack and BFF surface` (Stitch, `Inter`, `recharts`, `react-is`, componentes `badge`/`table`/`separator`/`sheet`/`chart`, `/elecciones` y `/elecciones/[id]`, los tres endpoints `/api/gold/elections*`, servicios `getElections`/`getElectionById`/`getNationalSeats` y módulos `lib/format.ts`/`lib/hemicycle.ts`); `docs/db/gold.md maps /elecciones and /elecciones/[id] to gold relations` (filas nuevas en `Contrato gold ↔ front`, `election_seat` en el detalle y filas previas intactas); `.agents/conventions.md approves recharts and react-is for the web`; `web/README.md lists the elections routes and BFF endpoints` (`web/tests/docs.test.ts`) |
| R6, R7, R8, R17, R18, R19, R23, R24 | T2 | GREEN de T1: los mismos tests de `web/tests/{gold_contract,bff,structure,format}.test.ts` pasan con `cd web && pnpm test && pnpm lint` |
| R1, R2, R3, R4, R5, R18, R24 | T4 | GREEN de T3: los tests de layout/tokens/dependencias/frontera de `web/tests/structure.test.ts` pasan con `cd web && pnpm test && pnpm lint` |
| R10, R11, R12, R13, R14, R17, R20, R21, R22, R23, R24 | T6 | GREEN de T5: los tests de `web/tests/{hemicycle,bff,gold_contract,gold_live}.test.ts` pasan con `cd web && pnpm test && pnpm lint` |
| R9, R10, R11, R12, R13, R14, R15, R16, R18, R24 | T8 | GREEN de T7: los tests de `web/tests/structure.test.ts` (y geometría en `web/tests/hemicycle.test.ts`) pasan con `cd web && pnpm test && pnpm lint` |
| R25 | T10 | GREEN de T9: `web/tests/docs.test.ts` pasa con `cd web && pnpm test && pnpm lint` |
| R1–R25 | T11 | Puerta final: `cd web && pnpm test`, `cd web && pnpm lint`, `cd web && pnpm build`, smoke HTTP de las rutas/BFF y `./init.sh` en verde; evidencia en `progress/impl_web_elections.md` |

## Corrección de diseño (auditoría 2026-12-04)

Alcance: hallazgos 1–5, 7, 9, 10, 11, 13 y 14 de
`progress/design_audit_web_elections.md`, más la guía de mayoría sobre los
puntos (R11). Todos los tests viven en `web/tests/structure.test.ts` y son
herméticos (lectura del fuente); la geometría pura sigue en
`web/tests/hemicycle.test.ts` sin cambios.

| Hallazgo de auditoría | Requisito | Test(s) |
| --- | --- | --- |
| 1 — tablas rotas en móvil (Fecha/Votos y barra de %) | R7, R14 | `mobile tables: secondary columns collapse and the index date moves under the name` |
| 2 — rejilla KPI de 2 columnas y bloque duplicado | R10 | `election detail: compact single-card KPI grid with a 2-column dl` |
| 3 — «Resultados nacionales» duplicado | R14 | `election detail: unique 'Resultados nacionales' without the bar chart` |
| 4 — badge de tipo duplicado en el índice | R7 | `elecciones page: no duplicated type badge when electionName is null` |
| 5 — ruido de candidaturas sin escaño en la portada | R14 | `home page: seat-only results and no 'Última elección' eyebrow` |
| 7 — contraste 2.12:1 en la barra lateral | R2 | `app-shell: sidebar subtitle has no 60% opacity contrast` |
| 9 — «eyebrow» «Última elección» sobre el `h1` | R5 | `home page: seat-only results and no 'Última elección' eyebrow` |
| 10 — sombra en tarjetas en reposo | R1, R4 | `card: no resting shadow` |
| 10 — `h-screen` y `transition-all` (lint) | R2, R24 | `app-shell and button: svh viewport and named transitions` |
| 11 — micro-label en mayúsculas en el 404 | R16 | `not-found page: no uppercase tracking-widest micro-label` |
| 13 — `th` sin `scope="col"` | R7, R14 | `tables: every table header declares scope='col'` |
| 14 — objetivo táctil del menú móvil < 44×44 | R2 | `site-nav: the 'Abrir menú' trigger is at least 44x44` |
| R11 — guía de mayoría oculta bajo los puntos | R11 | `seat-hemicycle: the majority guide paints above the seat dots` |

La puerta T11 se re-ejecuta tras esta corrección; ningún `R<n>` ni `T<n>` queda
sin cobertura.

## Cierre de observaciones del reviewer (2026-12-04)

Origen: `progress/review_web_elections.md` §«Observaciones menores» (no
bloqueantes), cerradas por petición del usuario tras el veredicto APPROVED. No
hay puerta abierta ni cambio de API, DTO, SQL, esquema o dependencias.

| Observación | Requisito | Tarea | Test(s) |
| --- | --- | --- | --- |
| 1 — prosa desfasada en este archivo | — | T11 | Cabecera y esta sección corregidas (corrección de diseño GREEN, cierre de observaciones RED) |
| 2 — badge de tipo duplicado en el detalle | R7, R9 | T7 | `election detail: the type is shown once (no badge above the h1)` (sin `<Badge>` antes del `h1`; `h1` con `electionName`; subtítulo con fecha y tipo solo condicionado a `electionName`) (`web/tests/structure.test.ts`) |
| 3 — guía de mayoría legible | R11 | T7 | `seat-hemicycle: the majority guide sits outside the dots and labels its threshold` (`<line>` fuera del mapa `layout.dots.map`, rótulo con `majorityThreshold` calculado y sin `176` hardcodeado) (`web/tests/structure.test.ts`) |
| 7 — agrupar candidaturas sin escaño en el detalle | R14 | T5, T7 | `splitSeatlessParties keeps seat holders visible and groups the rest` (`withSeats`/`seatless` con orden y casos vacíos) (`web/tests/hemicycle.test.ts`); `national-results-table: seatless candidatures fold into 'Otras candidaturas'` (`<details>`/`<summary>` nativo, filas con escaño fuera del desplegable, texto y recuento) (`web/tests/structure.test.ts`) |
| 5 — ciclo solo de tipos `lib/` ↔ `app/api/` | R18, R24 | T3, T7 | `lib modules never import from app/api` (ningún módulo de `web/lib/` importa de `web/app/api/`) (`web/tests/structure.test.ts`) |

Contrato de la función pura nueva (en `web/lib/hemicycle.ts`):

```ts
export function splitSeatlessParties(
  standings: readonly NationalPartyStandingDto[],
): { withSeats: NationalPartyStandingDto[]; seatless: NationalPartyStandingDto[] };
```

Conserva el orden recibido, `withSeats` = `seats > 0` y `seatless` = `seats === 0`;
sin candidaturas ambos arrays están vacíos. El test estructural espera que
`national-results-table.tsx` la use con los nombres `withSeats` y `seatless`.

Ese ciclo quedó en GREEN (97 tests, 97 pass, 0 fail, 0 skip con `.env.local`).
Ver `progress/tests_web_elections.md` para el detalle literal y los SHA-256.

## Barras >3 % nacional (2026-12-04) — obsoleto por la enmienda 2026-12-04

El gráfico «Votos por candidatura», `selectNationalBarParties` y `voteBars` del
payload de series se retiran con la enmienda: los resultados nacionales se
muestran solo como tabla. Este ciclo y sus tests de barras dejan de aplicar; la
tabla mantiene todas las candidaturas con escaño visibles y el resto en «Otras
candidaturas».

## Escala de mini-barras de la tabla 0–50 % (2026-12-04)

Petición directa del usuario sobre R14: las **mini-barras de la tabla** de
resultados usan una escala adaptativa **0–50 %** (no `pct` sobre 100); si la
candidatura más votada supera el 50 %, el límite sube en pasos de 10
(51 → 60, 62 → 70, 71 → 80, 100 → 100). El gráfico de barras que compartía esta
escala se elimina con la enmienda 2026-12-04.

Funciones puras nuevas (en `web/lib/hemicycle.ts`):

```ts
export function computeVoteBarDomainMax(
  standings: readonly NationalPartyStandingDto[],
): number;

export function computeVoteBarWidthPct(
  pct: number | null,
  domainMax: number,
): number;
```

`computeVoteBarDomainMax` devuelve `50` si la lista está vacía, si todos los
`pct` son nulos o si el máximo es ≤ 50; en otro caso
`Math.ceil(maxPct / 10) * 10`. Ignora los `pct` nulos.
`computeVoteBarWidthPct` devuelve `0` con `pct` nulo o ≤ 0 y con
`domainMax <= 0`, y `Math.min(100, (pct / domainMax) * 100)` en otro caso.

Consumo esperado:

- `web/components/national-results-table.tsx`: `computeVoteBarDomainMax` con
  las `standings` completas de la tabla (incluidas las del desplegable) y el
  ancho de cada mini-barra con
  `computeVoteBarWidthPct(party.pct, domainMax)`; sin
  `Math.min(100, Math.max(0, pct))` sobre el `pct` del partido.

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R14 | T7 | `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50` (33.06→50, 50→50, 51→60, 62→70, 71→80, 100→100, lista vacía→50 y `pct` nulo ignorado) (`web/tests/hemicycle.test.ts`) |
| R14 | T7 | `computeVoteBarWidthPct scales the mini bars against the adaptive domain` (33.06/50→66.12, 62/70→88.57, 12.33/50→24.66, 100/100→100, 0/50→0, nulo/50→0, dominio 0→0) (`web/tests/hemicycle.test.ts`) |
| R14 | T7 | `national-results-table: mini bars use the adaptive 0-50% scale` (dominio con `computeVoteBarDomainMax(standings)`, ancho con `computeVoteBarWidthPct(…, domainMax)` y ausencia de `pct` crudo como ancho) (`web/tests/structure.test.ts`) |

RED inicial de este ciclo (incluido el entonces vigente gráfico de barras):
`cd web && pnpm test` → 106 tests, 101 pass, 5 fail, 0 skip, exit 1. Tras
implementarlo quedó **GREEN**: 106 tests, 106 pass, 0 fail, 0 skip;
`cd web && pnpm exec tsc --noEmit` sin errores. Ver
`progress/tests_web_elections.md` para el detalle literal y los SHA-256.

## Filas enlazadas (2026-12-04)

Petición directa del usuario sobre R7, sin cambio de spec: cada fila del índice
`/elecciones` debe ser clicable en **toda su superficie**, no solo el nombre y
la flecha. El contrato estructural exige un único enlace
`/elecciones/${…}` por fila dentro de `elections.map`, estirado con
`after:absolute after:inset-0` (o el equivalente explícito `absolute inset-0`)
sobre un `<TableRow>` con `relative`; la flecha final deja de ser un segundo
`<Link>` «Ver …» y pasa a icono decorativo `aria-hidden`; y la fila ofrece
feedback `hover:` y `focus-within`/`focus-visible`.

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R7 | T1 | `elecciones page: each row is one stretched link with hover and focus feedback` (`web/tests/structure.test.ts`) |

GREEN de este ciclo: su test pasa con la implementación del otro agente
(103 tests, 101 pass, 0 fail propios de este ciclo antes de añadir la cobertura
de la escala 0–50 %; 0 skips con `.env.local`). Ver
`progress/tests_web_elections.md` para el detalle literal y los SHA-256.

## Recorte ponytail (2026-12-04)

Petición directa del usuario (ponytail-review) antes de commitear: eliminar
duplicación sin cambiar comportamiento.

- `selectVoteBarParties` desaparece de `web/lib/hemicycle.ts` porque el filtro
  de escaños ya lo hace `splitSeatlessParties`; su test unitario se elimina.
- La portada (`web/app/page.tsx`) usa
  `splitSeatlessParties(standings).withSeats` en vez de
  `selectVoteBarParties(standings)`.
- `web/app/api/_lib/gold.ts` deja de re-exportar `NationalResult`/`NationalSeat`.
- `web/app/api/_lib/elections.ts` deja de re-exportar `TurnoutBreakdownDto`,
  `ElectionSummaryDto` y `NationalPartyStandingDto` (viven en `lib/dto.ts` /
  `lib/hemicycle.ts`).
- `handleGetElectionDetail` y `handleGetElectionSeries` comparten
  `loadElectionContext`, que concentra `parseElectionId`, `parseSeatMethod` y
  `getElectionById` una sola vez.

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R14 | T7 | `home page: seat-only results and no 'Última elección' eyebrow` (usa `splitSeatlessParties(standings)`/`withSeats`; `selectVoteBarParties` ausente de `app/page.tsx` y `lib/hemicycle.ts`) (`web/tests/structure.test.ts`) |
| R14 | T7 | `results tables keep every candidature and the detail page has no bar chart` (la portada agrupa con `splitSeatlessParties(standings)` y el detalle no monta barras) (`web/tests/structure.test.ts`) |
| R18, R24 | T5 | `BFF: DTOs are not re-exported and detail/series share loadElectionContext` (`gold.ts` sin re-export de `NationalResult`/`NationalSeat`; `elections.ts` sin re-export de los tres DTOs; un único `parseElectionId`/`parseSeatMethod`/`getElectionById`, dentro de `loadElectionContext`) (`web/tests/structure.test.ts`) |

RED de este ciclo: `cd web && pnpm test` → 106 tests, 103 pass, 3 fail, 0 skip,
exit 1; `cd web && pnpm exec tsc --noEmit` sin errores. Los 3 fallos son
exactamente las aserciones nuevas del recorte (portada con
`splitSeatlessParties`, la tabla >3 % y el test BFF de re-exports/helper). El
test eliminado no cuenta. Ver `progress/tests_web_elections.md` para el detalle
literal y los SHA-256.

## Layout sin barras (2026-12-04)

Enmienda directa del usuario sobre R9/R10/R14, sin editar `requirements.md`: se
elimina el gráfico de barras de `/elecciones/[id]`. El layout final es una
rejilla de 12 columnas en escritorio con el hemiciclo en 8 y la ficha compacta
en 4 (apilados en móvil), y debajo la tabla «Resultados nacionales» a ancho
completo. La ficha agrupa las ocho métricas en **una** `<Card>` con un `<dl>` de
2 columnas (`dt`/`dd`). `components/national-results-chart.tsx`,
`selectNationalBarParties` y `voteBars` del payload de series desaparecen; se
conservan `computeVoteBarDomainMax` y `computeVoteBarWidthPct` para las
mini-barras de la tabla.

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R9 | T7 | `election detail page: force-dynamic Server Component over the BFF services` (sin importar ni montar el gráfico de barras) (`web/tests/structure.test.ts`) |
| R10 | T7 | `election detail: compact single-card KPI grid with a 2-column dl` (una `<Card>`, `<dl>` con `grid-cols-2`, `dt`/`dd`, las 8 métricas y `tabular-nums`) (`web/tests/structure.test.ts`) |
| R9, R11 | T7 | `election detail: hemiciclo and ficha share a 12-column desktop row` (`lg:grid-cols-12` solo en escritorio, hemiciclo `lg:col-span-8`, ficha `lg:col-span-4`) (`web/tests/structure.test.ts`) |
| R9, R14 | T7 | `election detail: results table spans the full width below the hemiciclo row` (tabla debajo, sin columna parcial, sin barras); `election detail: unique 'Resultados nacionales' without the bar chart` (un solo título) (`web/tests/structure.test.ts`) |
| R14 | T7 | `results tables keep every candidature and the detail page has no bar chart` (tabla con `splitSeatlessParties`; `selectNationalBarParties` ausente de `lib/hemicycle.ts`) (`web/tests/structure.test.ts`) |
| R14, R15 | T7 | `national-results-table: shadcn Table, em-dash fallback and empty state`; `national-results-table: mini bars use the adaptive 0-50% scale` (se conservan sin cambios) (`web/tests/structure.test.ts`) |
| R14 | T7 | `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50`; `computeVoteBarWidthPct scales the mini bars against the adaptive domain` (se conservan para las mini-barras) (`web/tests/hemicycle.test.ts`) |
| R20 | T5 | `handleGetElectionSeries returns 200 with the seat and turnout payload` (claves exactas sin `voteBars`); `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (sin `voteBars`) (`web/tests/bff.test.ts`) |

Tests retirados en este ciclo: `national-results-chart: BarChart inside
ChartContainer with an empty state`,
`national-results-chart: tooltip formats votes in es-ES with a 'votos' suffix`,
`series voteBars use the >3% national helper` y los dos
`selectNationalBarParties …`. No se debilitó ninguna otra aserción: títulos
únicos, >3 %, escala de mini-barras, filas enlazadas y docs mantienen su
cobertura (los tests de >3 % del gráfico quedan obsoletos con la enmienda).

RED de este ciclo: `cd web && pnpm test` → 103 tests, 95 pass, 8 fail, 0 skip,
exit 1; `cd web && pnpm exec tsc --noEmit` sin errores. Los 8 fallos son
exactamente las aserciones nuevas de layout/compactación y la retirada de
`voteBars`. Ver `progress/tests_web_elections.md` para el detalle literal y los
SHA-256.
