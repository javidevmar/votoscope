# Tasks — `web_polls`

> Enmienda 2026-12-04: tras cerrar `T1`–`T2` (walking skeleton del listado y
> `GET /api/gold/polls`) y `T3` (RED pre-enmienda, con `T4` original cancelada),
> el usuario redefine el diseño visual para que **tanto el listado (`/sondeos`)
> como la ficha individual (`/sondeos/[id]`)** reutilicen componentes comunes
> con las pantallas de resultados electorales (`ScopeHeader` + `IndexTable` para
> `/elecciones` y `/sondeos`; `ElectionScopeView` + `SeatChart` con hemiciclo de
> escaños estimados por media de rangos + `ScopeSummaryCard` + `ResultsTable`
> con mini barras `0–50%` y rangos `min–max` para `/sondeos/[id]`), respaldado
> por `GET /api/gold/polls/[id]`. Las piezas pre-enmienda de `T3` sustituidas
> (`polls-table.tsx` y `partitionPollResults`) se reemplazan limpiamente en
> `T4`–`T5`; la ficha y el BFF de detalle entran en `T6`–`T7`; la documentación
> en `T8`–`T9` y la puerta final en `T10`.

> Enmienda 2026-12-05: por indicación del usuario, la atribución visible se
> simplifica (licencia CC BY-SA 4.0 con enlace + `Fuente: <source>`; sin página
> de origen ni bloque «Revisiones cargadas»/`oldid=`), manteniendo intacta la
> atribución del BFF para la API. Se añade `T11` como corrección final (RED de
> `test-generator`, GREEN de `implementer`); `T1`–`T10` se conservan tal cual.

> Enmienda 2026-12-05 (segunda): por indicación del usuario, el «Resumen del
> sondeo» de `/sondeos/[id]` pasa de 8 a **6 métricas** (sin `Elección` ni
> `Revisión`; `Fuente` sin el detalle `literal Wikipedia`), conservando
> `electionType`/`revisionId` en el DTO y el BFF. Se añade `T12` como corrección
> final (RED de `test-generator`, GREEN de `implementer`); `T1`–`T11` se
> conservan tal cual.

> Enmienda 2026-12-05 (tercera — auditoría de diseño P0): por aprobación del
> usuario tras [`progress/design_audit_web_polls.md`](../../progress/design_audit_web_polls.md),
> se corrigen los **3 P0** antes del commit (P1/P2 quedan fuera): P0-1 (`R28`,
> `ScopeSummaryCard` + `ElectionScopeView` en `xl`), P0-2 (`R29`, `IndexTable`
> con `hideBelow: "xl"`, flecha oculta bajo `sm`, `highlight` apilado en 2
> líneas en `/sondeos` y `PollsPagination` con `flex-wrap` e indicador compacto
> bajo `sm`) y P0-3 (`R30`, `ResultsTable` con `collapseSeatless?: boolean` en
> `false` para `/sondeos/[id]` y mayoría absoluta `176` solo en proyecciones
> completas `340–360` de `congress` y `null` sin guía/badge con aviso de
> proyección parcial en el resto, actualizado también en
> `PollDetailResponse.seatChart`), más la corrección del comentario obsoleto
> `web/lib/polls.ts:354`. Se añade `T13` (RED de `test-generator`, GREEN de
> `implementer`); `T1`–`T12` se conservan tal cual.

Checklist de la feature `id 25` de [`feature_list.json`](../../feature_list.json)
(epic `web-sections`). Cada slice vertical sigue el ciclo estricto
`test-generator` RED (tests + `specs/025_web_polls/tests.md` + contrato
persistente `progress/tests_web_polls.md`) → `leader` (handoff completo sin
resumir) → `implementer` mínimo a GREEN. El `implementer` nunca crea, edita ni
borra tests ni el contrato de handoff; `leader` marca las tareas RED del
`test-generator` desde la evidencia del handoff y el `implementer` marca solo
sus tareas de implementación GREEN.

- [x] T1 — **Walking skeleton (base histórica): lectura paginada de
      `gold.poll_flat`, endpoint `GET /api/gold/polls`, agrupación/atribución CC
      BY-SA y página `/sondeos` navegable (RED)**: `test-generator` creó
      `web/tests/polls.test.ts` y amplió `format.test.ts`,
      `gold_contract.test.ts`, `bff.test.ts` y `structure.test.ts` (enlace
      «Sondeos» en `site-nav.tsx`, `groupPollFlatRows`,
      `buildWikipediaRevisionUrl`, `buildPollAttribution`,
      `computePollsPagination`, `buildPollsHref`, `formatDateRange`,
      `formatSeatsRange`, 6 consultas de listado en `GOLD_SQL`,
      `handleListPolls` `200`/`500` y `PollsAttribution`).
      Verificación: RED ejecutado y registrado en `progress/tests_web_polls.md`.
      Covers: R1, R3, R4, R6, R7, R15, R16, R18, R19, R24, R25.

