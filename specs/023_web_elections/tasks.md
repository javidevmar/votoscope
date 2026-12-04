# Tasks — `web_elections`

Checklist de la feature `id 23` de [`feature_list.json`](../../feature_list.json)
(epic `web-sections`). Cada slice vertical sigue el ciclo estricto
`test-generator` RED (tests + `specs/023_web_elections/tests.md` + contrato
persistente `progress/tests_web_elections.md`) → `leader` (handoff completo sin
resumir) → `implementer` mínimo a GREEN. El `implementer` nunca crea, edita ni
borra tests ni el contrato de handoff; `leader` marca las tareas RED del
`test-generator` desde la evidencia del handoff y el `implementer` marca solo
sus tareas de implementación GREEN.

- [x] T1 — **Walking skeleton: índice `/elecciones` de extremo a extremo (RED)**:
      `test-generator` actualiza `web/tests/gold_contract.test.ts`
      (`SQL_ELECTIONS` en `GOLD_SQL` como único `SELECT` de solo lectura sobre
      `gold.election_summary` con `ORDER BY election_date DESC`),
      `web/tests/bff.test.ts` (`app/api/gold/elections/route.ts` exporta `GET` y
      `force-dynamic`, responde `Cache-Control: no-store`, sin SQL ni `pg`; y
      `handleListElections` con lector inyectado cubre `200 { elections }` con
      fecha ISO `"YYYY-MM-DD"`, `500 { error: "internal" }` sin fugas y
      `Cache-Control: no-store`), `web/tests/structure.test.ts`
      (`app/elecciones/page.tsx` como Server Component `force-dynamic` sin
      `"use client"` invocando `getElections`, enlazando a `/elecciones/`,
      renderizando estado vacío y respetando la frontera BFF), y crea
      `web/tests/format.test.ts` (`PARTY_FALLBACK_COLOR`, `formatInteger`,
      `formatPercent` en `es-ES` con `null` → `"—"`, `toIsoDateString`,
      `formatDate` sin deriva horaria, `formatElectionType`). Ejecuta RED,
      escribe `specs/023_web_elections/tests.md` y
      `progress/tests_web_elections.md`, y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por comportamiento
      ausente. Covers: R6, R7, R8, R17, R18, R19, R23, R24.

- [x] T2 — **Walking skeleton: índice `/elecciones` de extremo a extremo
      (GREEN)**: tras el handoff completo de `leader`, `implementer` reproduce
      RED e implementa el mínimo para GREEN: `SQL_ELECTIONS`, `mapElectionRow` y
      `getElections()` en `web/app/api/_lib/gold.ts`, `NO_STORE_HEADERS`,
      `toElectionSummaryDto` y `handleListElections` en
      `web/app/api/_lib/elections.ts`, `web/app/api/gold/elections/route.ts`,
      `web/lib/format.ts` y `web/app/elecciones/page.tsx` (listado completo por
      fecha descendente con tipo, fecha, nombre con fallback, participación con
      fallback `"—"`, enlace a `/elecciones/[id]` y estado vacío).
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN para T1.
      Covers: R6, R7, R8, R17, R18, R19, R23, R24.

- [x] T3 — **Layout común de Stitch, tokens, `Inter`, `shadcn/ui` y dependencias
      de gráficos (RED)**: `test-generator` amplía `web/tests/structure.test.ts`
      verificando: `recharts` (`^3`) y `react-is` (`^19`) en `web/package.json`
      (sin librerías de gráficos no aprobadas), componentes `shadcn/ui`
      `badge.tsx`, `table.tsx`, `separator.tsx`, `sheet.tsx` y `chart.tsx` en
      `web/components/ui/`, fuente `Inter` de `next/font/google` en
      `web/app/layout.tsx`, tokens hex de Stitch en `web/app/globals.css`
      (`#00447c`, `#f8fafc`, `#f1f5f9`, `#0f172a`, `#475569`, `#94a3b8`,
      `#e2e8f0`, `#10b981`, `#ef4444`), `web/components/app-shell.tsx` y
      `web/components/site-nav.tsx` (sidebar desktop, cabecera/drawer móvil con
      `Sheet`, único `<main>`, enlaces activos `/` y `/elecciones`, pie con
      atribución a `infoelectoral.interior.gob.es` y `CC BY-SA` sin mencionar
      `Junta Electoral Central`), y `web/app/page.tsx` (`force-dynamic`, Server
      Component dentro del layout común con enlace a `/elecciones` y a
      `/elecciones/[id]`, frontera BFF intacta). Actualiza `tests.md` y
      `progress/tests_web_elections.md`, ejecuta RED y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por piezas de layout/UI
      pendientes. Covers: R1, R2, R3, R4, R5, R18, R24.

