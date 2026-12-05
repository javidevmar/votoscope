# Implementación — feature 25 `web_polls` (ciclo T5, slice 1 GREEN)

- **Rama:** `feature/web-polls` (checkout en
  `/Users/javier/Developer/1poller`), HEAD `68d5017`, working tree
  intencionadamente sucio con T1–T4 (tests y producción parcial) sin commits
  nuevos. No autorizada ninguna operación de rama/PR en este ciclo; no se
  cambia, recrea, resetea ni stashea la rama.
- **Remoto:** `origin` (`git@github.com:javidevmar/votoscope.git`), sin
  operaciones de red. Predecesores 23/24 `done` según el leader; no se asume
  nada de ancestría para merge.
- **Feature:** `id 25` `web_polls`, epic `web-sections`, estado `in_progress`;
  spec enmendada (2026-12-04) aprobada por el humano.
- **Alcance de este ciclo:** solo `T5` (slice 1 GREEN): componentes comunes de
  listado (`ScopeHeader` + `IndexTable`), filtros en URL, paginación y
  validación defensiva en `/elecciones` y `/sondeos`. **No** T6/T7 (ficha,
  BFF de detalle, `SQL_POLL_BY_ID`), **no** T8/T9 (docs), **no** T10 (build,
  smoke, `./init.sh`).

## Handoff y SHAs

Contrato íntegro leído en `progress/tests_web_polls.md`:

- `progress/tests_web_polls.md` — SHA-256
  `0d7b6b3024700d4d5f41b4c505554deb4c9d781f31566930d753be6abb0b1745`
- `specs/025_web_polls/tests.md` — SHA-256
  `c6f968f10469db316555018c1681ac0aafcc5cc7fc7d0baed989e3bfcce07416`
  (12756 bytes, coincide con el contrato)

Baseline por fichero de test (verificado al inicio y al final, contra el
contrato — no contra HEAD):

| Path | SHA-256 |
| --- | --- |
| `web/tests/bff.test.ts` | `2a8505ea07db0b1a025ffd139e011d3e4358cd8f5a69b86c688c33aef5a8d8f0` |
| `web/tests/docs.test.ts` | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` |
| `web/tests/gold_contract.test.ts` | `29f5da340abbdf1b66ed47fc7b0cecb6e30fb74f3c81d1ffb5c17ec969a1ee2b` |
| `web/tests/gold_live.test.ts` | `a235658e2459f0d4c47d1e57ef9f9ccbddca21a2cdeb250dd7e9d404ece00d5d` |
| `web/tests/hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/polls.test.ts` | `8ddf6141d71651dc46f4891252739c778b9126dcc2b1d0b59590b08165734477` |
| `web/tests/structure.test.ts` | `acff492acae41383c6ff4000652d76fb960f2bb39940bfd8d37786b29845001e` |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

Inventario: 10 `.test.ts`, sin fixtures/snapshots/assets. Ningún test se ha
creado, modificado ni borrado en este ciclo.

## RED reproducido (antes de editar producción)

```sh
cd web && pnpm test   # exit 1
ℹ tests 197
ℹ pass 178
ℹ fail 19
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t5-red.txt`.

Los 19 fallos son `AssertionError` de comportamiento/fichero/función ausente;
cero `ERR_MODULE_NOT_FOUND`, `ENOENT`, `SyntaxError`, `TypeError` o
`ReferenceError`:

- `polls.test.ts` (4): `buildPaginationWindow`, `formatPaginationRange`,
  `buildPollHref`, `selectPollHighlightParty`.
- `bff.test.ts` (2): `parsePollsSearchParams` y validación defensiva
  `RangeError` de `getPollsCount`/`getPollsPageIds`/`getPollRowsByIds`.
- `structure.test.ts` (13): `/elecciones` con `ScopeHeader`/`IndexTable`,
  `index-table` (×2), `scope-header` con badges opcionales, colapso móvil,
  `scope='col'`, Audit 4, retirada de `polls-table`, `/sondeos` (×2),
  `polls-filters` y `polls-pagination`.

Coincide exactamente con `## RED real de este ciclo` del contrato.

## GREEN (implementación mínima T5)

Los 8 cambios de producción del contrato `## Fallos esperados para el
implementer (T5)`:

1. `web/lib/polls.ts`: retirados `PRIMARY_POLL_PARTIES_LIMIT` y
   `partitionPollResults` (ya no existía); añadidos `buildPaginationWindow`,
   `formatPaginationRange`, `buildPollHref` y `selectPollHighlightParty`.
2. `web/app/api/_lib/params.ts`: `parsePollsSearchParams` (`""`/`undefined`
   omitidos, arrays de Next aceptados, inválidos a defectos y `invalidParams` en
   orden `pollster`, `party`, `page`, `pageSize`).
3. `web/app/api/_lib/gold.ts`: validación defensiva con
   `parseOptionalPollSlug`/`parsePollPage`/`parsePollPageSize` antes de
   `queryRows` en `getPollsCount` y `getPollsPageIds`; ids seguros positivos en
   `getPollRowsByIds` manteniendo el cortocircuito `[]`.
4. `web/components/scope-header.tsx`: `badges?:` opcional y fila solo si
   `badges && badges.length > 0`.
5. Creado `web/components/index-table.tsx` (Card sin sombra, `scope="col"` en
   todas las cabeceras, fila entera enlazada `after:absolute after:inset-0`,
   `relative` + `hover:` + `focus-within:`, colapso `hidden sm|md|lg:table-cell`,
   `mobileMeta` en `sm:hidden`, `<ArrowRight aria-hidden>`, badge condicional y
   estado vacío con `emptyAction`); eliminado `web/components/polls-table.tsx`.
6. Creados `web/components/polls-filters.tsx` (form GET a `/sondeos` con selects
   etiquetados, «Aplicar», «Limpiar filtros» y aviso `role="status"`) y
   `web/components/polls-pagination.tsx` (`<nav
   aria-label="Paginación de sondeos">`, ventana compacta, rango,
   `buildPollsHref`, `aria-current`, «Anterior»/«Siguiente»).
7. `web/app/elecciones/page.tsx`: refactor a `ScopeHeader` + `IndexTable`
   conservando `getElections`, formato es-ES, enlace `/elecciones/[id]`,
   colapso de Fecha (`hideBelow: "sm"` + `mobileMeta`) y Audit 4 (`badge` solo
   con `electionName`).
8. `web/app/sondeos/page.tsx`: `await searchParams` +
   `parsePollsSearchParams` antes de `loadPollsData`, `ScopeHeader` con badge
   total, `PollsFilters`, `IndexTable` con `buildPollHref`/
   `selectPollHighlightParty`/`PARTY_FALLBACK_COLOR`/`formatDateRange`/
   `formatSeatsRange`/`formatPercent`/`tabular-nums`/«Primera fuerza»/
   «Partido filtrado»/colapso `sm`/`md`/`lg`/`mobileMeta`/`emptyAction` con
   `buildPollsHref`, y debajo `PollsPagination` + `PollsAttribution`.

### Comandos y salidas

```sh
cd web && pnpm test            # exit 0
ℹ tests 197
ℹ pass 197
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 383.654208
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t5-green.txt`.

```sh
cd web && pnpm lint            # exit 0 (eslint sin salida)
cd web && pnpm exec tsc --noEmit   # exit 0 (sin errores)
```

Salidas completas:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t5-lint.txt`
y
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t5-tsc.txt`.

No se ejecutó `./init.sh` (lo posee T10, fuera de este slice).

## Inventario y SHAs finales (contra el contrato, no HEAD)

Re-verificados tras la implementación; **idénticos** al baseline del contrato:

| Path | SHA-256 final | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `2a8505ea…a8d8f0` | intacto |
| `web/tests/docs.test.ts` | `37298dc0…1913aa` | intacto |
| `web/tests/format.test.ts` | `dce45db3…4d1ec` | intacto |
| `web/tests/gold_contract.test.ts` | `29f5da34…ee2b` | intacto |
| `web/tests/gold_live.test.ts` | `a235658e…00d5d` | intacto |
| `web/tests/hemicycle.test.ts` | `2fd4bed0…e2f9b` | intacto |
| `web/tests/logging.test.ts` | `c6ff8c54…bac10` | intacto |
| `web/tests/polls.test.ts` | `8ddf6141…34477` | intacto |
| `web/tests/structure.test.ts` | `acff492a…5001e` | intacto |
| `web/tests/territory.test.ts` | `6dea22b6…946f3e` | intacto |

- `progress/tests_web_polls.md` sigue con SHA-256
  `0d7b6b30…0b1745`; `specs/025_web_polls/tests.md` con
  `c6f968f1…07416`. Sin cambios.
- Inventario: 10 `.test.ts`, sin altas/bajas, fixtures, snapshots ni assets. La
  suite pasó de `197` tests en RED a `197` en GREEN (0 nuevos, 0 eliminados).
- Producción: solo los 8 puntos del contrato; sin dependencias nuevas
  (`web/package.json`/`pnpm-lock.yaml` intactos), sin tocar `ingestor/`,
  migraciones, ERD ni `feature_list.json`.
- `specs/025_web_polls/tasks.md`: marcada solo `T5` como `[x]`; `T6`–`T10`
  siguen `[ ]`.

## Trazabilidad `R<n>` → test (este ciclo T5)