- [x] T2 — **Walking skeleton (base histórica): lectura paginada de
      `gold.poll_flat`, endpoint `GET /api/gold/polls`, agrupación/atribución CC
      BY-SA y página `/sondeos` navegable (GREEN)**: `implementer` añadió los
      DTOs de sondeos en `web/lib/dto.ts`, `formatDateRange` y
      `formatSeatsRange` en `web/lib/format.ts`, las funciones base en
      `web/lib/polls.ts`, las 6 consultas/servicios en `web/app/api/_lib/gold.ts`,
      parsers base en `web/app/api/_lib/params.ts`, `loadPollsData` y
      `handleListPolls` en `web/app/api/_lib/polls.ts`,
      `web/app/api/gold/polls/route.ts`, el enlace «Sondeos» en
      `web/components/site-nav.tsx`, `web/components/polls-attribution.tsx` y la
      base de `web/app/sondeos/page.tsx` (`polls-table.tsx` queda sustituido en
      T4–T5 por la enmienda).
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN (178 tests).
      Covers: R1, R3, R4, R6, R7, R15, R16, R18, R19, R24, R25.

- [x] T3 — **Filtros, paginación en URL, validación estricta y test live
      (RED pre-enmienda)**: `test-generator` amplió `web/tests/polls.test.ts`
      (`buildPaginationWindow`, `formatPaginationRange`, `buildPollsHref` y los
      tests pre-enmienda de `partitionPollResults` que se reemplazan en T4),
      `web/tests/bff.test.ts` (`parseOptionalPollSlug`, `parsePollPage`,
      `parsePollPageSize`, `parsePollsSearchParams`, validación defensiva
      `RangeError` en servicios `gold.ts`, matriz `400`/`200` de
      `GET /api/gold/polls`), `web/tests/structure.test.ts` (`polls-filters`,
      `polls-pagination`, `await searchParams` en `/sondeos`, más las aserciones
      pre-enmienda de `polls-table.tsx` reemplazadas en T4) y
      `web/tests/gold_live.test.ts` (comprobación live de los 6 servicios de
      listado). `T4` pre-enmienda se canceló por la enmienda del usuario.
      Verificación: RED ejecutado y registrado en `progress/tests_web_polls.md`.
      Covers: R3, R6, R7, R8, R17, R18, R19, R20, R25.