- [x] T4 — **Layout común de Stitch, tokens, `Inter`, `shadcn/ui` y dependencias
      de gráficos (GREEN)**: tras el handoff de `leader`, `implementer`
      reproduce RED, instala las dependencias aprobadas y los componentes
      `shadcn/ui` (`pnpm dlx shadcn@latest add badge table separator sheet
      chart` y `pnpm add react-is@^19`), aplica los tokens de Stitch en
      `web/app/globals.css`, sustituye `Geist` por `Inter` en
      `web/app/layout.tsx`, crea `web/components/site-nav.tsx` y
      `web/components/app-shell.tsx`, y adapta `web/app/page.tsx` y
      `web/app/elecciones/page.tsx` al sistema visual de Stitch con `Table`/
      `Badge`/`Card` hasta poner T3 en GREEN.
      Verificación: `cd web && pnpm test && pnpm lint`. Covers: R1, R2, R3, R4,
      R5, R18, R24.

- [x] T5 — **BFF de detalle y series + lógica pura de hemiciclo, escaños y
      métricas (RED)**: `test-generator` amplía:
      (a) `web/tests/gold_contract.test.ts` (`GOLD_SQL` con las 5 claves
      `latest_election`, `elections`, `election_by_id`, `national_results`,
      `national_seats`; `SQL_ELECTION_BY_ID` con `WHERE election_id = $1`;
      `SQL_NATIONAL_SEATS` sobre `gold.election_seat` con `SUM(seats)`,
      `election_id = $1`, `method = $2` y `GROUP BY party_id`),
      (b) `web/tests/bff.test.ts` (`parseSeatMethod`, los 5 Route Handlers,
      invocación directa a `GET /api/gold/elections/[id]` y
      `GET /api/gold/elections/[id]/series` verificando `400` + `no-store` sin
      BD para `id` o `method` inválidos, y `handleGetElectionDetail` /
      `handleGetElectionSeries` con lectores inyectados cubriendo `200`, `400`,
      `404` sin invocar `getNationalResults`/`getNationalSeats`, `500`
      enmascarado con log sin credenciales y `Cache-Control: no-store`),
      (c) crea `web/tests/hemicycle.test.ts` (`HEMICYCLE_DOT_THRESHOLD === 25`,
      `selectSeatChartMode` para `0`/`1`/`24`/`25`/`350`,
      `computeMajorityThreshold`, `buildHemicycleDots` para `25`, `37` y `350`
      escaños con coordenadas dentro del viewBox, conteo exacto por partido y
      fallback de color, `mergeNationalResultsWithSeats` ordenado por
      `seats DESC, votes DESC, partyName ASC` incluso con lista de escaños
      vacía, `selectVoteBarParties`, y `computeTurnoutBreakdown` con abstención
      y `turnoutPct === null`),
      (d) amplía `web/tests/gold_live.test.ts` (live con `t.skip`:
      `getElections()` descendente, `getElectionById()` existente/inexistente y
      `getNationalSeats()` sumando `350` para el Congreso).
      Actualiza `tests.md` y `progress/tests_web_elections.md`, ejecuta RED y
      entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por servicios/lógica
      ausentes. Covers: R10, R11, R12, R13, R14, R17, R20, R21, R22, R23, R24.

- [x] T6 — **BFF de detalle y series + lógica pura de hemiciclo, escaños y
      métricas (GREEN)**: tras el handoff de `leader`, `implementer` reproduce
      RED e implementa `parseSeatMethod` en `web/app/api/_lib/params.ts`,
      `DEFAULT_SEAT_METHOD`, `SQL_ELECTION_BY_ID`, `SQL_NATIONAL_SEATS`,
      `NationalSeat`, `getElectionById` y `getNationalSeats` en
      `web/app/api/_lib/gold.ts`, `web/lib/hemicycle.ts`,
      `handleGetElectionDetail` y `handleGetElectionSeries` en
      `web/app/api/_lib/elections.ts`, `web/app/api/gold/elections/[id]/route.ts`
      y `web/app/api/gold/elections/[id]/series/route.ts` hasta poner T5 en
      GREEN.
      Verificación: `cd web && pnpm test && pnpm lint`. Covers: R10, R11, R12,
      R13, R14, R17, R20, R21, R22, R23, R24.