- **R1** → `site-nav: active links to /, /elecciones and /sondeos with a Sheet drawer` (verde desde T1).
- **R2** → `index-table: shadcn Card/Table, scoped headers and empty state`; `index-table: each row is one stretched link with hover and focus feedback`; `mobile tables: secondary columns collapse and the index date moves under the name`; `elecciones page: force-dynamic Server Component over getElections`; `scope-header: h1 from title, breadcrumb nav and no badge above the h1`; `polls-table is gone and lib/polls.ts drops the partition helpers`; `BFF boundary: pages, shared components and 404 stay outside the data layer`; `tables: every table header declares scope='col'`.
- **R3** → `sondeos page: force-dynamic Server Component over the polls BFF`; `sondeos page: awaits searchParams and validates filters before the BFF reads`; `sondeos page: IndexTable rows link to /sondeos/[id] with the highlighted party`; los tres `groupPollFlatRows…`; `handleListPolls returns 200…`.
- **R4** → los tres `groupPollFlatRows…` y `handleListPolls returns 200…`.
- **R5** → `buildPollHref builds /sondeos/<id> and rejects invalid ids`; `selectPollHighlightParty picks the first force or the filtered party`; `sondeos page: IndexTable rows…`; `index-table: shadcn Card/Table…`.
- **R6** → `formatPaginationRange computes the 1-based range or null`; `index-table: shadcn Card/Table…` (estado vacío); `sondeos page: IndexTable rows…` (`emptyAction`); `handleListPolls returns 200 with an empty polls page…`.
- **R7** → `buildPollsHref builds the /sondeos route with the active query state`; `buildPollsHref omits empty filters and default pagination`; `buildPaginationWindow lists short ranges and compacts long ones`; `formatPaginationRange…`; `polls-filters: labelled GET form…`; `polls-pagination: accessible nav…`; `sondeos page: awaits searchParams…`; `index-table: each row…`.
- **R8** → `parseOptionalPollSlug…`; `parsePollPage…`; `parsePollPageSize…`; `parsePollsSearchParams ignores empty form values and reports invalid ones`; `sondeos page: awaits searchParams…`; `polls-filters: labelled GET form…`.
- **R9–R14** → **pendientes de T6/T7** (ficha `/sondeos/[id]`, hemiciclo, resumen y tabla de detalle).
- **R15** → `buildWikipediaRevisionUrl…`; `buildPollAttribution…`; `polls-attribution: CC BY-SA 4.0 licence and oldid revision links`; `handleListPolls returns 200…`; `sondeos page: awaits searchParams…`.
- **R16** → `gold_contract.test.ts` (19 entradas en este slice; `poll_by_id` y las 20 entradas son de T6/T7) y `gold_live.test.ts` (verdes).
- **R17** → `polls gold services reject invalid input with RangeError before querying` (GREEN).
- **R18** → `BFF boundary: SQL and pg only under app/api/`; `lib modules never import from app/api`; `lib/polls.ts stays outside the BFF and gold.ts does not re-export its DTOs`; `BFF boundary: pages, shared components and 404 stay outside the data layer`; `sondeos page: awaits…`.
- **R19** → `polls Route Handler declares GET…`; `handleListPolls returns 200…` (paginado, filtrado, fuera de rango y vacío).
- **R20** → `polls Route Handler answers 400…`; `handleListPolls answers 400…`.
- **R21–R23** → **pendientes de T6/T7** (BFF `GET /api/gold/polls/[id]`).
- **R24** → `handleListPolls masks failures as 500…` (GREEN; detalle de `[id]` en T6).
- **R25** → toda la suite `cd web && pnpm test` (197/197 en este slice; 8 Route Handlers y 20 entradas de `GOLD_SQL` se completan en T6/T7 y T10).
- **R26** → **pendiente de T8/T9** (`docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`).

## Acciones pendientes de push/PR

- **Ninguna autorizada en este ciclo.** Sin commits, sin push, sin PR, sin
  operaciones de rama; todo queda en el working tree para revisión del usuario.
  El commit atómico y el PR de la rama `feature/web-polls` siguen siendo pasos
  finales del `github-handler` tras el `reviewer` y el OK explícito del usuario.

# Ciclo T7 — ficha `/sondeos/[id]` y BFF de detalle (slice 2 GREEN)

- **Rama:** `feature/web-polls` (checkout en
  `/Users/javier/Developer/1poller`), HEAD `68d5017`, working tree con T1–T6
  por diseño y sin commits nuevos. Sin operaciones de rama/PR (no autorizadas).
- **Remoto:** `origin`; solo inspección local, sin red.
- **Alcance:** solo `T7`. No se implementaron T8/T9 (docs) ni T10 (build,
  smoke, `./init.sh`).

## Handoff y SHAs (inicio y final)

Contrato íntegro leído en `progress/tests_web_polls.md`:

- `progress/tests_web_polls.md` — SHA-256
  `03b1d4c90b352a1e71bf20d90030dcf30e5df380097a02d3394533b359d906d1`
- `specs/025_web_polls/tests.md` — SHA-256
  `c5ae5e0da45468325ac3c5edf69d9730a7f56f9ae054e6c80dc624973fda4929`

Baseline de tests del ciclo (coincide con la tabla final del contrato T6;
re-verificado tras implementar, contra el contrato — no contra HEAD):