- [x] T4 — **Enmienda slice 1: componentes reutilizables comunes de listado
      (`ScopeHeader` + `IndexTable`), filtros en URL, paginación y validación
      defensiva en `/elecciones` y `/sondeos` (RED)**: `test-generator`
      actualiza la suite hermética sobre la base de T1–T3 para la enmienda del
      listado:
      (a) en `web/tests/polls.test.ts` retira los tests obsoletos de
      `partitionPollResults` (conservando todos los tests de agrupación,
      atribución, `buildPaginationWindow`, `formatPaginationRange` y
      `buildPollsHref`) y añade cobertura de `buildPollHref` (`/sondeos/<id>` y
      `RangeError` ante ids inválidos) y `selectPollHighlightParty` (primera
      fuerza por defecto, partido filtrado cuando coincide, fallback cuando el
      slug no existe y `null` ante lista vacía);
      (b) en `web/tests/bff.test.ts` conserva íntegra la suite de validadores,
      servicios defensivos y matriz `200`/`400`/`500` de `GET /api/gold/polls`;
      (c) en `web/tests/structure.test.ts`:
      - verifica que `components/scope-header.tsx` acepta `badges?` opcional y
        omite el contenedor de badges si está vacío;
      - añade tests de `components/index-table.tsx` como Server Component
        reutilizable (`<Card>`, `<Table>`, `scope="col"` en todas las
        `<TableHead>`, un único `<Link>` estirado por fila con
        `after:absolute after:inset-0`, `relative` + `hover:` + `focus-within:`,
        colapso móvil `hidden sm:table-cell`/`md:table-cell`/`lg:table-cell` +
        `mobileMeta` en `sm:hidden`, flecha decorativa `<ArrowRight
        aria-hidden>`, estado vacío en `<Card>` con `emptyAction` opcional y
        frontera BFF limpia);
      - actualiza las aserciones de `app/elecciones/page.tsx` para verificar que
        reutiliza `<ScopeHeader>` e `<IndexTable>` (conservando `getElections`,
        formato `es-ES`, colapso de `Fecha` con `hideBelow: "sm"` + `mobileMeta`
        y Audit 4 sin duplicar badge cuando `electionName` es nulo);
      - verifica que `components/polls-table.tsx` se elimina y que `lib/polls.ts`
        ya no exporta `PRIMARY_POLL_PARTIES_LIMIT` ni `partitionPollResults`;
      - verifica que `app/sondeos/page.tsx` espera `searchParams`, valida con
        `parsePollsSearchParams` antes de `loadPollsData`, monta `<ScopeHeader>`,
        `<PollsFilters>`, `<IndexTable>` (enlazando cada fila con
        `buildPollHref`, destacando el partido con `selectPollHighlightParty`,
        respetando `source`, `formatDateRange`, `formatSeatsRange`,
        `formatPercent`, `PARTY_FALLBACK_COLOR`, `tabular-nums`, colapso móvil y
        enlace de recuperación en `emptyAction`), `<PollsPagination>` y
        `<PollsAttribution>`;
      - conserva los tests de `components/polls-filters.tsx`,
        `components/polls-pagination.tsx`, `components/polls-attribution.tsx` y
        frontera BFF limpia (reemplazando `polls-table.tsx` por
        `index-table.tsx`).
      Refresca `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
      ejecuta RED y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por `index-table.tsx`,
      `buildPollHref`/`selectPollHighlightParty`, `polls-filters.tsx`,
      `polls-pagination.tsx`, `parsePollsSearchParams`, validación defensiva y
      refactor de `/elecciones` y `/sondeos`. Covers: R1, R2, R3, R4, R5, R6,
      R7, R8, R15, R17, R18, R19, R20, R24, R25.

- [x] T5 — **Enmienda slice 1: componentes reutilizables comunes de listado
      (`ScopeHeader` + `IndexTable`), filtros en URL, paginación y validación
      defensiva en `/elecciones` y `/sondeos` (GREEN)**: tras el handoff
      completo de `leader`, `implementer` reproduce RED e implementa el mínimo a
      GREEN:
      - en `web/lib/polls.ts` retira `PRIMARY_POLL_PARTIES_LIMIT` y añade
        `buildPaginationWindow`, `formatPaginationRange`, `buildPollHref` y
        `selectPollHighlightParty`;
      - en `web/app/api/_lib/params.ts` añade `parsePollsSearchParams`;
      - en `web/app/api/_lib/gold.ts` añade validación defensiva (`RangeError`
        antes de `queryRows`) en `getPollsCount`, `getPollsPageIds` y
        `getPollRowsByIds`;
      - en `web/components/scope-header.tsx` hace `badges` opcional;
      - crea `web/components/index-table.tsx` y elimina
        `web/components/polls-table.tsx`;
      - crea `web/components/polls-filters.tsx` y
        `web/components/polls-pagination.tsx`;
      - refactoriza `web/app/elecciones/page.tsx` para usar `ScopeHeader` e
        `IndexTable`;
      - actualiza `web/app/sondeos/page.tsx` con `await searchParams`,
        `parsePollsSearchParams` previo a `loadPollsData`, `ScopeHeader`,
        `PollsFilters`, `IndexTable`, `PollsPagination` y `PollsAttribution`.
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R1,
      R2, R3, R4, R5, R6, R7, R8, R15, R17, R18, R19, R20, R24, R25.

- [x] T6 — **Enmienda slice 2: ficha individual `/sondeos/[id]` con componentes
      compartidos (`ElectionScopeView`, `SeatChart` por media de rangos,
      `ScopeSummaryCard`, `ResultsTable` con mini barras) y BFF
      `GET /api/gold/polls/[id]` (RED)**: `test-generator` amplía la suite:
      (a) en `web/tests/polls.test.ts` añade tests herméticos de
      `computeEstimatedSeats` (`(null, null) → 0`, extremo único, iguales
      `133–133 → 133`, rango par `114–118 → 116`, rango impar `6–7 → 7` y
      `0–1 → 1`, `0–0 → 0`, negativos → `0`), `buildPollStandings` (orden
      `seats DESC, pct DESC NULLS LAST, seatsMax DESC, seatsMin DESC, partyName
      ASC`, `votes: null`, `seatsDisplay` preservando `114–118`/`133`/`0`/`"—"`),
      `buildPollSeatChartSummary` (`totalSeats`, `majorityThreshold`,
      `seatChartMode` `"circles"`/`"half-donut"`/`"empty"`, `hasRanges`),
      `formatPollBreadcrumbLabel` (con fechas y sin fechas) y
      `buildPollSummaryMetrics` (las 8 métricas exactas `Encuestadora`,
      `Fuente`, `Trabajo de campo`, `Muestra`, `Participación`, `Elección`,
      `Escaños estimados` y `Revisión`, con datos completos, con rangos y con
      nulos → `"—"` sin detalles engañosos);
      (b) en `web/tests/gold_contract.test.ts` actualiza `GOLD_SQL` a **20
      claves** añadiendo `poll_by_id` (`SQL_POLL_BY_ID`), verificando único
      `SELECT` de solo lectura sobre `gold.poll_flat`, `WHERE poll_id = $1`,
      todas las columnas del DTO y orden de partidos;
      (c) en `web/tests/bff.test.ts` actualiza `APPROVED_ROUTES` a **8 Route
      Handlers** añadiendo `app/api/gold/polls/[id]/route.ts`, verifica
      `parsePollId` (`"1"`, `"3492"`; rechaza `null`, `""`, `"0"`, `"01"`,
      `"-1"`, `"1.5"`, `"abc"`, entero inseguro), validación defensiva
      `RangeError` en `getPollRowsById`, contrato del Route Handler (`GET`,
      `force-dynamic`, `await params`, `no-store`, sin SQL/`pg`, invocación
      directa con `400` sin BD) y `handleGetPollDetail` con lector inyectado
      (`200` con `{ poll, seatChart, attribution }` incluyendo medias,
      `seatsDisplay`, `hasRanges`, caso `0` escaños → `seatChartMode: "empty"`,
      `400 { error: "invalid_poll_id" }` sin consultar lector,
      `404 { error: "poll_not_found" }`, `500 { error: "internal" }` enmascarado
      con log sin credenciales, todos con `Cache-Control: no-store`);
      (d) en `web/tests/structure.test.ts` actualiza `APPROVED_ROUTES` a 8,
      verifica `ScopeSummaryMetric` y `ScopePartyStandingDto` en `lib/dto.ts`,
      verifica las extensiones compatibles de `components/seat-chart.tsx`
      (`description?`, `seatsDisplay` en leyenda), `components/results-table.tsx`
      (`showVotes?`, `seatsColumnLabel?`, `seatsDisplay`, visibilidad directa
      cuando `withSeats.length === 0`, conservando mini barras `0–50%` y
      `<details>` «Otras candidaturas»), `components/election-scope-view.tsx`
      (`seatChartDescription`, `resultsShowVotes`, `resultsSeatsColumnLabel`),
      `components/polls-attribution.tsx` (`source?`), y verifica
      `app/sondeos/[id]/page.tsx` (Server Component `force-dynamic`, sin
      `<main>`, `await params`, `parsePollId` + `notFound()` antes de
      `loadPollDetail`, `notFound()` si falta, `<ElectionScopeView>` con
      `seatChartVariant="circles"`, `resultsShowVotes={false}`,
      `buildPollSeatChartSummary`, `buildPollSummaryMetrics`,
      `formatPollBreadcrumbLabel`, breadcrumbs `Sondeos` → `/sondeos`,
      `backHref="/sondeos"`, `<PollsAttribution>` y frontera BFF limpia);
      (e) en `web/tests/gold_live.test.ts` añade comprobación live (con `t.skip`
      sin BD/datos) de `getPollRowsById` para un sondeo existente y `[]` para
      `999_999_999`.
      Refresca `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
      ejecuta RED y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED por el BFF de detalle,
      los helpers de estimación/resumen, las extensiones de los componentes
      compartidos y `app/sondeos/[id]/page.tsx`. Covers: R9, R10, R11, R12, R13,
      R14, R15, R16, R17, R18, R21, R22, R23, R24, R25.