- [x] T7 — **Ficha `/elecciones/[id]` (hemiciclo, barras, tabla, métricas) y
      404 (RED)**: `test-generator` amplía `web/tests/structure.test.ts`
      verificando: el inventario exacto de los 5 `route.ts` bajo `app/api/gold/`,
      `web/app/elecciones/[id]/page.tsx` (`force-dynamic`, Server Component sin
      `"use client"`, valida `id` con `parseElectionId`, consulta
      `getElectionById`, `getNationalResults` y `getNationalSeats`, invoca
      `notFound()`, renderiza métricas de resumen y participación/abstención,
      `SeatHemicycle`, `NationalResultsBarChart` y `NationalResultsTable`),
      `web/components/seat-hemicycle.tsx` (usa `buildHemicycleDots` y
      `selectSeatChartMode`, dibuja `<circle>` para `>= 25`, `PieChart` con
      `startAngle={180}` y `endAngle={0}` en `ChartContainer` para `< 25` y
      estado vacío para `0`), `web/components/national-results-chart.tsx`
      (`BarChart` en `ChartContainer` y estado vacío),
      `web/components/national-results-table.tsx` (`Table` de `shadcn/ui`,
      estado vacío y fallback `"—"`), `web/app/not-found.tsx`, y frontera BFF
      limpia en todos los archivos nuevos. Actualiza `tests.md` y
      `progress/tests_web_elections.md`, ejecuta RED y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por componentes/página
      ausentes. Covers: R9, R10, R11, R12, R13, R14, R15, R16, R18, R24.

- [x] T8 — **Ficha `/elecciones/[id]` (hemiciclo, barras, tabla, métricas) y
      404 (GREEN)**: tras el handoff de `leader`, `implementer` reproduce RED y
      crea `web/components/seat-hemicycle.tsx`,
      `web/components/national-results-chart.tsx`,
      `web/components/national-results-table.tsx`,
      `web/app/elecciones/[id]/page.tsx` y `web/app/not-found.tsx` (y reutiliza
      `NationalResultsTable` en `web/app/page.tsx` para evitar duplicación)
      hasta poner T7 en GREEN.
      Verificación: `cd web && pnpm test && pnpm lint`. Covers: R9, R10, R11,
      R12, R13, R14, R15, R16, R18, R24.

- [x] T9 — **Documentación (`web/AGENTS.md`, `docs/db/gold.md`,
      `.agents/conventions.md`, `web/README.md`) (RED)**: `test-generator`
      amplía `web/tests/docs.test.ts` comprobando:
      (a) `web/AGENTS.md` documenta Stitch/`Inter`, `recharts`, `react-is`,
      componentes `shadcn/ui` (`badge`, `table`, `separator`, `sheet`, `chart`),
      `/elecciones`, `/elecciones/[id]`, `/api/gold/elections`,
      `/api/gold/elections/[id]`, `/api/gold/elections/[id]/series`,
      `getElections`, `getElectionById`, `getNationalSeats`, `lib/format.ts` y
      `lib/hemicycle.ts`;
      (b) `docs/db/gold.md` añade `/elecciones` y `/elecciones/[id]` (incluyendo
      `election_seat`) en `Contrato gold ↔ front`;
      (c) `.agents/conventions.md` incluye `recharts` y `react-is` en las
      dependencias web aprobadas;
      (d) `web/README.md` refleja las nuevas rutas y endpoints BFF.
      Actualiza `tests.md` y `progress/tests_web_elections.md`, ejecuta RED y
      entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED en `docs.test.ts`.
      Covers: R25.

- [x] T10 — **Documentación (`web/AGENTS.md`, `docs/db/gold.md`,
      `.agents/conventions.md`, `web/README.md`) (GREEN)**: tras el handoff de
      `leader`, `implementer` reproduce RED y actualiza `web/AGENTS.md`,
      `docs/db/gold.md`, `.agents/conventions.md` y `web/README.md` (sin tocar
      `docs/db/schema.drawio` ni migraciones al no existir cambios de esquema)
      hasta poner T9 en GREEN.
      Verificación: `cd web && pnpm test && pnpm lint`. Covers: R25.

- [x] T11 — **Puerta final, build, smoke HTTP y trazabilidad**: `implementer`
      ejecuta `cd web && pnpm test`, `cd web && pnpm lint`, `cd web && pnpm
      build` (sin requerir BD), ejecuta el smoke HTTP con `pnpm dev` contra
      Postgres local comprobando `/` (enlace a `/elecciones`), `/elecciones`
      (listado descendente con enlaces), `/elecciones/<id_2023>` (resumen,
      participación/abstención, hemiciclo 350 escaños, barras y tabla ordenada
      PP 137 → PSOE 121 → VOX 33 → Sumar 31), `/elecciones/999999999` y
      `/elecciones/abc` (`404`), `GET /api/gold/elections` (`200` + `no-store`),
      `GET /api/gold/elections/<id_2023>` (`200` + `no-store`),
      `GET /api/gold/elections/<id_2023>/series` (`200` + `no-store`,
      `seatChartMode: "circles"`), `GET /api/gold/elections/abc` y
      `?method=BAD!` (`400` + `no-store`), `GET /api/gold/elections/999999999`
      (`404` + `no-store`), ejecuta `./init.sh` en verde y registra comandos,
      salidas, SHA de tests intactos frente al contrato y trazabilidad
      `R1`–`R25` en `progress/impl_web_elections.md`. `leader` valida antes de
      lanzar a `reviewer`.
      Verificación: `./init.sh` sale con código `0` y `pnpm build` termina en
      verde. Covers: R1–R25.