| Path | SHA-256 |
| --- | --- |
| `web/tests/bff.test.ts` | `4d2ce6ad9b1888f67c7e27f86c7eb236619161feb9892f7d735f231aa7bbb980` |
| `web/tests/docs.test.ts` | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` |
| `web/tests/gold_contract.test.ts` | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` |
| `web/tests/gold_live.test.ts` | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` |
| `web/tests/hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/polls.test.ts` | `faa46199f49b1ac56c0071475863a370a4d32e9b22ca0064d407181d641a0c02` |
| `web/tests/structure.test.ts` | `20b2f05f2492874a6f35b2ef7e52e0eda3e017ce57157c75abcbe9d3c533b346` |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

Inventario: 10 `.test.ts`, sin fixtures/snapshots/assets. Ningún test se creó,
modificó ni borró en este ciclo.

## RED reproducido (antes de editar producción)

```sh
cd web && pnpm test   # exit 1
ℹ tests 217
ℹ pass 192
ℹ fail 25
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t7-red.txt`.

Los 25 fallos son `AssertionError` por comportamiento/módulo/función ausente
(5 `polls.test.ts`, 2 `gold_contract.test.ts`, 9 `bff.test.ts`, 8
`structure.test.ts`, 1 `gold_live.test.ts`); cero `ERR_MODULE_NOT_FOUND`,
`ENOENT`, `SyntaxError`, `TypeError` o `ReferenceError`.

## GREEN (implementación mínima T7)

Los 8 puntos de producción del contrato:

1. `web/lib/dto.ts`: `ScopeSummaryMetric`, `ScopePartyStandingDto` (`votes?`,
   `seatsDisplay?`), `PollSeatChartSummaryDto` y `PollDetailResponse`;
   `web/lib/territory.ts` importa y re-exporta `ScopeSummaryMetric` desde
   `./dto.ts` (el resto de imports de la feature 24 siguen válidos).
2. `web/lib/hemicycle.ts`: `buildHemicycleDots`, `splitSeatlessParties` y
   `computeVoteBarDomainMax` aceptan `ScopePartyStandingDto` (compatible con
   `NationalPartyStandingDto`).
3. `web/lib/polls.ts`: `computeEstimatedSeats` (media half-up, extremo único,
   negativos a 0), `buildPollStandings` (`votes: null`, escaños estimados,
   `seatsDisplay` con `formatSeatsRange` y orden completo), y
   `buildPollSeatChartSummary`, `formatPollBreadcrumbLabel` y
   `buildPollSummaryMetrics` (8 métricas, `"—"` sin `detail` engañoso).
4. `web/app/api/_lib/params.ts`: `parsePollId` (`^[1-9]\d*$` + entero seguro).
5. `web/app/api/_lib/gold.ts`: `SQL_POLL_BY_ID` (`WHERE poll_id = $1`),
   `poll_by_id` en `GOLD_SQL` (**20** entradas) y `getPollRowsById` con
   `RangeError` defensivo antes de `queryRows`.
6. `web/app/api/_lib/polls.ts`: `PollDetailReader`, `loadPollDetail` (`null` sin
   filas; `seatChart.seats` solo con escaños estimados > 0) y
   `handleGetPollDetail` (`200`/`400`/`404`/`500`, `NO_STORE_HEADERS`, log sin
   credenciales); creado `web/app/api/gold/polls/[id]/route.ts` (`GET`,
   `force-dynamic`, `await params`, `getPollRowsById` + `logger`).
7. Componentes compartidos: `seat-chart.tsx` (`ScopePartyStandingDto`,
   `description?`, leyenda `seatsDisplay ?? formatInteger(party.seats)`);
   `results-table.tsx` (`showVotes?` default `true`, `seatsColumnLabel?` default
   `"Escaños"`, `seatsDisplay`, filas directas cuando `withSeats.length === 0`,
   colgroup/cabecera/celda de Votos condicionadas, mini barras y `<details>`
   intactos); `election-scope-view.tsx` (reenvía `seatChartDescription`,
   `resultsShowVotes`, `resultsSeatsColumnLabel`); `polls-attribution.tsx`
   (`source?` renderizado).
8. `web/app/sondeos/[id]/page.tsx`: Server Component `force-dynamic`,
   `await params`, `parsePollId` + `notFound()` antes de `loadPollDetail`,
   `notFound()` si falta, `ElectionScopeView` con `seatChartVariant="circles"`,
   `seatChartTitle="Hemiciclo estimado"`, `resultsShowVotes={false}`,
   `resultsSeatsColumnLabel="Escaños est."`, 8 métricas, breadcrumb
   `Sondeos` → `/sondeos`, `backHref="/sondeos"` y `PollsAttribution` con
   `source={poll.source}`.

### Comandos y salidas

```sh
cd web && pnpm test            # exit 0
ℹ tests 217
ℹ pass 217
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 436.941125
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t7-green.txt`.

```sh
cd web && pnpm lint            # exit 0 (eslint sin salida)
cd web && pnpm exec tsc --noEmit   # exit 0 (sin errores)
```

Salidas completas:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t7-lint.txt`
y
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t7-tsc.txt`.

No se ejecutó `./init.sh` (T10).

## Trazabilidad `R<n>` → test (este ciclo T7)

- **R9** → `parsePollId accepts positive integers and rejects the rest`; `poll detail Route Handler declares GET, force-dynamic, awaits params and no-store`; `handleGetPollDetail returns 200 with the poll, estimated seat chart and attribution`; `sondeos detail page: force-dynamic Server Component with parsePollId, 404 and the shared fiche`; `live: getPollRowsById resolves one poll and returns [] for a missing id`; `poll by id query filters $1 and orders the party results`.
- **R10** → `parsePollId…`; `handleGetPollDetail answers 400 for invalid ids before reading`; `handleGetPollDetail answers 404 for a missing poll`; `sondeos detail page…`.
- **R11** → `sondeos detail page…`; `election-scope-view: forwards seatChartDescription, showVotes and seatsColumnLabel`; `lib/dto.ts: ScopeSummaryMetric and ScopePartyStandingDto shared by elections and polls`; `formatPollBreadcrumbLabel joins the pollster and the field-work dates`; `buildPollSummaryMetrics builds the eight poll metrics`; `polls-attribution: CC BY-SA 4.0 licence and oldid revision links`.
- **R12** → `computeEstimatedSeats averages ranges and clamps negatives to zero`; `buildPollStandings maps votes, seats and the min–max display in order`; `buildPollSeatChartSummary totals seats and selects the chart mode`; `seat-chart: shared standings, optional description and seatsDisplay legend`; `handleGetPollDetail returns 200…`; `sondeos detail page…`.
- **R13** → `buildPollSeatChartSummary…`; `handleGetPollDetail reports seatChartMode empty without projected seats`; `results-table: poll mode hides votes and lists seatless-only rows directly`; `seat-chart: shared standings…`.
- **R14** → `buildPollStandings…`; `results-table: poll mode…`; `handleGetPollDetail returns 200…`.
- **R15** → `buildWikipediaRevisionUrl…`; `buildPollAttribution…`; `polls-attribution…`; `handleGetPollDetail returns 200…`; `sondeos page: awaits searchParams…`; `sondeos detail page…`.
- **R16 (actualizado)** → `every GOLD_SQL entry is a single read-only SELECT over contract views` (**20** claves con `poll_by_id`); `poll by id query filters $1 and orders the party results`; `live: getPollRowsById…`.
- **R17 (actualizado)** → `polls gold services reject invalid input with RangeError before querying`; `getPollRowsById validates the id with RangeError before querying`; `live: getPollRowsById…`.
- **R18** → `BFF boundary: SQL and pg only under app/api/`; `lib modules never import from app/api`; `lib/polls.ts stays outside the BFF and gold.ts does not re-export its DTOs`; `BFF boundary: pages, shared components and 404 stay outside the data layer` (incluye `app/sondeos/[id]/page.tsx`); `sondeos page: awaits…`; `sondeos detail page…`.
- **R19/R20** → intactos y verdes desde T5 (`polls Route Handler declares GET…`, `handleListPolls returns 200…`/`answers 400…`).
- **R21** → `handleGetPollDetail returns 200…`; `handleGetPollDetail reports seatChartMode empty…`; `poll detail Route Handler…`; `live: getPollRowsById…`.
- **R22** → `handleGetPollDetail answers 400…`; `poll detail Route Handler…` (400 directo); `parsePollId…`.
- **R23** → `handleGetPollDetail answers 404 for a missing poll`; `live: getPollRowsById…`.
- **R24** → `handleGetPollDetail masks failures as 500 and logs without credentials`; `handleListPolls masks failures…`.
- **R25 (actualizado)** → toda la suite `cd web && pnpm test` (**217/217** en este ciclo; 8 Route Handlers y 20 entradas de `GOLD_SQL` ya presentes).
- **R26** → **pendiente de T8/T9** (`docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`).

`specs/025_web_polls/tasks.md`: marcada solo `T7` como `[x]`; `T8`–`T10`
siguen `[ ]`.

## Acciones pendientes de push/PR (T7)

- **Ninguna autorizada.** Sin commits, push, PR ni operaciones de rama; todo
  queda en el working tree para la revisión del `reviewer` y el OK explícito
  del usuario antes del commit atómico del `github-handler`.

# Ciclo T9 — documentación de sondeos (slice 3 GREEN)

- **Rama:** `feature/web-polls` (checkout en
  `/Users/javier/Developer/1poller`), HEAD `68d5017`, working tree con T1–T8
  por diseño y sin commits nuevos. Sin operaciones de rama/PR (no autorizadas).
- **Remoto:** `origin`; solo inspección local, sin red.
- **Alcance:** solo `T9` (documentación). No se ejecutó T10 (`pnpm build`,
  smoke HTTP, `./init.sh`).

## Handoff y SHAs (inicio y final)

Contrato íntegro leído en `progress/tests_web_polls.md`:

- `progress/tests_web_polls.md` — SHA-256
  `5dad8b7fb2312945c7dd3cebe02a453a882b31fe17edaa75ac092b480864ec7b`
- `specs/025_web_polls/tests.md` — SHA-256
  `d3a4a210f655d73052c0b5c5afe1b05be275beb9fe55447d0beecc60098b6ffa`

Baseline de tests del ciclo (coincide con la tabla final del contrato T8;
re-verificado tras actualizar la documentación, contra el contrato — no contra
HEAD):

| Path | SHA-256 |
| --- | --- |
| `web/tests/bff.test.ts` | `4d2ce6ad9b1888f67c7e27f86c7eb236619161feb9892f7d735f231aa7bbb980` |
| `web/tests/docs.test.ts` | `bc3935e52cc3677663f0fa1dbe66353c1c3ba8fda9542092459ade8c2e64eab3` |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` |
| `web/tests/gold_contract.test.ts` | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` |
| `web/tests/gold_live.test.ts` | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` |
| `web/tests/hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/polls.test.ts` | `faa46199f49b1ac56c0071475863a370a4d32e9b22ca0064d407181d641a0c02` |
| `web/tests/structure.test.ts` | `20b2f05f2492874a6f35b2ef7e52e0eda3e017ce57157c75abcbe9d3c533b346` |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

Inventario: 10 `.test.ts`, sin fixtures/snapshots/assets. Ningún test ni el
contrato se modificaron en este ciclo.

## RED reproducido (antes de editar documentación)

```sh
cd web && pnpm test   # exit 1
ℹ tests 220
ℹ pass 217
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t9-red.txt`.

Los 3 fallos son `AssertionError` de documentación sin actualizar:

- `docs/db/gold.md maps /sondeos and /sondeos/[id] to gold.poll_flat`
- `web/AGENTS.md documents the polls routes, BFF, shared components and tests`
- `web/README.md lists the polls routes, shared list/detail and BFF endpoints`

## GREEN (documentación T9)

Solo se modificaron los tres documentos del contrato:

1. `docs/db/gold.md` (`## Contrato gold ↔ front`): se actualizó la fila
   `Sondeos — tabla (`/sondeos`)` con `poll_flat`, filtros
   `pollster_slug`/`party_slug`, paginación en servidor
   (`GROUP BY poll_id … LIMIT $3 OFFSET $4`), `source`/`revision_id`, enlace a
   `/sondeos/[id]` y `(BFF GET /api/gold/polls)`; se añadió
   `Sondeos — ficha (`/sondeos/[id]`)` con `WHERE poll_id = $1`, orden de
   partidos, hemiciclo de escaños estimados por media redondeada, 8 métricas,
   mini barras `0–50%`, rangos `min–max` preservados, `CC BY-SA` con
   `source`/`revision_id` y `(BFF GET /api/gold/polls/[id])`. Las 15 filas
   previas se conservan intactas.
2. `web/AGENTS.md`: documentadas las rutas `/sondeos` y `/sondeos/[id]`, los
   endpoints `/api/gold/polls` y `/api/gold/polls/[id]`, `_lib/polls.ts`,
   `lib/polls.ts`, los 7 servicios de sondeos de `gold.ts` (incluido
   `getPollRowsById`), `parsePollId` y el resto de validadores de sondeos de
   `params.ts`, las **20** entradas de `GOLD_SQL`, los 8 Route Handlers, los
   componentes compartidos (`index-table.tsx`, `scope-header.tsx`,
   `election-scope-view.tsx`, `seat-chart.tsx`, `results-table.tsx`,
   `scope-summary-card.tsx`), los auxiliares (`polls-filters`,
   `polls-pagination`, `polls-attribution`), el enlace «Sondeos» de
   `site-nav.tsx` y `polls.test.ts`. Sin mención a `polls-table`.
3. `web/README.md`: listadas `/sondeos` y `/sondeos/[id]`, los endpoints
   `/api/gold/polls` y `/api/gold/polls/[id]`, el listado y la ficha
   compartidos (`IndexTable`/`ElectionScopeView`), filtros, paginación en
   servidor, hemiciclo de escaños estimados y atribución `CC BY-SA`. Sin
   mención a `polls-table`.

Sin cambios en `web/package.json`, `pnpm-lock.yaml`, `ingestor/`, migraciones,
`docs/db/schema.drawio` ni dependencias.

### Comandos y salidas

```sh
cd web && pnpm test            # exit 0
ℹ tests 220
ℹ pass 220
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 404.656709
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t9-green1.txt`.

```sh
cd web && pnpm lint            # exit 0 (eslint sin salida)
cd web && pnpm exec tsc --noEmit   # exit 0 (sin errores)
```

Salidas completas:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t9-lint.txt`
y
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t9-tsc.txt`.