- [x] T7 — **Enmienda slice 2: ficha individual `/sondeos/[id]` con componentes
      compartidos y BFF `GET /api/gold/polls/[id]` (GREEN)**: tras el handoff
      completo de `leader`, `implementer` reproduce RED e implementa el mínimo a
      GREEN:
      - añade `ScopeSummaryMetric`, `ScopePartyStandingDto`,
        `PollSeatChartSummaryDto` y `PollDetailResponse` en `web/lib/dto.ts` (y
        re-exporta `ScopeSummaryMetric` en `web/lib/territory.ts`);
      - ensancha tipos en `web/lib/hemicycle.ts` para `ScopePartyStandingDto`;
      - añade `computeEstimatedSeats`, `buildPollStandings`,
        `buildPollSeatChartSummary`, `formatPollBreadcrumbLabel` y
        `buildPollSummaryMetrics` en `web/lib/polls.ts`;
      - añade `parsePollId` en `web/app/api/_lib/params.ts`;
      - añade `SQL_POLL_BY_ID` (`poll_by_id` en `GOLD_SQL`) y `getPollRowsById`
        en `web/app/api/_lib/gold.ts`;
      - añade `PollDetailReader`, `loadPollDetail` y `handleGetPollDetail` en
        `web/app/api/_lib/polls.ts` y crea `web/app/api/gold/polls/[id]/route.ts`;
      - extiende `web/components/seat-chart.tsx`,
        `web/components/results-table.tsx`,
        `web/components/election-scope-view.tsx`,
        `web/components/scope-summary-card.tsx` y
        `web/components/polls-attribution.tsx`;
      - crea `web/app/sondeos/[id]/page.tsx`.
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R9,
      R10, R11, R12, R13, R14, R15, R16, R17, R18, R21, R22, R23, R24, R25.