No se ejecutó `./init.sh` (T10).

## Trazabilidad (este ciclo T9)

- **R26** → `docs/db/gold.md maps /sondeos and /sondeos/[id] to gold.poll_flat`;
  `web/AGENTS.md documents the polls routes, BFF, shared components and tests`;
  `web/README.md lists the polls routes, shared list/detail and BFF endpoints`
  (`web/tests/docs.test.ts`).
- **R1–R25** → siguen cubiertos por los tests de T1–T8 sin cambios; la suite
  completa pasa `220/220` en T9 (ver secciones T5/T7 para el detalle del listado,
  `IndexTable`/`ScopeHeader`, filtros, paginación, BFF de listado y de detalle,
  escaños estimados y atribución). La tabla completa requisito ↔ test vive en
  `specs/025_web_polls/tests.md`.
- `specs/025_web_polls/tasks.md`: marcada solo `T9` como `[x]`; `T10` sigue
  `[ ]`.

## Acciones pendientes de push/PR (T9)

- **Ninguna autorizada.** Sin commits, push, PR ni operaciones de rama; los
  cambios quedan en el working tree para la revisión del `reviewer` y el OK
  explícito del usuario. T10 (build, smoke HTTP e `./init.sh`) queda pendiente
  y lo ejecutará el `implementer` en el siguiente ciclo.

# Ciclo T10 — puerta final, build, smoke HTTP y trazabilidad (final)

- **Rama:** `feature/web-polls` (checkout en
  `/Users/javier/Developer/1poller`), HEAD `68d5017`, working tree con T1–T10 y
  la corrección post-review por diseño y sin commits nuevos. Sin operaciones de
  rama/PR (no autorizadas).
- **Remoto:** `origin`; solo inspección local, sin red.
- **Alcance:** solo verificación `T10`. En este pase no se tocaron tests,
  contrato, `specs/025_web_polls/tests.md`, docs ni producción; solo este
  informe.
- **Historial RED/GREEN:** T5 (197/197), T7 (217/217), T9 (220/220), corrección
  R13 (RED 221/220/1 → test nuevo verde) y corrección del test `backHref`
  (221/221). Contrato vigente: `progress/tests_web_polls.md` SHA-256
  `6282137011dfac0e8d17cf6503dd031528774521a8b999e3f94d5de21576a9a1`.

## Veredicto: **GREEN**

El primer pase de T10 se bloqueó por el literal `Página 2` del `Demo` original;
el humano aprobó D7 (grep del rango real) y después D8 (Demo independiente de
los datos locales: IDs descubiertos con `psql`). La corrección del reviewer se
resolvió: R13 cableado en la ficha, nit `const backHref = "/sondeos";`, test
`backHref` corregido por el test-generator (221/221) y base local restaurada a
la revisión `1383194971` (588 sondeos; el recargado reasignó IDs
`4572–5159`).

**Resultado final: 24/24 comprobaciones del Demo pasan** (16 de páginas y 8 de
API), `pnpm test` 221/221, `pnpm lint` 0, `tsc --noEmit` 0, `pnpm build` 0 y
`./init.sh` exit `0`.

## Gates ejecutados (1–4): todos verdes

| # | Comando (cwd) | Exit | Evidencia |
| --- | --- | --- | --- |
| 1 | `pnpm test` (`web/`) | `0` | `221` tests, `221` pass, `0` fail, `0` skipped; `duration_ms 516.601625` |
| 2 | `pnpm lint` (`web/`) | `0` | ESLint sin salida |
| 3 | `pnpm exec tsc --noEmit` (`web/`) | `0` | Sin errores |
| 4 | `pnpm build` (`web/`) | `0` | Next.js 16.5.0 (Turbopack) sobre el código final: compilado, TypeScript y 2 páginas estáticas; 8 Route Handlers + `/sondeos` + `/sondeos/[id]` |

Salidas completas:

- `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-final-test.txt`
- `…/web-polls-final-lint.txt`
- `…/web-polls-final-tsc.txt`
- `…/web-polls-final-build.txt`

El build no requirió base de datos (las páginas son `force-dynamic`; solo se
prerenderizan `/` y `/_not-found`).

## Smoke HTTP (paso 5): 24/24 PASS

**Entorno:** se reutiliza el servidor de desarrollo ya existente en
`http://localhost:3000` (mismo checkout; Next dev recompila el código actual).
**No se mató** ese proceso: no lo lanzó este ciclo y es del usuario.

**Base local restaurada:** revisión `1383194971` (588 sondeos), única revisión
en `silver.poll`. El recargado con `--force` reasigna los `poll_id` sustitutos:
`gold.poll_flat` va de `4572` a `5159`, por lo que `3492`/`4075` ya no existen
y el `Demo` los descubre con `psql` (D8), desde `web/`:

```sh
RANGE_ID=$(docker compose -f ../docker-compose.yml exec -T db psql -U votoscope -d votoscope -tAc \
  "SELECT poll_id FROM gold.poll_flat WHERE seats_min IS NOT NULL AND seats_max IS NOT NULL AND seats_min <> seats_max GROUP BY poll_id ORDER BY poll_id LIMIT 1")
NO_SEAT_ID=$(docker compose -f ../docker-compose.yml exec -T db psql -U votoscope -d votoscope -tAc \
  "SELECT poll_id FROM gold.poll_flat GROUP BY poll_id HAVING COUNT(*) FILTER (WHERE seats_min IS NOT NULL OR seats_max IS NOT NULL) = 0 ORDER BY poll_id LIMIT 1")
# RANGE_ID=4574   NO_SEAT_ID=4573
```

### Páginas

| URL | Status | Aserción | Resultado |
| --- | --- | --- | --- |
| `/elecciones` | 200 | filas enlazadas `/elecciones/` (ScopeHeader + IndexTable) | PASS |
| `/sondeos` | 200 | `CC BY-SA` | PASS |
| `/sondeos` | 200 | `oldid=` | PASS |
| `/sondeos?pollster=40db` | 200 | contiene `40dB` | PASS |
| `/sondeos?party=alianca-cat` | 200 | contiene `Aliança Catalana` | PASS |
| `/sondeos?page=2` | 200 | contiene `26–50 de` (D7) | PASS |
| `/sondeos?page=2` | 200 | `aria-current="page"` en la página 2 | PASS |
| `/sondeos?page=abc&pollster=BAD!` | 200 | aviso «restablecid…» | PASS |
| `/sondeos/4574` (`RANGE_ID`) | 200 | `Hemiciclo estimado` | PASS |
| `/sondeos/4574` | 200 | `Escaños est.` | PASS |
| `/sondeos/4574` | 200 | `oldid=` | PASS |
| `/sondeos/4573` (`NO_SEAT_ID`) | 200 | literal R13 `Este sondeo no incluye proyección de escaños.` | PASS |
| `/sondeos/4573` | 200 | mini barras `h-1.5` | PASS |
| `/sondeos/4573` | 200 | porcentaje `%` | PASS |
| `/sondeos/abc` | 404 | «Página no encontrada» | PASS |
| `/sondeos/999999999` | 404 | «Página no encontrada» | PASS |

### API

| URL | Status | Aserción | Resultado |
| --- | --- | --- | --- |
| `/api/gold/polls?page=1&pageSize=10` | 200 | `cache-control: no-store` | PASS |
| `/api/gold/polls/4574` | 200 | `cache-control: no-store` | PASS |
| `/api/gold/polls?pollster=BAD!` | 400 | error de validación | PASS |
| `/api/gold/polls?party=UPPER` | 400 | error de validación | PASS |
| `/api/gold/polls?page=0` | 400 | error de validación | PASS |
| `/api/gold/polls?pageSize=101` | 400 | error de validación | PASS |
| `/api/gold/polls/abc` | 400 | `invalid_poll_id` | PASS |
| `/api/gold/polls/999999999` | 404 | `poll_not_found` | PASS |

Resumen: **24 PASS / 0 FAIL** (16 de páginas y 8 de API) con el `Demo`
independiente de datos (D7 + D8) y la base restaurada.

## Paso 6 (`./init.sh`): exit 0

```sh
cd /Users/javier/Developer/1poller && ./init.sh   # exit 0
[OK]    setup 'cd ingestor && uv sync --quiet' passed
[OK]    required files present (25)
[OK]    harness.config.json: 6 check(s) configured
[OK]    opencode.json: default_agent is leader
[OK]    26 feature(s); 1 in progress   (18 warnings preexistentes de features 5–21)
[OK]    check 'ruff check' passed
[OK]    check 'ruff format' passed
[OK]    check 'pytest' passed            # 378 passed in 49.46s
[OK]    check 'web tests' passed         # ℹ tests 221 · ℹ pass 221 · ℹ fail 0
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
Summary
[OK]    harness ready (18 warning(s))
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-final-init.txt`.
Los 18 warnings son históricos (features 5–21 con `requirements.md` sin cláusulas
MUST o requisitos sin tarea), no afectan a la feature 25 ni convierten el gate en
fallo.

## SHAs de tests frente al contrato vigente (no HEAD)