- [x] T8 — **Documentación y contrato `docs/db/gold.md`, `web/AGENTS.md` y
      `web/README.md` (RED)**: `test-generator` amplía `web/tests/docs.test.ts`
      comprobando:
      (a) `docs/db/gold.md` actualiza la fila `| Sondeos — tabla` (`/sondeos`,
      `poll_flat`, filtros, paginación en servidor, `source`/`revision_id`,
      `/api/gold/polls`) y añade la fila `| Sondeos — ficha` (`/sondeos/[id]`,
      `poll_flat`, `poll_id = $1`, hemiciclo de escaños estimados por media de
      rangos, atribución CC BY-SA y `/api/gold/polls/[id]`), conservando todas
      las filas previas;
      (b) `web/AGENTS.md` documenta `/sondeos`, `/sondeos/[id]`,
      `/api/gold/polls`, `/api/gold/polls/[id]`, `_lib/polls.ts`, `lib/polls.ts`,
      las 20 entradas de `GOLD_SQL`, los servicios de sondeos en `gold.ts`
      (incluido `getPollRowsById`), `parsePollId` y los validadores de sondeos
      en `params.ts`, los componentes compartidos (`index-table.tsx`,
      `scope-header.tsx`, `election-scope-view.tsx`, `seat-chart.tsx`,
      `results-table.tsx`, `scope-summary-card.tsx`), los auxiliares
      (`polls-filters`, `polls-pagination`, `polls-attribution`), el enlace
      «Sondeos» en `site-nav.tsx` y `polls.test.ts`, sin mencionar el retirado
      `polls-table`;
      (c) `web/README.md` lista `/sondeos`, `/sondeos/[id]`, `/api/gold/polls` y
      `/api/gold/polls/[id]` (listado y ficha compartidos, filtros, paginación
      en servidor, hemiciclo estimado y atribución CC BY-SA), sin mencionar
      `polls-table`.
      Actualiza `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
      ejecuta RED y entrega a `leader`.
      Verificación: `cd web && pnpm test` falla en RED en `docs.test.ts`.
      Covers: R26.

- [x] T9 — **Documentación y contrato `docs/db/gold.md`, `web/AGENTS.md` y
      `web/README.md` (GREEN)**: tras el handoff completo de `leader`,
      `implementer` reproduce RED y actualiza `docs/db/gold.md`, `web/AGENTS.md`
      y `web/README.md` sin tocar `web/package.json`, `ingestor/`, migraciones
      Alembic ni `docs/db/schema.drawio`.
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R26.

- [x] T10 — **Puerta final, build, smoke HTTP y trazabilidad**: `implementer`
      ejecuta `cd web && pnpm test`, `cd web && pnpm lint`,
      `cd web && pnpm exec tsc --noEmit` y `cd web && pnpm build` (sin requerir
      BD), realiza el smoke HTTP con `pnpm dev` contra Postgres local
      comprobando `/elecciones` (HTTP `200`, `IndexTable` + `ScopeHeader`),
      `/sondeos` (HTTP `200`, `IndexTable` + `ScopeHeader`, filas enlazadas a
      `/sondeos/[id]`, atribución CC BY-SA y `oldid=`), `/sondeos?pollster=40db`,
      `/sondeos?party=alianca-cat`, `/sondeos?page=2`,
      `/sondeos?page=abc&pollster=BAD!` (HTTP `200` con aviso), `/sondeos/<id>`
      de un sondeo con rangos (HTTP `200`, breadcrumb a `/sondeos`, hemiciclo
      SVG de escaños estimados por media de rangos, `ScopeSummaryCard` con 8
      métricas, `ResultsTable` con mini barras `0–50%` y rangos `min–max`
      preservados, atribución CC BY-SA + `oldid=`), `/sondeos/<id>` de un sondeo
      sin proyección de escaños (HTTP `200`, estado vacío en `SeatChart` y tabla
      visible con mini barras y `%`), HTTP `404` en `/sondeos/abc`, `/sondeos/0`
      y `/sondeos/999999999`, `GET /api/gold/polls` (`200` + `no-store` y los
      cuatro `400`) y `GET /api/gold/polls/[id]` (`200` con `seatChart` +
      `no-store`, `400` y `404`), ejecuta `./init.sh` en verde y registra
      comandos, salidas, SHAs de tests intactos frente al contrato y
      trazabilidad `R1`–`R26` en `progress/impl_web_polls.md`. `leader` valida
      antes de lanzar a `reviewer`.
      Verificación: `./init.sh` sale con código `0` y `pnpm build` termina en
      verde. Covers: R1–R26.

- [x] T11 — **Corrección final: atribución visible simplificada y docs
      (RED por `test-generator`, GREEN por `implementer`)**: `test-generator`
      actualiza la suite para R15/R27 y R26:
      (a) en `web/tests/structure.test.ts`, `polls-attribution` exige props solo
      `source?: string`, licencia `CC BY-SA 4.0` con enlace
      `creativecommons.org/licenses/by-sa/4.0/`, línea `Fuente: <source>` y
      ausencia de página de origen, «Revisiones cargadas», `revisión <id>`,
      `oldid=` y `buildWikipediaRevisionUrl`; `app/sondeos/page.tsx` monta
      `<PollsAttribution />` sin `attribution` ni `source` y
      `app/sondeos/[id]/page.tsx` monta
      `<PollsAttribution source={poll.source} />` (sin `attribution`);
      (b) en `web/tests/docs.test.ts`, `docs/db/gold.md` documenta las filas
      «Sondeos — tabla» y «Sondeos — ficha» con UI: licencia CC BY-SA y
      `Fuente: <source>`, API: `source`/`revision_id`, y `web/AGENTS.md`
      documenta `polls-attribution.tsx` con `source` y sin `oldid`/revisiones;
      `web/README.md` se revisa y conserva si ya cumple.
      Refresca `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
      ejecuta RED y entrega a `leader`. Tras el handoff completo, `implementer`
      reproduce RED, simplifica `web/components/polls-attribution.tsx` (props
      solo `source?`, licencia + `Fuente:`), actualiza `web/app/sondeos/page.tsx`
      y `web/app/sondeos/[id]/page.tsx`, corrige `docs/db/gold.md` y
      `web/AGENTS.md` y **no toca** el BFF ni los tests.
      Verificación: `cd web && pnpm test` falla en RED por la atribución y las
      docs; en GREEN `cd web && pnpm test && pnpm lint` y
      `cd web && pnpm exec tsc --noEmit` en `0`, con `/sondeos` mostrando
      CC BY-SA sin `oldid=` y `/sondeos/[id]` mostrando `Fuente:` sin
      revisiones. Covers: R15, R26, R27.