Re-verificados al final del ciclo; **idénticos** a la tabla final del contrato
`progress/tests_web_polls.md` (corrección `backHref`, SHA-256
`6282137011dfac0e8d17cf6503dd031528774521a8b999e3f94d5de21576a9a1`):

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `4d2ce6ad9b1888f67c7e27f86c7eb236619161feb9892f7d735f231aa7bbb980` | coincide |
| `web/tests/docs.test.ts` | `bc3935e52cc3677663f0fa1dbe66353c1c3ba8fda9542092459ade8c2e64eab3` | coincide |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` | coincide |
| `web/tests/gold_contract.test.ts` | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` | coincide |
| `web/tests/gold_live.test.ts` | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` | coincide |
| `web/tests/hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` | coincide |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | coincide |
| `web/tests/polls.test.ts` | `faa46199f49b1ac56c0071475863a370a4d32e9b22ca0064d407181d641a0c02` | coincide |
| `web/tests/structure.test.ts` | `4028c032d9ac3f424493fc24ae0eb9e2a8bc746574813b451ccf3c285ed4a6f7` | coincide |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | coincide |
| `specs/025_web_polls/tests.md` | `d27063c389d32a040583e177bef1d054ab6b53a54805aae5fc73bf4e0bd94e17` | coincide |

Inventario: 10 `.test.ts`, sin fixtures/snapshots/assets. Ningún test ni
contrato se modificó en este pase.

## Estado de tasks y trazabilidad

- `specs/025_web_polls/tasks.md`: **T1–T10 `[x]`**; no se marcó ninguna en este
  pase final.
- Enmiendas de spec aprobadas por el humano el 2026-12-05: `design.md` D7 (grep
  del rango visible en `?page=2`) y D8 (Demo independiente de datos con IDs
  descubiertos). La corrección posterior del reviewer solo relajó la aserción
  `backHref` del test (test-generator). Sin cambios en `requirements.md`,
  `tasks.md`, producción, docs ni contrato en este pase.
- Trazabilidad final consolidada (detalle en las secciones T5, T7 y T9):
  - **R1** → `site-nav` («Sondeos» y `aria-current`), verde desde T1.
  - **R2** → `index-table` ×2, `mobile tables`, `elecciones page`, `scope-header`, `polls-table is gone`, `BFF boundary`, `tables scope`.
  - **R3** → `sondeos page` ×3, `groupPollFlatRows` ×3, `handleListPolls`.
  - **R4** → `groupPollFlatRows` ×3 y `handleListPolls`.
  - **R5** → `buildPollHref`, `selectPollHighlightParty`, `sondeos page: IndexTable rows`, `index-table`.
  - **R6** → `formatPaginationRange`, `index-table` (vacío), `emptyAction`, `handleListPolls` vacío.
  - **R7** → `buildPollsHref` ×2, `buildPaginationWindow`, `formatPaginationRange`, `polls-filters`, `polls-pagination`, `sondeos page` ×2, `index-table: each row`.
  - **R8** → parsers de sondeos, `parsePollsSearchParams`, `polls-filters`, `sondeos page: awaits`.
  - **R9** → `parsePollId`, ruta de detalle, `handleGetPollDetail` 200, `sondeos detail page`, live, `poll_by_id`.
  - **R10** → `parsePollId`, 400/404 de detalle, `sondeos detail page`.
  - **R11** → `sondeos detail page`, `election-scope-view: forwards`, DTOs, breadcrumb, métricas, atribución.
  - **R12** → `computeEstimatedSeats`, `buildPollStandings`, `buildPollSeatChartSummary`, `seat-chart`, detalle 200, `sondeos detail page`.
  - **R13** → `buildPollSeatChartSummary`, `handleGetPollDetail` empty, `results-table` poll mode, `seat-chart`, `sondeos detail page: passes the R13 empty seat-chart message` y el literal cableado en `/sondeos/[id]` (verificado en vivo en el `NO_SEAT_ID`).
  - **R14** → `buildPollStandings`, `results-table` poll mode, detalle 200.
  - **R15** → URLs/atribución de Wikipedia, `polls-attribution`, BFF de listado y detalle, `/sondeos` y `/sondeos/[id]`.
  - **R16** → `GOLD_SQL` **20** entradas, `poll_by_id`, live.
  - **R17** → servicios defensivos (`RangeError`), `getPollRowsById`, ruta de detalle, live.
  - **R18** → frontera BFF (SQL/`pg` solo en `app/api/`), `lib` sin imports del BFF, páginas y componentes limpios.
  - **R19** → ruta de listado 200 (+ `no-store`) y `handleListPolls`.
  - **R20** → ruta de listado 400 y `handleListPolls` 400.
  - **R21** → detalle 200 con `seatChart`, `handleGetPollDetail` empty, ruta y live.
  - **R22** → detalle 400, ruta 400 directa y `parsePollId`.
  - **R23** → detalle 404 y live.
  - **R24** → `handleListPolls`/`handleGetPollDetail` 500 enmascarado con log sin credenciales.
  - **R25** → suite completa `cd web && pnpm test` (**221/221**, incluido el test de R13 y la aserción `backHref` corregida).
  - **R26** → `docs.test.ts` ×3, `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md` (T9).

## Acciones de push/PR

- **Ninguna autorizada.** Sin commits, push, PR ni operaciones de rama. Feature
  25 sigue `in_progress`; no se marcó `done`. El commit atómico, el PR y el
  cierre quedan para `leader`/`github-handler` tras el `reviewer` y el OK
  explícito del usuario.

# Corrección tras CHANGES_REQUESTED (R13, nit, base local) — **RESUELTA**

> Historial del primer intento (bloqueado) y su resolución. La evidencia final
> vigente es la sección «Ciclo T10 (final)» anterior; este bloque deja de
> contener claims bloqueantes.

- **Rama:** `feature/web-polls`, HEAD `68d5017`, working tree sin commits.
  Solo se tocó producción (R13 + nit) y este informe; tests, contrato,
  `specs/025_web_polls/tests.md`, docs e ingestor intactos.
- **Contrato leído completo (primer intento):** `progress/tests_web_polls.md`
  SHA-256 `0a4fc29a0ad5379912995c1272186e870ef0b7c5f1428e9f47b55ee863597eb3`.
  `specs/025_web_polls/tests.md` SHA-256
  `96e592f5919899a75986ca0dd0cec43408c0ac0bc701e126bdafa698632ba2d4` y
  `web/tests/structure.test.ts` SHA-256
  `a56a15bc23bfb0c694f4146de2f821f95a84b3a97a53fbfeb9261831940097e8`;
  superados por la corrección del test `backHref` (tabla final en T10).

## PART A — R13: RED reproducido y GREEN del test nuevo, pero **conflicto con un test existente**

1. **RED reproducido** antes de editar (`cd web && pnpm test`, exit `1`):

   ```text
   ℹ tests 221
   ℹ pass 220
   ℹ fail 1
   ✖ sondeos detail page: passes the R13 empty seat-chart message
     AssertionError [ERR_ASSERTION]: la ficha pasa el mensaje vacío de R13…
   ```

   Salida completa:
   `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-r13-red-implementer.txt`.

2. **Cambios aplicados** en `web/app/sondeos/[id]/page.tsx`:
   - `seatChartEmptyMessage="Este sondeo no incluye proyección de escaños."`
     añadido a `<ElectionScopeView>` (literal exacto de R13).
   - Nit de formato: `const backHref = "/sondeos";`.

3. **Resultado de la suite (exit `1`):**

   ```text
   ℹ tests 221
   ℹ pass 220
   ℹ fail 1
   ✖ sondeos detail page: force-dynamic Server Component with parsePollId, 404 and the shared fiche
     AssertionError [ERR_ASSERTION]: el botón de vuelta apunta a /sondeos
     at tests/structure.test.ts:2444
   ```

   El test nuevo de R13 **pasa**; `pnpm lint` → `0` y
   `pnpm exec tsc --noEmit` → `0`. El fallo lo provoca el nit: el test
   preexistente `structure.test.ts:2446` exige el literal
   `/backHref=["']\/sondeos["']/` (sin espacios alrededor de `=`), mientras que
   el nit pedido produce `backHref = "/sondeos"`. Ambos requisitos son
   incompatibles sin tocar el test, y el implementer no puede editar
   `web/tests/**`.
   - **Corrección aplicada (test-generator):** relajó la aserción a
     `/backHref\s*=\s*["']\/sondeos["']/`, refrescó
     `specs/025_web_polls/tests.md`/contrato y devolvió el handoff. Producción ya
     tenía R13 + nit. Estado final verificado: **221/221, exit 0** (ver sección
     T10 final).

## PART B — Restauración de la base local: el comando funciona, pero **los IDs no son los revisados**

- **Antes:** `silver.poll` con revisión `1389640199` (494 filas);
  `gold.poll_flat` con 494 sondeos e IDs `4078–4571`.
- **Comando ejecutado** (cwd `ingestor/`), exit `0`:

  ```sh
  uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext --force
  # INFO …: processed revision 1383194971 (588 polls)
  # INFO …: processed
  ```

  Salida completa:
  `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-db-restore.txt`.
- **Después** (verificación de solo lectura):

  ```text
  silver.poll:  1383194971 | 588
  silver.poll id range: 4572–5159 (588 filas)
  gold.poll_flat: 588 | 4572 | 5159
  SELECT count(*) FROM gold.poll_flat WHERE poll_id IN (3492,4075) -> 0
  ```

  El contenido y la revisión son los correctos (588 sondeos, única revisión
  `1383194971`); el recargado asigna **nuevos `id` sustitutos** (`4572–5159`).
  En el primer intento esto se consideró un mismatch frente a los IDs fijos
  `3492`/`4075`. El humano aprobó después la decisión **D8**: el `Demo` descubre
  los IDs con `psql` y deja de depender de IDs/totales fijos; la base restaurada
  (revisión `1383194971`, 588 sondeos) es la línea base final y no se manipuló
  ningún `id`.

## PART C y PART D — ejecutadas tras D8

- **Smoke final:** 24/24 checks contra `:3000` con IDs descubiertos
  (`RANGE_ID=4574`, `NO_SEAT_ID=4573`): páginas, filtros, paginación, literal R13,
  404s y matriz de API. Tabla completa en la sección T10 final.
- **`./init.sh`:** exit `0` (pytest 378 passed in 49.46s; web tests 221/221;
  ruff, format, lint y alembic verdes). Salida en la sección T10 final.
- **Tasks:** T1–T10 siguen `[x]`; no se marcó ninguna en este pase ni la feature
  `done`. Sin commits, push ni PR. El servidor de desarrollo del usuario en
  `:3000` no se tocó.

## Resolución de los bloqueos del primer intento

1. **Test defect:** resuelto por el test-generator (aserción `backHref` con
   `\s*=\s*`); suite 221/221.
2. **DB mismatch:** resuelto por decisión humana D8 (Demo descubre IDs); la base
   restaurada es revisión `1383194971` con 588 sondeos e IDs `4572–5159`.

# Ciclo T11 — atribución visible simplificada (GREEN)

- **Rama:** `feature/web-polls`, HEAD `68d5017`, working tree sin commits.
- **Alcance:** solo T11 GREEN (producción + docs R26). No se tocaron tests,
  contrato, BFF, `specs/025_web_polls/tests.md`, `feature_list.json` ni
  dependencias. `web/README.md` se revisó y no requiere cambios (ya no menciona
  `oldid` ni revisiones).
- **Contrato leído completo:** `progress/tests_web_polls.md` SHA-256
  `e20a40b40300325c7d48b5cedb762dbc8ff3112ef249bacc52169faf4d5dbbe8`;
  `specs/025_web_polls/tests.md` SHA-256
  `240dbe6d9a7d5a5eb1d57da1f9d61053ba2530a0b0dd7887c16eaef66367f098`.

## RED reproducido (antes de editar)

```sh
cd web && pnpm test   # exit 1
ℹ tests 221
ℹ pass 216
ℹ fail 5
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t11-red-impl.txt`.
Los 5 fallos son `AssertionError` (3 `structure.test.ts`, 2 `docs.test.ts`),
sin errores de sintaxis/módulo/entorno: atribución aún extendida, páginas aún
con `attribution`, docs con la atribución antigua y AGENTS con `oldid`.

## GREEN (cambios mínimos)

1. `web/components/polls-attribution.tsx`: `PollsAttributionProps` solo con
   `source?: string`; tarjeta con la licencia **CC BY-SA 4.0** enlazada a
   `https://creativecommons.org/licenses/by-sa/4.0/` y, con `source`, la línea
   `Fuente: <source>.`. Retirados la página de origen, «Revisiones cargadas»,
   `revisión <id>`/`oldid=`, `buildWikipediaRevisionUrl`, `WIKIPEDIA_POLLS_*`,
   `PollAttributionDto` y el prop `attribution`.
2. `web/app/sondeos/page.tsx`: `<PollsAttribution />` sin props.
3. `web/app/sondeos/[id]/page.tsx`: `<PollsAttribution source={poll.source} />`
   y `const { poll } = detail` (sin variable `attribution`).
4. `docs/db/gold.md`: filas `Sondeos — tabla` y `Sondeos — ficha` documentan
   UI «CC BY-SA» + `Fuente: <source>` y API `source`/`revision_id`, conservando
   el resto y los endpoints.
5. `web/AGENTS.md`: `components/polls-attribution.tsx` descrito con `source` y
   `Fuente: <source>`, sin `oldid`/«Revisiones cargadas»/`revisión <id>`; los
   helpers/constantes de Wikipedia permanecen en `lib/polls.ts` para el BFF.
6. `web/README.md`: revisado, sin cambios (ya cumplía).
   El BFF (`gold.ts`/`polls.ts`/DTOs) no se tocó.

### Gates

```sh
cd web && pnpm test            # exit 0: 221 tests, 221 pass, 0 fail
cd web && pnpm lint            # exit 0 (eslint sin salida)
cd web && pnpm exec tsc --noEmit   # exit 0
cd /Users/javier/Developer/1poller && ./init.sh   # exit 0
# pytest: 378 passed in 33.85s · web tests: 221/221 · ruff/format/lint/alembic OK
# Summary: harness ready (18 warning(s) históricos)
```

Salidas completas:
`web-polls-t11-green1.txt`, `web-polls-t11-lint.txt`, `web-polls-t11-tsc.txt`
y `web-polls-t11-init.txt` en
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/`.

## Smoke HTTP (dev server existente en `:3000`, no se mató)

Base: revisión `1383194971`, 588 sondeos. `SOURCE_ID=4572`
(`EM-Analytics/Electomanía`), descubierto con
`docker compose -f ../docker-compose.yml exec -T db psql …`.

| Comprobación | Resultado |
| --- | --- |
| `GET /sondeos` → 200 | PASS |
| `/sondeos` contiene `CC BY-SA` | PASS |
| `/sondeos` no contiene `oldid=`, «Revisiones cargadas» ni `revisión ` | PASS |
| `GET /sondeos/4572` → 200 | PASS |
| `/sondeos/4572` contiene `Fuente:` y el literal `EM-Analytics/Electomanía` | PASS |
| `/sondeos/4572` no contiene `oldid=`, «Revisiones cargadas» ni `revisión ` | PASS |

Resumen: **7/7 PASS** (el estado 200 + 2×2 comprobaciones de contenido).

## SHAs finales

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `4d2ce6ad…bbb980` | sin cambios |
| `web/tests/docs.test.ts` | `297eab9d8c05df528ef6a3334fcef25452f54f9a403608eeea308dfc0d682e0c` | coincide |
| `web/tests/format.test.ts` | `dce45db3…4d1ec` | sin cambios |
| `web/tests/gold_contract.test.ts` | `769d3219…dc49ab` | sin cambios |
| `web/tests/gold_live.test.ts` | `11a8f492…1f26314` | sin cambios |
| `web/tests/hemicycle.test.ts` | `2fd4bed0…be2f9b` | sin cambios |
| `web/tests/logging.test.ts` | `c6ff8c54…ddbac10` | sin cambios |
| `web/tests/polls.test.ts` | `faa46199…641a0c02` | sin cambios |
| `web/tests/structure.test.ts` | `ecfb5dc82721083b1940e75ef51405949226940186597d768f77121e5dc2dd7a` | coincide |
| `web/tests/territory.test.ts` | `6dea22b6…c946f3e` | sin cambios |
| `specs/025_web_polls/tests.md` | `240dbe6d9a7d5a5eb1d57da1f9d61053ba2530a0b0dd7887c16eaef66367f098` | coincide |
| `progress/tests_web_polls.md` (contrato) | `e20a40b40300325c7d48b5cedb762dbc8ff3112ef249bacc52169faf4d5dbbe8` | sin cambios |

Los 8 tests no listados en la tabla del contrato coinciden exactamente;
inventario de 10 `.test.ts`, sin fixtures/snapshots/assets.

## Trazabilidad

- **R15** → `polls-attribution: CC BY-SA 4.0 licence and Fuente line without
  revisions`; `sondeos page: awaits searchParams…` (sin `attribution` ni
  `source`); `sondeos detail page…` (`source={poll.source}` sin `attribution`).
  El BFF conserva su atribución vía `buildPollAttribution`/
  `handleGetPollDetail`.
- **R27** → el test de `polls-attribution` (sin página de origen, «Revisiones
  cargadas», `oldid=` ni `revisión <id>`), el test de `web/AGENTS.md` y el de
  `web/README.md`.
- **R26** → `docs/db/gold.md maps /sondeos and /sondeos/[id] to gold.poll_flat`
  (UI `CC BY-SA` + `Fuente:`; API `source`/`revision_id`) y los tests de docs
  previos.
- R1–R14 y R16–R25 siguen cubiertos por T1–T10 sin cambios; suite 221/221.

## Estado y pendientes

- `specs/025_web_polls/tasks.md`: `T1–T10 [x]`; **`T11` queda `[ ]`** (la marca
  la refleja el leader tras el RED del generador y este GREEN). La feature sigue
  `in_progress`; no se marcó `done`.
- **Push/PR:** ninguno autorizado; sin commits, push ni operaciones de rama.

# Ciclo T12 — «Resumen del sondeo» con 6 métricas (GREEN)

- **Rama:** `feature/web-polls`, HEAD `68d5017`, working tree sin commits.
- **Alcance:** solo T12 GREEN (producción + docs R26). No se tocaron tests,
  contrato, BFF, DTOs, `web/AGENTS.md`, `ScopeSummaryCard`, las 8 métricas de
  turnout ni `feature_list.json`.
- **Contrato leído completo:** `progress/tests_web_polls.md` SHA-256
  `a95e79b104c10f9d8a3bd7023b4169a8f377bf31e55ee6269ec60fd671d39cd1`;
  `specs/025_web_polls/tests.md` SHA-256
  `d4aa24c6867f719b9af6f9f111a968080441c653dffea41bbb3a9a92b72d9956`.

## RED reproducido (antes de editar)

```sh
cd web && pnpm test   # exit 1
ℹ tests 221
ℹ pass 218
ℹ fail 3
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t12-red-impl.txt`.
Los 3 fallos son `AssertionError` (1 `polls.test.ts`, 2 `docs.test.ts`), sin
errores de sintaxis/módulo/entorno.

## GREEN (cambios mínimos)

1. `web/lib/polls.ts`: `buildPollSummaryMetrics` devuelve exactamente 6
   métricas en orden — `Encuestadora`, `Fuente` (sin `detail`), `Trabajo de
   campo`, `Muestra` (+ `entrevistas`), `Participación` (+ `estimada`) y
   `Escaños estimados` (+ `media de rangos` solo si `hasSeatRanges` y > 0).
   Retiradas `Elección` y `Revisión`; `"—"` sin detalle para nulos/cero.
   Eliminado el import ya no usado `formatElectionType` (el DTO conserva
   `electionType`/`revisionId`).
2. `docs/db/gold.md`: fila `Sondeos — ficha` con «resumen de 6 métricas»;
   resto de la fila y elecciones sin cambios.
3. `web/README.md`: `/sondeos/[id]` con «resumen de 6 métricas»; las
   «8 métricas» de participación/votos de elecciones se conservan.
4. Sin cambios en BFF, DTOs, `web/AGENTS.md`, `ScopeSummaryCard` ni tests.

### Gates

```sh
cd web && pnpm test            # exit 0: 221 tests, 221 pass, 0 fail
cd web && pnpm lint            # exit 0 (eslint sin salida)
cd web && pnpm exec tsc --noEmit   # exit 0
cd /Users/javier/Developer/1poller && ./init.sh   # exit 0
# pytest: 378 passed in 34.66s · web tests: 221/221 · ruff/format/lint/alembic OK
```

Salidas completas: `web-polls-t12-green.txt`, `web-polls-t12-lint.txt`,
`web-polls-t12-tsc.txt` y `web-polls-t12-init.txt` en
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/`.

## Smoke HTTP (dev server existente en `:3000`, no se mató)

Detalle real: `GET /sondeos/4572` (200), base revisión `1383194971`.

| Comprobación | Resultado |
| --- | --- |
| `/sondeos/4572` → 200 | PASS |
| Muestra las 6 etiquetas: `Encuestadora`, `Fuente`, `Trabajo de campo`, `Muestra`, `Participación`, `Escaños estimados` | PASS |
| No muestra `Revisión`, `Elección` ni `literal Wikipedia` | PASS |
| Conserva `Fuente:` (atribución) | PASS |
| `/sondeos` → 200 con `CC BY-SA` y sin `oldid=`/revisiones | PASS |

Resumen: **12/12 PASS** (estado + 6 etiquetas + ausencia + Fuente + listado).

## SHAs finales

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `4d2ce6ad…bbb980` | sin cambios |
| `web/tests/docs.test.ts` | `23456b047769efb495f91ee0214ee0db1ae6dfc0e2394bf6a77e4f39f4b8ecc9` | coincide |
| `web/tests/format.test.ts` | `dce45db3…4d1ec` | sin cambios |
| `web/tests/gold_contract.test.ts` | `769d3219…dc49ab` | sin cambios |
| `web/tests/gold_live.test.ts` | `11a8f492…1f26314` | sin cambios |
| `web/tests/hemicycle.test.ts` | `2fd4bed0…be2f9b` | sin cambios |
| `web/tests/logging.test.ts` | `c6ff8c54…ddbac10` | sin cambios |
| `web/tests/polls.test.ts` | `abd15ada76efbf5f9bd65f649f88f36c47e329a72027e9d25d5e947104bda879` | coincide |
| `web/tests/structure.test.ts` | `ab684002d97796cba2039d42727788061334ffd6daf8b11ec26160c22f97270e` | coincide |
| `web/tests/territory.test.ts` | `6dea22b6…c946f3e` | sin cambios |
| `specs/025_web_polls/tests.md` | `d4aa24c6867f719b9af6f9f111a968080441c653dffea41bbb3a9a92b72d9956` | coincide |
| `progress/tests_web_polls.md` (contrato) | `a95e79b104c10f9d8a3bd7023b4169a8f377bf31e55ee6269ec60fd671d39cd1` | sin cambios |

## Trazabilidad

- **R11** → `buildPollSummaryMetrics builds the six poll metrics` (orden exacto,
  `Fuente` sin detalle, sin `Elección`/`Revisión`, nulos/cero) y
  `sondeos detail page: …` (`summaryMetrics` con 6 métricas).
- **R26** → `docs/db/gold.md maps …` («6 métricas» en la ficha) y
  `web/README.md lists …` («6 métricas» del sondeo; «8 métricas» de elecciones).
- R1–R10, R12–R25 y R27 siguen cubiertos por T1–T11 sin cambios; suite 221/221.

## Estado y pendientes (T12)

- `specs/025_web_polls/tasks.md`: `T1–T11 [x]`; **`T12` queda `[ ]`** (la marca
  la refleja el leader). La feature sigue `in_progress`; no se marcó `done`.
- **Push/PR:** ninguno autorizado; sin commits, push ni operaciones de rama.

# Ciclo T13 — P0 de diseño y veracidad de datos (GREEN)

- **Rama:** `feature/web-polls`, HEAD `68d5017`, working tree sin commits.
- **Alcance:** solo T13 GREEN (producción). No se tocaron tests, contrato,
  docs, BFF de rutas/SQL (20 entradas/8 Route Handlers), `web/AGENTS.md` ni
  `feature_list.json`.
- **Contrato leído completo:** `progress/tests_web_polls.md` SHA-256
  `bb54d662c53c652f6f19c92accb14ce1226c0be5eb8deac3e1549e9b802d3293`;
  `specs/025_web_polls/tests.md` SHA-256
  `27afce4ef5504d23a468eb3ef882d5207781fcf88dee9d6e34f8bab70ec8b4a9`.

## RED reproducido (antes de editar)

```sh
cd web && pnpm test   # exit 1
ℹ tests 226
ℹ pass 210
ℹ fail 16
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t13-red-impl.txt`.
Los 16 fallos son `AssertionError` (10 `structure.test.ts`, 3 `polls.test.ts`,
1 `hemicycle.test.ts`, 2 `bff.test.ts`), sin errores de entorno.

## GREEN (cambios mínimos, 11 ficheros)

1. `scope-summary-card.tsx`: `<dl>` `grid grid-cols-2 content-start gap-x-4
   gap-y-5`; cada celda `min-w-0`; `<dd>` `break-words
   [overflow-wrap:anywhere]`.
2. `election-scope-view.tsx`: rejilla `xl:grid-cols-12` con
   `xl:col-span-8/4`; nuevas props `seatChartMajorityThreshold` y
   `resultsCollapseSeatless` reenviadas como `majorityThreshold` y
   `collapseSeatless`.
3. `index-table.tsx`: `hideBelow` admite `"xl"` (`hidden xl:table-cell`);
   flecha `<TableHead>`/`<TableCell>` con `hidden sm:table-cell`;
   `max-sm:pr-6` en la última columna de datos; subtítulo con `break-words
   [overflow-wrap:anywhere]`.
4. `web/app/sondeos/page.tsx`: `sample`/`turnout` con `hideBelow: "xl"`;
   `fieldwork: "sm"`; celda destacada `flex-col` + `sm:flex-row`.
5. `polls-pagination.tsx`: `<nav>` `flex-wrap`; `<ul>` `hidden sm:flex`;
   indicador compacto `sm:hidden` «Página X de Y».
6. `results-table.tsx`: `collapseSeatless?: boolean` (defecto `true`); filas
   directas cuando `!collapseSeatless || withSeats.length === 0`; `<details>`
   solo con `collapseSeatless && withSeats.length > 0`.
7. `web/lib/hemicycle.ts`: `computeMajorityGuide(totalSeats,
   majorityThreshold?)` con validación (null/no entero/≤0/≥total → `null`);
   sin segundo argumento conserva elecciones.
8. `seat-chart.tsx`: `majorityThreshold?: number | null` con fallback a
   `layout.majorityThreshold`; guía con el umbral efectivo; badge/texto ocultos
   si es `null`; sin `176` hardcodeado.
9. `web/lib/polls.ts`: `CONGRESS_*`, `computePollMajorityThreshold` (176 solo
   congress 340..360), `formatPollSeatChartDescription`
   (completa/parcial/fuera de rango/0) y `buildPollSeatChartSummary(results,
   electionType?)`; comentario «eight» → «six».
10. `web/app/api/_lib/polls.ts`: `loadPollDetail` pasa `poll.electionType`.
11. `web/app/sondeos/[id]/page.tsx`: `buildPollSeatChartSummary(poll.results,
    poll.electionType)`, `seatChartMajorityThreshold={seatSummary.majorityThreshold}`,
    `seatChartDescription={formatPollSeatChartDescription(seatSummary)}` y
    `resultsCollapseSeatless={false}`.

### Gates

```sh
cd web && pnpm test            # exit 0: 226 tests, 226 pass, 0 fail
cd web && pnpm lint            # exit 0
cd web && pnpm exec tsc --noEmit   # exit 0
cd web && pnpm build           # exit 0 (Next 16.5, 8 Route Handlers)
cd /Users/javier/Developer/1poller && ./init.sh   # exit 0
# pytest: 378 passed in 35.11s · web tests: 226/226 · ruff/format/lint/alembic OK
```

Salidas completas: `web-polls-t13-green.txt`, `-lint.txt`, `-tsc.txt`,
`-build.txt` y `-init.txt` en
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/`.

## Smoke HTTP (dev server `:3000`, no se mató)

IDs reales sobre la revisión `1383194971` (588 sondeos). **Nota de veracidad:**
en la base actual `4572` no es parcial: es EM-Analytics con **350 escaños
completos sin rangos**, por lo que R30 exige mostrar `176`; el parcial real es
`4577` (220 escaños). No se fuerza un resultado falso sobre `4572`.

| Comprobación | Resultado |
| --- | --- |
| `GET /sondeos/4572` → 200; `Mayoría absoluta: 176` (completo 350) | PASS |
| `4572` sin `Mayoría absoluta` 181/111; descripción de completa; 6 etiquetas; `Fuente:` | PASS |
| `GET /sondeos/4574` → 200; completo 360 con rangos → `176` (nunca 181) | PASS |
| `GET /sondeos/4577` → 200; parcial 220 → sin `Mayoría absoluta` y descripción «Proyección parcial de 220 escaños estimados: se omite la mayoría absoluta.» | PASS |
| `4577` muestra `PP` a `33,10 %` en la tabla principal (sin «Otras candidaturas»; `collapseSeatless=false`) y sin 111 de mayoría | PASS |
| `GET /sondeos/4573` → 200; conserva el literal R13 | PASS |
| `/sondeos?page=12` → 200; compacto «Página 12 de 24» (`sm:hidden`), nav `flex-wrap`, `<ul>` `hidden sm:flex` | PASS |
| Marcado: `hidden xl:table-cell` (Muestra/Participación), flecha `hidden sm:table-cell`, `max-sm:pr-6` | PASS |
| Ficha: `<dl>` `content-start gap-y-5`, celdas `min-w-0`, `<dd>` `break-words [overflow-wrap:anywhere]`, rejilla `xl:grid-cols-12` | PASS |

**Límite de verificación visual:** el navegador emparejado de `browse` no está
conectado en este entorno, así que no se pudieron medir `scrollWidth` reales a
390/1024/1440. Se documentan las comprobaciones de clases (que eliminan el
overflow estructural: wrap, colapso xl, stack móvil, min-w-0 + anywhere,
gap-y-5) y se **flagan las anchuras visuales para el reviewer/re-audit**.

## SHAs finales

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `3ec8e7f7f062b4880cc76ff678ee72d93443af13e03d2a7a2b766f28d5e74a50` | coincide |
| `web/tests/docs.test.ts` | `23456b047769efb495f91ee0214ee0db1ae6dfc0e2394bf6a77e4f39f4b8ecc9` | sin cambios |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` | sin cambios |
| `web/tests/gold_contract.test.ts` | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` | sin cambios |
| `web/tests/gold_live.test.ts` | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` | sin cambios |
| `web/tests/hemicycle.test.ts` | `6d42cc13e11c3b498b1ba4ba41b997c19bf01653d5baab3546b7f188479b5ead` | coincide |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | sin cambios |
| `web/tests/polls.test.ts` | `f3b4a82bb4f8e985146e2b4ff4a3ffa3b1c06527f424f2dcdca0efd8ab31b0bb` | coincide |
| `web/tests/structure.test.ts` | `1795596bb43a74a014e8fd3b59272df4a99da536f99625063aa1ed1ac9492643` | coincide |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | sin cambios |
| `specs/025_web_polls/tests.md` | `27afce4ef5504d23a468eb3ef882d5207781fcf88dee9d6e34f8bab70ec8b4a9` | coincide |
| `progress/tests_web_polls.md` (contrato) | `bb54d662c53c652f6f19c92accb14ce1226c0be5eb8deac3e1549e9b802d3293` | sin cambios |

## Trazabilidad

- **R28** → `scope-summary-card…`, `election-scope-view: 12-column row…`,
  `election-scope-view: forwards…` (grid xl, gaps, min-w-0, corte de palabras,
  props de umbral/colapso).
- **R29** → `mobile tables…`, `index-table: shadcn Card/Table…`, `sondeos
  page: IndexTable rows…`, `polls-pagination…` (colapso xl, flecha, padding,
  subtítulo, apilado y paginación compacta).
- **R30** → `computePollMajorityThreshold…`, `buildPollSeatChartSummary…`,
  `formatPollSeatChartDescription…`, `computeMajorityGuide accepts…`,
  `seat-chart: majorityThreshold prop…`, `results-table: poll mode…`,
  `handleGetPollDetail computes 176…`, `sondeos detail page…`.
- R1–R27 mantienen su cobertura de T1–T12 sin cambios; suite 226/226.

## Estado y pendientes (T13)

- `specs/025_web_polls/tasks.md`: `T1–T12 [x]`; **`T13` queda `[ ]`** (la marca
  la refleja el leader tras el RED del generador y este GREEN). La feature sigue
  `in_progress`; no se marcó `done`.
- **Push/PR:** ninguno autorizado; sin commits, push ni operaciones de rama.

# Corrección R29 — highlight en dos líneas y padding simétrico de cabecera

- **Rama:** `feature/web-polls`, HEAD `68d5017`, working tree sin commits.
- **Origen:** `progress/review_web_polls.md` required changes #2 (R29) y #3
  (nit de `max-sm:pr-6` en la cabecera). Solo se tocó producción; tests,
  contrato, docs, BFF y tasks intactos.
- **Contrato leído completo:** `progress/tests_web_polls.md` SHA-256
  `afeb5739116a521428bdf38af2fade8561a63027f13537fd4b27f394eeb511a7`;
  `specs/025_web_polls/tests.md` SHA-256
  `51891ac9aa7cb07ee52daf9332c575e0deca4c9207deb78a526dbf48e52f48d3`.

## RED reproducido (antes de editar)

```sh
cd web && pnpm test   # exit 1
ℹ tests 226
ℹ pass 224
ℹ fail 2
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-r29-red-impl.txt`.
Los 2 fallos son `AssertionError`: `sondeos page: IndexTable rows…` (highlight
de cuatro hijos) e `index-table: shadcn Card/Table…` (cabecera sin
`max-sm:pr-6`).

## GREEN (cambios mínimos)

1. `web/app/sondeos/page.tsx`: celda `highlight` con la estructura aprobada de
   dos líneas — contenedor `flex flex-col items-end gap-0.5 tabular-nums
   sm:flex-row sm:items-center sm:justify-end sm:gap-2`; fila superior
   `inline-flex max-w-full items-center gap-1.5 sm:gap-2` con punto `size-2`
   (`PARTY_FALLBACK_COLOR`) y `highlight.partyName` truncado; fila inferior
   `inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-2
   sm:text-sm` con `formatPercent`, separador `<span aria-hidden
   className="sm:hidden">·</span>` y `formatSeatsRange`.
2. `web/components/index-table.tsx`: la última `<TableHead>` de datos recibe
   `(column, index)` y `index === columns.length - 1 && "max-sm:pr-6"`,
   simétrico con la `<TableCell>`.

### Gates

```sh
cd web && pnpm test            # exit 0: 226 tests, 226 pass, 0 fail
cd web && pnpm lint            # exit 0
cd web && pnpm exec tsc --noEmit   # exit 0
cd web && pnpm build           # exit 0
cd /Users/javier/Developer/1poller && ./init.sh   # exit 0
# pytest: 378 passed in 36.52s · web tests: 226/226 · ruff/format/lint/alembic OK
```

Salidas completas: `web-polls-r29-green.txt`, `-lint.txt`, `-tsc.txt`,
`-build.txt` y `-init.txt` en
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/`.

## Smoke (dev server `:3000`, no se mató)

El navegador `browse` sigue sin conexión, así que se documenta la evidencia de
clases/estructura servida y se **flagan las anchuras visuales** para la
recomprobación P0-2 del reviewer.

| Comprobación | Resultado |
| --- | --- |
| Contenedor exterior de dos líneas (`gap-0.5`, `sm:flex-row`, `sm:justify-end`, `sm:gap-2`) | PASS |
| Fila superior `inline-flex max-w-full` con punto `size-2` y partido truncado | PASS |
| Fila inferior `text-xs … text-muted-foreground … sm:text-sm` con `%`, separador `sm:hidden` «·» y escaños | PASS |
| Orden verificado en el HTML: punto dentro de la fila superior, partido antes del `%`, separador tras el `%` | PASS |
| Última `<TableHead>` y última `<TableCell>` con `max-sm:pr-6` (simétricas) | PASS |
| `/sondeos?page=12` 200 con compacto «Página 12 de 24», nav `flex-wrap`, `<ul>` `hidden sm:flex` | PASS |
| Sin desbordamiento estructural: `max-w-full`/`truncate` en el partido, wrap de paginación y columnas xl | PASS (clase) |

## SHAs finales

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `3ec8e7f7f062b4880cc76ff678ee72d93443af13e03d2a7a2b766f28d5e74a50` | sin cambios |
| `web/tests/docs.test.ts` | `23456b047769efb495f91ee0214ee0db1ae6dfc0e2394bf6a77e4f39f4b8ecc9` | sin cambios |
| `web/tests/format.test.ts` | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` | sin cambios |
| `web/tests/gold_contract.test.ts` | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` | sin cambios |
| `web/tests/gold_live.test.ts` | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` | sin cambios |
| `web/tests/hemicycle.test.ts` | `6d42cc13e11c3b498b1ba4ba41b997c19bf01653d5baab3546b7f188479b5ead` | sin cambios |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | sin cambios |
| `web/tests/polls.test.ts` | `f3b4a82bb4f8e985146e2b4ff4a3ffa3b1c06527f424f2dcdca0efd8ab31b0bb` | sin cambios |
| `web/tests/structure.test.ts` | `4b1ff20479c6787a8e40bb26a55416ae5e95d14a0627b7e617797266a2a20565` | coincide |
| `web/tests/territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | sin cambios |
| `specs/025_web_polls/tests.md` | `51891ac9aa7cb07ee52daf9332c575e0deca4c9207deb78a526dbf48e52f48d3` | coincide |
| `progress/tests_web_polls.md` (contrato) | `afeb5739116a521428bdf38af2fade8561a63027f13537fd4b27f394eeb511a7` | sin cambios |

## Trazabilidad

- **R29** → `sondeos page: IndexTable rows link to /sondeos/[id] with the
  highlighted party` (dos líneas exactas, punto en la fila superior, partido
  antes del `%`, separador `sm:hidden`, `sm:justify-end`/`sm:gap-2`) e
  `index-table: shadcn Card/Table, scoped headers and empty state`
  (`max-sm:pr-6` en cabecera y celda de la última columna de datos).
- R1–R28 y R30 siguen cubiertos por T1–T13 sin cambios; suite 226/226.

## Estado y pendientes (corrección R29)

- No se marcó ninguna task (T1–T13 conservan su estado; el leader refleja esta
  corrección) ni la feature `done`. La feature sigue `in_progress`.
- **Push/PR:** ninguno autorizado; sin commits, push ni operaciones de rama.