- [x] T12 — **Corrección final: «Resumen del sondeo» con 6 métricas (RED por
      `test-generator`, GREEN por `implementer`)**: `test-generator` actualiza la
      suite para R11/R26:
      (a) en `web/tests/polls.test.ts`, `buildPollSummaryMetrics` exige
      exactamente 6 métricas en orden `Encuestadora`, `Fuente` (sin `detail`),
      `Trabajo de campo`, `Muestra` (+ `entrevistas`), `Participación` (+
      `estimada`) y `Escaños estimados` (+ `media de rangos` si aplica), sin
      `Elección` ni `Revisión`, conservando los casos de nulos (`"—"` sin
      detalle) y de cero escaños;
      (b) en `web/tests/structure.test.ts`, retira o ajusta cualquier aserción o
      mensaje sobre las 8 métricas del detalle y conserva la comprobación de que
      `app/sondeos/[id]/page.tsx` pasa `buildPollSummaryMetrics`/
      `summaryMetrics` (la tarjeta compartida no cambia);
      (c) en `web/tests/docs.test.ts`, la fila «Sondeos — ficha» de
      `docs/db/gold.md` y `web/README.md` documentan «6 métricas» del sondeo
      (la fila de elecciones y `web/AGENTS.md` conservan las 8 métricas de
      participación y votos de la feature 24).
      Refresca `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
      ejecuta RED y entrega a `leader`. Tras el handoff completo, `implementer`
      reproduce RED y recorta `buildPollSummaryMetrics` en `web/lib/polls.ts` a
      las 6 métricas (Fuente sin detalle; sin Elección/Revisión), actualiza
      `docs/db/gold.md` y `web/README.md` («6 métricas») y **no toca** el BFF,
      los DTOs (`electionType`/`revisionId` se conservan), `web/AGENTS.md` ni
      los tests.
      Verificación: `cd web && pnpm test` falla en RED en `polls.test.ts` y
      `docs.test.ts`; en GREEN `cd web && pnpm test && pnpm lint` y
      `cd web && pnpm exec tsc --noEmit` en `0`, con `/sondeos/[id]` mostrando
      solo Encuestadora, Fuente (sin detalle), Trabajo de campo, Muestra,
      Participación y Escaños estimados. Covers: R11, R26.

- [x] T13 — **Corrección final P0 de auditoría de diseño y veracidad de datos
      (RED por `test-generator`, GREEN por `implementer`)**:
      - **RED (`test-generator`)**: amplía y actualiza la suite hermética para
        `R28`–`R30` (y las 4 aserciones previas cuyo contrato cambia):
        (a) en `web/tests/structure.test.ts`:
        - `scope-summary-card`: exige `content-start`, `gap-y-5`, ausencia de
          `content-between`, `min-w-0` en el `<div>` de cada métrica y
          `break-words` + `[overflow-wrap:anywhere]` en `<dd>` (conservando
          `<Card>` único, `grid-cols-2`, `<dt>`, `<dd>` y `tabular-nums`);
        - `election-scope-view`: actualiza el test de rejilla 12 columnas de
          `lg:grid-cols-12`/`lg:col-span-8`/`lg:col-span-4` a
          `xl:grid-cols-12`/`xl:col-span-8`/`xl:col-span-4` (prohibiendo
          `lg:grid-cols-12` y `grid-cols-12` sin prefijo) y comprueba el reenvío
          de `seatChartMajorityThreshold` → `majorityThreshold={seatChartMajorityThreshold}`
          y `resultsCollapseSeatless` → `collapseSeatless={resultsCollapseSeatless}`;
        - `index-table` y `mobile tables`: exige `hidden xl:table-cell` en
          `HIDE_BELOW_CLASS` (`hideBelow` admite `"xl"`), `hidden sm:table-cell`
          en el `<TableHead>` y `<TableCell>` de la flecha `<ArrowRight>`
          (conservando `scope="col"` en el 100 % de `<TableHead>` y `max-sm:pr-6`
          en la última columna de datos) y `break-words` +
          `[overflow-wrap:anywhere]` en `row.subtitle`;
        - `sondeos page`: actualiza las columnas `sample` y `turnout` para
          exigir `hideBelow: "xl"` (manteniendo `fieldwork` en `hideBelow: "sm"`,
          sin `hideBelow: "md"` ni `hideBelow: "lg"`) y comprueba el apilado en
          dos líneas bajo `sm` de la celda `highlight` (`flex-col` +
          `sm:flex-row`);
        - `polls-pagination`: exige `flex-wrap` en `<nav>`, `hidden` + `sm:flex`
          en `<ul>` y un indicador compacto `sm:hidden` con `Página` y
          `pagination.page`/`pagination.totalPages`;
        - `results-table`: exige prop `collapseSeatless?: boolean` con defecto
          `collapseSeatless = true`, renderizado directo de `standings` cuando
          `!collapseSeatless || withSeats.length === 0` y `<details>` condicionado
          a `collapseSeatless` (conservando `withSeats.map` antes de `<details`
          y `seatless.map` dentro de `<details>`);
        - `seat-chart`: exige prop `majorityThreshold?: number | null`, fallback
          a `layout.majorityThreshold` cuando es `undefined`, llamada a
          `computeMajorityGuide(layout.totalSeats, majorityThreshold)` y badge/
          etiqueta condicionados a `majorityThreshold` (conservando la
          prohibición de hardcodear `176` en `seat-chart.tsx`);
        - `sondeos detail page`: exige `buildPollSeatChartSummary(poll.results,
          poll.electionType)`, `seatChartMajorityThreshold={seatSummary.majorityThreshold}`,
          `seatChartDescription={formatPollSeatChartDescription(seatSummary)}` y
          `resultsCollapseSeatless={false}`;
        (b) en `web/tests/polls.test.ts`:
        - añade tests de `computePollMajorityThreshold` (`0`, `15`, `220`,
          `251`, `268`, `339` → `null`; `340`, `350`, `360` → `176`; `361`,
          `364` → `null`; `350` con `electionType !== "congress"` → `null`);
        - actualiza `buildPollSeatChartSummary` (`268` y `15` →
          `majorityThreshold: null`, nunca `135`/`8`) y añade casos de `220` →
          `null` (nunca `111`), `340`/`350`/`360` (con rangos) → `176` (nunca
          `181`), `364` → `null` y otro `electionType` → `null`;
        - añade tests de `formatPollSeatChartDescription` (completa con rangos,
          completa sin rangos, parcial `< 340` mencionando `Proyección parcial`
          y omisión de mayoría absoluta, fuera de rango `> 360` mencionando
          omisión de mayoría absoluta, y `0` escaños);
        (c) en `web/tests/hemicycle.test.ts`:
        - añade tests de `computeMajorityGuide(totalSeats, majorityThreshold?)`:
          `(360, 176)` y `(340, 176)` caen entre el escaño `176` y el `177`;
          `(220, null)`, `(220, 0)`, `(220, -1)`, `(220, 220)` y `(220, 176.5)`
          devuelven `null`; el caso sin segundo argumento `(350)` conserva su
          comportamiento;
        (d) en `web/tests/bff.test.ts`:
        - actualiza `handleGetPollDetail` sobre `POLL_DETAIL_ROWS` (`251`
          escaños) para exigir `majorityThreshold: null` (en lugar de `126`) y
          añade casos para un sondeo `congress` completo con rangos (`360`
          escaños → `majorityThreshold: 176`, nunca `181`), un sondeo exacto
          (`350` → `176`), un sondeo inflado (`364` → `null`) y uno no-`congress`
          (`350` → `null`).
        Refresca `specs/025_web_polls/tests.md` y `progress/tests_web_polls.md`,
        ejecuta RED y entrega a `leader`.
      - **GREEN (`implementer`)**: tras el handoff completo de `leader`,
        reproduce RED e implementa el mínimo a GREEN sin tocar tests, docs ni
        rutas/SQL del BFF:
        - `web/components/scope-summary-card.tsx`: `<dl className="grid grid-cols-2 content-start gap-x-4 gap-y-5">`,
          `min-w-0` en cada `<div>` y `break-words [overflow-wrap:anywhere]` en
          `<dd>`;
        - `web/components/election-scope-view.tsx`: `xl:grid-cols-12`,
          `xl:col-span-8`, `xl:col-span-4`, props opcionales
          `seatChartMajorityThreshold` y `resultsCollapseSeatless` reenviadas a
          `SeatChart` y `ResultsTable`;
        - `web/components/index-table.tsx`: `hideBelow` incluye `"xl"`
          (`hidden xl:table-cell`), flecha en `hidden sm:table-cell` (cabecera y
          celda), `max-sm:pr-6` en la última columna de datos, `min-w-0` en el
          `<Link>` y `break-words [overflow-wrap:anywhere]` en `row.subtitle`;
        - `web/app/sondeos/page.tsx`: `sample` y `turnout` con `hideBelow: "xl"`
          y celda `highlight` apilada en 2 líneas bajo `sm` (`flex-col items-end
          gap-0.5 sm:flex-row sm:items-center sm:justify-end sm:gap-2`);
        - `web/components/polls-pagination.tsx`: `flex-wrap` en `<nav>`,
          indicador compacto `sm:hidden` («Página X de Y») y `<ul>` en
          `hidden sm:flex`;
        - `web/components/results-table.tsx`: prop `collapseSeatless?: boolean`
          (defecto `true`), `!collapseSeatless || withSeats.length === 0` en el
          `<TableBody>` principal y `collapseSeatless && withSeats.length > 0 &&
          seatless.length > 0` en `<details>`;
        - `web/lib/hemicycle.ts`: parámetro opcional `majorityThreshold?: number
          | null` en `computeMajorityGuide`;
        - `web/components/seat-chart.tsx`: prop opcional `majorityThreshold?:
          number | null` (fallback `layout.majorityThreshold`), pasada a
          `computeMajorityGuide` y usada en `<Badge>` y `<text>` (sin hardcodear
          `176`);
        - `web/lib/polls.ts`: añade `CONGRESS_TOTAL_SEATS`,
          `CONGRESS_MAJORITY_THRESHOLD`, `CONGRESS_COMPLETE_SEATS_MIN`,
          `CONGRESS_COMPLETE_SEATS_MAX`, `computePollMajorityThreshold`,
          `formatPollSeatChartDescription`, actualiza `buildPollSeatChartSummary`
          para usar `computePollMajorityThreshold(totalSeats, electionType)`
          (retirando el import sin uso de `computeMajorityThreshold`) y corrige
          el comentario obsoleto de la línea 354 («The eight metrics…» → «The
          six metrics…»);
        - `web/app/api/_lib/polls.ts`: `loadPollDetail` pasa `poll.electionType`
          a `buildPollSeatChartSummary(poll.results, poll.electionType)`;
        - `web/app/sondeos/[id]/page.tsx`: pasa `poll.electionType` a
          `buildPollSeatChartSummary`, `seatChartMajorityThreshold={seatSummary.majorityThreshold}`,
          `seatChartDescription={formatPollSeatChartDescription(seatSummary)}` y
          `resultsCollapseSeatless={false}`.
      - **Verificación**: en RED `cd web && pnpm test` falla únicamente por los
        comportamientos P0 ausentes (`AssertionError`); en GREEN `cd web && pnpm
        test && pnpm lint && pnpm exec tsc --noEmit && pnpm build` y `./init.sh`
        terminan con código `0`, y el smoke sobre `pnpm dev` (registrado en
        `progress/impl_web_polls.md`) verifica: (1) ficha completa con rangos
        (p. ej. `360` escaños) muestra `Mayoría absoluta: 176` (nunca `181`) y
        `GET /api/gold/polls/<id>` devuelve `"majorityThreshold":176`; (2) ficha
        parcial con partido sin escaños (p. ej. `220` escaños con PP a `33,10 %`)
        muestra `Proyección parcial`, omite `Mayoría absoluta` y `<details>`
        «Otras candidaturas» (PP visible en tabla principal) y el API devuelve
        `"majorityThreshold":null`; (3) viewports reales `1440 px`, `1024 px` y
        `390 px` en `/sondeos`, `/sondeos?page=12`, `/sondeos/[id]`,
        `/elecciones` y `/elecciones/[id]` sin scroll horizontal
        (`scrollWidth <= clientWidth`), sin desbordamiento de `Fuente` ni
        colisiones en `ScopeSummaryCard`.
      Covers: R11, R12, R14, R21, R25, R28, R29, R30.
