# Test contract — feature 23 `web_elections` (corrección R11: guía de mayoría)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec:** `specs/023_web_elections/{requirements,design,tasks}.md`,
  approved by the human on 2026-12-04. No gate is open.
- **Origin of this cycle:** `progress/review_web_elections.md` findings 1 and 2
  (CHANGES_REQUESTED). Finding 1: R11 lacks the dashed absolute-majority line in
  circles mode and no test covers it. Finding 2: `specs/023_web_elections/tests.md`
  claimed T9 was RED and lacked rows for T2/T4/T6/T8/T10/T11.
- **Scope of this handoff:** add the minimum R11 coverage for the dashed
  majority guide in `web/components/seat-hemicycle.tsx` (via a pure geometry
  helper) and refresh the traceability. **Only** `web/tests/structure.test.ts`,
  `web/tests/hemicycle.test.ts`, `specs/023_web_elections/tests.md` and this
  contract were touched. No production code, no `docs/**`, no `.agents/**`, no
  `web/AGENTS.md`, no `web/README.md`, no `package.json`.
- **Traceability table:** `specs/023_web_elections/tests.md` (R11 rows T5/T7
  updated; T2/T4/T6/T8/T10/T11 rows added; header states T1–T11 GREEN, only the
  new R11 coverage RED).

## R11 contract to implement (minimum, not style)

`web/lib/hemicycle.ts` must export:

```ts
/**
 * Radial angle (radians, pi = left, 0 = right, same convention as the dot
 * slots) of the dashed absolute-majority guide for a circle-mode hemicycle.
 * The line sits halfway between the `computeMajorityThreshold(totalSeats)`-th
 * seat and the next one, so the seats on its left reach the majority.
 * Returns null when totalSeats <= 0.
 */
export function computeMajorityGuide(totalSeats: number): number | null;
```

`web/components/seat-hemicycle.tsx`, inside the `mode === "circles"` branch of
the SVG, must render the guide as a `<line>` with `strokeDasharray` (shape
derived from `computeMajorityGuide`), without removing the existing
`<circle>` dots, the `Mayoría absoluta` badge or the central `escaños`
counter/legend. Color (`--text-muted` per `design.md:104`) and exact dash
pattern are left to the implementer; no style detail beyond the dashed line is
asserted.

## Deliverables / ownership inventory

The complete test surface is the eight files below (no fixtures, snapshots or
other assets exist under `web/tests/`). SHA-256 is over the **current bytes**
after this correction. `hemicycle.test.ts` and `structure.test.ts` are the only
files changed in this cycle; the other six keep their T1/T3/T5/T7/T9 bytes and
SHA exactly.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (R11) | `web/tests/hemicycle.test.ts` | 14170 | `165e1f3369629a833bc5f9bbf365335a9340bbc53fbab019a5ef6c3afb7712a1` |
| modify (R11) | `web/tests/structure.test.ts` | 24708 | `3902672c510a397b36041cee62f664bbd448982264f02d96b6a23a5d3a68df4e` |
| unchanged | `web/tests/bff.test.ts` | 23321 | `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (R11 rows + T2/T4/T6/T8/T10/T11 rows + header) |
| modify | `progress/tests_web_elections.md` | — | (this contract, refreshed for the R11 correction) |

- Previous baselines (before this correction):
  `hemicycle.test.ts` 12204 bytes,
  `8777d22a2c33c284cc795b5d455ed2d72fd912e97317203d77be9746f5efa239`;
  `structure.test.ts` 24299 bytes,
  `4577a5c91e0039713ca382f8ebd2f5c3ef25475f9036d1c7bfdb48830c9e7bce`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed in this cycle. `find web/tests -type f` returns exactly the eight
  `.test.ts` files above.

## Exact test changes

`web/tests/hemicycle.test.ts` — new test:

- `computeMajorityGuide marks the boundary after the majority seat` (R11):
  - asserts `typeof computeMajorityGuide === "function"`;
  - asserts `computeMajorityGuide(0) === null`;
  - for 350 (`CONGRESS`) and 25 seats, builds the dots and recovers the angle
    of the `majorityThreshold`-th dot and the next one with
    `atan2(viewBox.cy - cy, cx - viewBox.cx)`;
  - asserts the returned angle is their midpoint (±`1e-9`) and lies in
    `(0, pi)`. This pins the contract without hardcoded geometry constants and
    reuses the already-tested `buildHemicycleDots` ordering.

`web/tests/structure.test.ts` — assertions added to the existing test
`seat-hemicycle: circles for >= 25, half-donut below and an empty state` (R11):

- `computeMajorityGuide` is referenced;
- a `<line>` element is rendered;
- `strokeDasharray` is present (dashed guide);
- the `Mayoría absoluta` badge and the central `escaños` counter remain
  (non-regression of the existing pieces).

No other assertion was weakened or removed.

## Run command and working directory

```sh
cd web && pnpm test
```

(`node --env-file-if-exists=.env.local --test`, pnpm `web@0.1.0`.) Hermetic:
the checkout has no `.env.local`
(``.env.local not found. Continuing without it.``), no PostgreSQL/network is
used, and `gold_live.test.ts` keeps its 3 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 80
ℹ pass 75
ℹ fail 2
ℹ cancelled 0
ℹ skipped 3
```

Failing tests (missing behavior, not syntax/environment). Both are
`AssertionError`:

```text
✖ computeMajorityGuide marks the boundary after the majority seat (tests/hemicycle.test.ts:165:1)
  AssertionError [ERR_ASSERTION]: exporta computeMajorityGuide
  + actual - expected
  + 'undefined'
  - 'function'

✖ seat-hemicycle: circles for >= 25, half-donut below and an empty state (tests/structure.test.ts:497:1)
  AssertionError [ERR_ASSERTION]: calcula la guía de mayoría
    actual: '"use client"; ... <svg ...> ... {layout.dots.map((dot, index) => (<circle ... />))} ...'
    expected: /\bcomputeMajorityGuide\b/
```

Why RED is genuine and scoped:

- `web/lib/hemicycle.ts` does not export `computeMajorityGuide`; the first
  assertion fails before any comparison.
- `web/components/seat-hemicycle.tsx` renders only the `<circle>` dots and the
  badge; it references neither `computeMajorityGuide` nor a `<line>` /
  `strokeDasharray`.
- The other 75 tests stay GREEN (the 3 skips are the live `gold_live` tests
  without `DATABASE_URL`), so nothing else regressed.

## Coverage — R11 (this correction)

- **R11 — `totalSeats` points:** pre-existing
  `buildHemicycleDots places exactly the 350 Stitch seats`,
  `buildHemicycleDots handles 25 and 37 seat charts` and the `<circle>`
  assertion in `structure.test.ts`.
- **R11 — dashed absolute-majority line (`floor(totalSeats/2)+1`):** new
  `computeMajorityGuide marks the boundary after the majority seat` proves the
  guide angle sits after exactly the majority-th seat for 350 and 25 seats and
  is null at 0; the extended structure test proves a dashed `<line>` derived
  from that helper is rendered in circles mode.
- **R11 — central counter and party legend with `partyColor` fallback:** kept
  by the pre-existing assertions (`formatInteger(layout.totalSeats)`,
  `PARTY_FALLBACK_COLOR`, list of parties) plus the new non-regression checks
  for the badge and `escaños` counter.
- **Non-regression:** every other test file keeps its exact bytes/SHA (see the
  inventory), so R1–R25 remain covered by the GREEN suites.

## Prior cycles (GREEN, unchanged)

- T1 (`gold_contract`, `bff`, `structure`, `format`), T3 (`structure`), T5
  (`hemicycle`, `bff`, `gold_contract`, `gold_live`), T7 (`structure`,
  `hemicycle`), T9/T10 (`docs.test.ts`), T11 gate. Before this correction the
  suite was 79 tests / 76 pass / 0 fail / 3 skip. T1–T11 are `[x]` in
  `tasks.md`; consult `specs/023_web_elections/tests.md` for the full
  requirement ↔ test mapping.

## Handoff

- `leader` reads this whole contract, validates the RED above and forwards the
  exact unchanged artifacts to the implementer.
- The implementer reproduces the 2 RED failures before editing, then:
  1. exports `computeMajorityGuide(totalSeats): number | null` from
     `web/lib/hemicycle.ts` with the contract above;
  2. renders the dashed `<line>` in the circles branch of
     `web/components/seat-hemicycle.tsx`, keeping dots, badge, counter and
     legend;
  until `cd web && pnpm test && pnpm lint` are GREEN. It must not modify any
  test file, `specs/023_web_elections/tests.md` or this contract.
- Missing or incorrect coverage means STOP and return `tests_requested` to
  `leader`.

---

# Test contract — corrección de diseño (auditoría 2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,tasks}.md`
  (aprobado por el humano el 2026-12-04) y
  `progress/design_audit_web_elections.md`, hallazgos **1–5, 7, 9, 10, 11, 13 y
  14** más la guía de mayoría sobre los puntos (R11). No hay puerta abierta.
- **Origin of this cycle:** corrección de diseño pedida por el usuario sobre la
  feature 23 ya aprobada. No cambia el modelo de datos, la API ni el esquema.
- **Scope of this handoff:** tests herméticos y estructurales sobre el fuente
  para los 10 cambios de UI aprobados. **Solo** se tocó
  `web/tests/structure.test.ts`; además se actualizan
  `specs/023_web_elections/tests.md` y este contrato. No se tocó producción
  (`web/app/**`, `web/components/**`, `web/lib/**`), `web/package.json`,
  `docs/**` ni `web/AGENTS.md`. No hay assets, fixtures ni snapshots nuevos.

## Cambios cubiertos y aserción mínima

Todos los tests se añaden al final de `web/tests/structure.test.ts` (mismo
runner `node --test`, lectura del fuente con `read()`), después del test
`BFF boundary: detail page, components and 404 stay outside the data layer`.

| # | Cambio | Test (nombre exacto) | Aserción |
| --- | --- | --- | --- |
| 1 | Tablas móvil (índice y detalle) | `mobile tables: secondary columns collapse and the index date moves under the name` | `th` «Fecha» (índice) y «Votos» (detalle) con `hidden` + `sm:table-cell`; la primera `TableCell` del índice contiene `formatDate(`; el `<span>` de la mini-barra (`h-1.5`) con `hidden` + `sm:` |
| 2 | KPIs 2 columnas y sin bloque duplicado | `election detail: 2-column KPI grid and no duplicated turnout block` | token `grid-cols-2` sin prefijo `sm:`; «Censo» y «Votantes» aparecen exactamente 1 vez |
| 3 | Títulos únicos | `election detail: unique 'Resultados nacionales' and a 'Votos por candidatura' chart` | «Resultados nacionales» aparece 1 vez entre página y gráfico; el gráfico no lo repite y contiene «Votos por candidatura» 2 veces (título + estado vacío) |
| 4 | Badge de tipo duplicado | `elecciones page: no duplicated type badge when electionName is null` | si el índice conserva `<Badge>`, su guarda referencia `electionName` (`?`, `&&`, `!== null` o `Boolean(electionName)`); el badge puede eliminarse |
| 5 | Portada y «eyebrow» | `home page: seat-only results and no 'Última elección' eyebrow` | importa `@/lib/hemicycle.ts`, llama `selectVoteBarParties(standings)`; no hay `<Badge>` con «Última elección» y el texto queda después de `</h1>` |
| 6 | Contraste barra lateral | `app-shell: sidebar subtitle has no 60% opacity contrast` | no aparece `text-sidebar-foreground/\d+` (tampoco `/60`) |
| 7 | Micro-label 404 | `not-found page: no uppercase tracking-widest micro-label` | sin `uppercase` ni `tracking-widest` |
| 8 | Sombra en tarjetas | `card: no resting shadow` | `components/ui/card.tsx` sin `shadow-sm` |
| 9 | `h-screen` / `transition-all` | `app-shell and button: svh viewport and named transitions` | `app-shell.tsx` sin `min-h-screen` y con `min-h-svh`; `button.tsx` sin `transition-all` y con `transition-colors`/`opacity`/`transform`/`transition-[…]` |
| 10 | `th scope="col"` | `tables: every table header declares scope='col'` | en `app/elecciones/page.tsx` y `components/national-results-table.tsx`, nº de `scope="col"` = nº de `<TableHead` |
| 11 | Objetivo táctil menú | `site-nav: the 'Abrir menú' trigger is at least 44x44` | el bloque `<SheetTrigger>…</SheetTrigger>` contiene «Abrir menú» y `size-11` o `h-11` + `w-11` |
| 12 | Guía de mayoría encima | `seat-hemicycle: the majority guide paints above the seat dots` | el `<line>` aparece después de `layout.dots.map` (orden de pintado SVG); conserva `Mayoría absoluta` y `escaños` |

Notas de implementación para no romper los tests existentes:

- El índice debe conservar `electionName ?? formatElectionType(...)` (lo exige
  `elecciones page: force-dynamic Server Component over getElections`).
- La fecha bajo el nombre debe usar la llamada `formatDate(...)` dentro de la
  primera `TableCell` (no solo una variable); para no duplicarla en escritorio,
  ese contenedor debería ser `sm:hidden` (recomendado, no asertado).
- El gráfico debe mantener el literal «Votos por candidatura» en el título
  normal y en el del estado vacío.
- La guía de mayoría debe moverse **después** del `map` de `<circle>` dentro del
  `<svg>` (el orden del documento SVG es el orden de pintado).

## Run command and working directory

```sh
cd web && pnpm test
```

(`node --env-file-if-exists=.env.local --test`, pnpm `web@0.1.0`.) Hermético:
el checkout no tiene `.env.local` (``.env.local not found. Continuing without
it.``), no se usa PostgreSQL ni red, y `gold_live.test.ts` mantiene sus 3 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 92
ℹ pass 77
ℹ fail 12
ℹ cancelled 0
ℹ skipped 3
```

Failing tests (comportamiento/estructura ausente, no sintaxis):

| Test | `AssertionError` |
| --- | --- |
| `mobile tables: secondary columns collapse and the index date moves under the name` | `la columna Fecha se oculta en móvil` |
| `election detail: 2-column KPI grid and no duplicated turnout block` | `la rejilla de métricas es 2 columnas en móvil` |
| `election detail: unique 'Resultados nacionales' and a 'Votos por candidatura' chart` | `un único «Resultados nacionales» en la ficha` |
| `elecciones page: no duplicated type badge when electionName is null` | `el badge de tipo solo se pinta cuando hay un nombre propio` |
| `home page: seat-only results and no 'Última elección' eyebrow` | `filtra candidaturas con escaño` |
| `app-shell: sidebar subtitle has no 60% opacity contrast` | `sin opacidad sobre sidebar-foreground (contraste insuficiente)` |
| `not-found page: no uppercase tracking-widest micro-label` | `sin micro-label en mayúsculas` |
| `card: no resting shadow` | `la tarjeta no lleva sombra en reposo` |
| `app-shell and button: svh viewport and named transitions` | `sin min-h-screen` |
| `tables: every table header declares scope='col'` | `app/elecciones/page.tsx: todas las th declaran scope="col"` (0 ≠ 4) |
| `site-nav: the 'Abrir menú' trigger is at least 44x44` | `objetivo táctil ≥44×44 (size-11 o h-11 w-11)` |
| `seat-hemicycle: the majority guide paints above the seat dots` | `la guía se renderiza después (encima) del arco de puntos` |

Por qué el RED es genuino y acotado:

- Las 77 pruebas previas siguen en verde y los 3 skips son los `gold_live` sin
  `DATABASE_URL`; no se debilitó ni rompió ningún test existente.
- Cada fallo es una aserción de comportamiento/estructura sobre el fuente
  actual: la columna «Fecha» no tiene clases de ocultación, `grid-cols-2` solo
  existe como `sm:grid-cols-2`, «Resultados nacionales» aparece 3 veces, el
  badge es incondicional, la portada no importa `selectVoteBarParties`, el
  sidebar usa `/60`, el 404 usa `uppercase tracking-widest`, `Card` usa
  `shadow-sm`, `AppShell` usa `min-h-screen`, `Button` usa `transition-all`,
  las `th` no tienen `scope`, el disparador móvil mide 36×36 (`size-9`) y el
  `<line>` de mayoría se pinta antes de los `<circle>`.

## Coverage — corrección de diseño

- **R7/R14 (tablas móvil):** `mobile tables: …` (ocultación y fecha bajo el
  nombre) y `tables: every table header declares scope='col'`.
- **R10 (métricas):** `computeTurnoutBreakdown…` (ya en `hemicycle.test.ts`) +
  `election detail: 2-column KPI grid and no duplicated turnout block`.
- **R14/R15 (resultados, portada, barras):** `election detail: unique
  'Resultados nacionales'…`, `home page: seat-only results…`,
  `selectVoteBarParties keeps seat holders and caps the seatless fallback`
  (ya en `hemicycle.test.ts`).
- **R7 (índice):** `elecciones page: no duplicated type badge…`.
- **R2/R3 (shell, contraste, táctil):** `app-shell: sidebar subtitle has no 60%
  opacity contrast`, `site-nav: the 'Abrir menú' trigger is at least 44x44`,
  `app-shell and button: svh viewport and named transitions`.
- **R5/R9 (portada y 404):** `home page: seat-only results…`, `not-found page:
  no uppercase tracking-widest micro-label`.
- **R1/R4 (casa de estilo):** `card: no resting shadow`.
- **R11 (hemiciclo):** `seat-hemicycle: the majority guide paints above the
  seat dots`, además de las pruebas R11 ya existentes.
- **R24:** toda la suite hermética sigue ejecutándose con `cd web && pnpm test`.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` returns exactly these eight `.test.ts` files; there are
no fixtures, snapshots or other assets under `web/tests/`. **Only
`structure.test.ts` changed in this cycle**; the other seven keep their exact
SHA-256 from the previous contract.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (design correction) | `web/tests/structure.test.ts` | 33434 | `9b4c85ea47f432af4b6066f6bde32df14536870d4a5b65aa21d36b31ebf01289` |
| unchanged | `web/tests/bff.test.ts` | 23321 | `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/hemicycle.test.ts` | 14170 | `165e1f3369629a833bc5f9bbf365335a9340bbc53fbab019a5ef6c3afb7712a1` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (intro + sección «Corrección de diseño») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baseline: `structure.test.ts` 24708 bytes,
  `3902672c510a397b36041cee62f664bbd448982264f02d96b6a23a5d3a68df4e`.
- Inventory additions: none. Deletions: none.

## Handoff

- `leader` lee este contrato, valida el RED (92/77/12/3, exit 1) y traslada los
  artefactos **sin cambios** al `implementer`.
- El `implementer` reproduce los 12 fallos antes de editar, aplica los 10
  cambios de UI respetando las notas anteriores y deja
  `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Test contract — cierre de observaciones del reviewer (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04),
  `progress/review_web_elections.md` §«Observaciones menores» (veredicto
  `APPROVED`, observaciones no bloqueantes) y
  `progress/design_audit_web_elections.md` (hallazgos 4, 5 y 6). La petición
  explícita del usuario cierra las observaciones 1, 2, 3, 5 y 7. No hay puerta
  abierta.
- **Scope of this handoff:** tests herméticos y estructurales sobre el fuente
  para las observaciones del reviewer. **Solo** se tocaron
  `web/tests/structure.test.ts`, `web/tests/hemicycle.test.ts`,
  `specs/023_web_elections/tests.md` y este contrato. No se tocó producción
  (`web/app/**`, `web/components/**`, `web/lib/**`), `docs/**`,
  `web/AGENTS.md`, `web/package.json` ni `package-lock.json`. No hay assets,
  fixtures ni snapshots nuevos.
- **Observación 1 (documentación):** la prosa de
  `specs/023_web_elections/tests.md` decía que la corrección de diseño seguía
  en RED; se corrige a GREEN (evidencia del reviewer: 92 tests, 89 pass, 0
  fail, 3 skip) y la nueva sección «Cierre de observaciones del reviewer»
  recoge este ciclo RED.

## Requirement ↔ test mapping of this cycle

| Observación | `R<n>` | Test (ruta + nombre exacto) |
| --- | --- | --- |
| 2 — badge de tipo duplicado en el detalle | R7, R9 | `web/tests/structure.test.ts` → `election detail: the type is shown once (no badge above the h1)` |
| 3 — guía de mayoría legible | R11 | `web/tests/structure.test.ts` → `seat-hemicycle: the majority guide sits outside the dots and labels its threshold` |
| 7 — candidaturas sin escaño agrupadas | R14 | `web/tests/hemicycle.test.ts` → `splitSeatlessParties keeps seat holders visible and groups the rest`; `web/tests/structure.test.ts` → `national-results-table: seatless candidatures fold into 'Otras candidaturas'` |
| 5 — ciclo solo de tipos `lib/` ↔ `app/api/` | R18, R24 | `web/tests/structure.test.ts` → `lib modules never import from app/api` |
| 1 — prosa desfasada | — | `specs/023_web_elections/tests.md` (cabecera + nueva sección) |

## Exact test changes

`web/tests/hemicycle.test.ts` — one new test after
`selectVoteBarParties keeps seat holders and caps the seatless fallback`:

- `splitSeatlessParties keeps seat holders visible and groups the rest`:
  - asserts the export is a function;
  - with the existing `CONGRESS` fixture (5 parties with seats + `PACMA`),
    asserts `withSeats` ids `[1,2,3,4,5]` and `seatless` ids `[6]`, order
    preserved, `withSeats` all `seats > 0`, `seatless` all `seats === 0`;
  - all-seatless input → `withSeats: []` and the same `seatless` party;
  - `[]` → `{ withSeats: [], seatless: [] }`.
  - **Declared signature (to add in `web/lib/hemicycle.ts`):**

    ```ts
    export function splitSeatlessParties(
      standings: readonly NationalPartyStandingDto[],
    ): { withSeats: NationalPartyStandingDto[]; seatless: NationalPartyStandingDto[] };
    ```

    Pure, no mutation concerns asserted beyond order/content; `withSeats` =
    `seats > 0`, `seatless` = `seats === 0`.

`web/tests/structure.test.ts` — four new tests appended after
`seat-hemicycle: the majority guide paints above the seat dots`:

1. `election detail: the type is shown once (no badge above the h1)` (R7, R9):
   reads `app/elecciones/[id]/page.tsx`; extracts `<header>…</header>`, asserts
   the `<h1>` references `electionName`; asserts no `<Badge` appears before the
   `<h1>` inside the header; asserts the `<p>` subtitle after `</h1>` uses
   `formatDate(` and, **if** it uses `formatElectionType(`, it also references
   `electionName` (type only with a proper name). Minimum contract: with
   `electionName === null` the h1 is the type and the subtitle is only the
   date; with a name the subtitle may prefix `tipo · fecha`.
2. `seat-hemicycle: the majority guide sits outside the dots and labels its
   threshold` (R11): reads `components/seat-hemicycle.tsx`; asserts the
   `layout.dots.map(` block closes (`))}`) before the `<line`; asserts the
   source **after** `<line` references `majorityThreshold` (computed label,
   SVG `<text>` or HTML sibling); asserts the literal `176` does not appear
   anywhere (no hardcoded threshold). No geometry is imposed.
3. `national-results-table: seatless candidatures fold into 'Otras
   candidaturas'` (R14): reads `components/national-results-table.tsx`; asserts
   it uses `splitSeatlessParties`, `withSeats` and `seatless`; asserts a native
   `<details>` with `<summary>`, the visible rows (`withSeats.map`) appear
   before the `<details>`, the summary contains the literal «Otras
   candidaturas» and a `.length` count, and `seatless.map` is rendered after
   the `<details>` opening (inside the disclosure).
4. `lib modules never import from app/api` (R18, R24): walks every `.ts`/`.tsx`
   under `lib/` (`filesUnder`) and checks every import specifier
   (`from "…"`, `import("…")`, `import "…"`) does not match
   `(?:^|/)app/api(?:/|$)` (neither `../app/api/…` nor `@/app/api/…`). Shared
   DTOs must live in `lib/`; no specific filename is required.

No existing assertion was weakened or removed. The pre-existing tests
`seat-hemicycle: …` and `seat-hemicycle: the majority guide paints above the
seat dots` and all 92 prior tests remain untouched.

## Helper / fixtures

- No new fixtures or assets. The new unit test reuses the existing `CONGRESS`
  fixture and `Standing` type of `web/tests/hemicycle.test.ts`.
- New production helper under test: `splitSeatlessParties` (signature above).

## Run command and working directory

Canonical (as in `web/AGENTS.md`):

```sh
cd web && pnpm test
```

Hermetic RED run actually used for the evidence below:

```sh
cd web && node --test
```

(the `pnpm test` script is `node --env-file-if-exists=.env.local --test`). The
checkout currently contains a gitignored `.env.local` created at **14:21**
(outside this cycle; **not modified or deleted** by the test-generator), so
`pnpm test` loads `DATABASE_URL` and runs the 3 live tests against the local
Postgres: **97 tests, 92 pass, 5 fail, 0 skip, exit 1** (same 5 failures).
`node --test` is the hermetic proof: no env file, no PostgreSQL, no network,
and the 3 `gold_live` tests skip with `DATABASE_URL no está definida`.

## RED proof (actual, after this edit)

Command: `cd web && node --test` — **exit code 1**.

```text
ℹ tests 97
ℹ pass 89
ℹ fail 5
ℹ cancelled 0
ℹ skipped 3
ℹ todo 0
ℹ duration_ms 253.279375
```

Failing tests (missing behavior, not syntax/environment), all
`AssertionError`:

```text
✖ splitSeatlessParties keeps seat holders visible and groups the rest (tests/hemicycle.test.ts:367:1)
  AssertionError [ERR_ASSERTION]: exporta splitSeatlessParties
  + actual - expected
  + 'undefined'
  - 'function'

✖ election detail: the type is shown once (no badge above the h1) (tests/structure.test.ts:802:1)
  AssertionError [ERR_ASSERTION]: no hay badge de tipo sobre el h1
    actual: '<header className="space-y-3">\n  <Badge variant="secondary">\n    {formatElectionType(election.electionType)}\n  </Badge>\n  '
    expected: /<Badge\b/
    operator: 'doesNotMatch'

✖ seat-hemicycle: the majority guide sits outside the dots and labels its threshold (tests/structure.test.ts:841:1)
  AssertionError [ERR_ASSERTION]: rotula el umbral calculado junto a la guía
    actual: '<line ... strokeDasharray="5 5" ... /> ... {formatInteger(layout.totalSeats)} ...'
    expected: /\bmajorityThreshold\b/
    operator: 'match'

✖ national-results-table: seatless candidatures fold into 'Otras candidaturas' (tests/structure.test.ts:867:1)
  AssertionError [ERR_ASSERTION]: separa candidaturas con y sin escaño
    expected: /\bsplitSeatlessParties\b/
    operator: 'match'

✖ lib modules never import from app/api (tests/structure.test.ts:905:1)
  AssertionError [ERR_ASSERTION]: lib/hemicycle.ts importa ../app/api/_lib/elections.ts de app/api
    actual: '../app/api/_lib/elections.ts'
    expected: /(?:^|\/)app\/api(?:\/|$)/
    operator: 'doesNotMatch'
```

Why the RED is genuine and scoped:

- `web/lib/hemicycle.ts` has no `splitSeatlessParties` export (first assertion
  aborts with `'undefined' !== 'function'`).
- `web/app/elecciones/[id]/page.tsx:119-127` still renders a type `<Badge>`
  above the `h1` and an unconditional `formatElectionType(...) · date`
  subtitle; both conditions fail before any comparison.
- `web/components/seat-hemicycle.tsx` already paints the `<line>` after the
  dots map, so that part passes; there is no computed threshold label after
  the line (only badge `Mayoría absoluta:` in the card header and the total
  counter), which is the missing behavior.
- `web/components/national-results-table.tsx` maps all `standings` into the
  table and has no `<details>`/`<summary>`, no `splitSeatlessParties`.
- `web/lib/hemicycle.ts:2-3` imports `NationalPartyStandingDto`,
  `NationalResult` and `NationalSeat` from `../app/api/_lib/{elections,gold}.ts`,
  inverting the dependency (the rule fails only for `lib/`, components are
  allowed to import BFF DTOs).
- The other 89 runnable tests stay GREEN and the 3 skips are the live
  `gold_live` tests without `DATABASE_URL`; no existing test was weakened.

## Coverage — reviewer observations

- **R7/R9 (cabecera del detalle):** `election detail: the type is shown once
  (no badge above the h1)`.
- **R11 (guía de mayoría legible):** `seat-hemicycle: the majority guide sits
  outside the dots and labels its threshold`, además de
  `seat-hemicycle: the majority guide paints above the seat dots`,
  `seat-hemicycle: circles for >= 25, …` y
  `computeMajorityGuide marks the boundary after the majority seat`.
- **R14 (tabla completa con agrupación accesible):**
  `splitSeatlessParties keeps seat holders visible and groups the rest` y
  `national-results-table: seatless candidatures fold into 'Otras
  candidaturas'`.
- **R18/R24 (frontera y dependencias):** `lib modules never import from
  app/api`, junto a los tests de frontera BFF existentes.
- **R1–R25:** siguen cubiertos por la suite previa; este ciclo solo añade los
  cinco tests anteriores.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` returns exactly these eight `.test.ts` files; there
are no fixtures, snapshots or other assets under `web/tests/`. **Only
`structure.test.ts` and `hemicycle.test.ts` changed in this cycle**; the other
six keep their exact SHA-256 from the previous contract.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (reviewer follow-up) | `web/tests/hemicycle.test.ts` | 15610 | `1d1536449a57816b70dca89c2d8ae6661481cda517eb30236f9016338082bf2c` |
| modify (reviewer follow-up) | `web/tests/structure.test.ts` | 38158 | `ee96b05f89e884ac13e1aea07274b7d1e7e5f3ac5eff1eb2042b56d7027d35c5` |
| unchanged | `web/tests/bff.test.ts` | 23321 | `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Cierre de observaciones del reviewer») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baselines (before this cycle):
  `hemicycle.test.ts` 14170 bytes,
  `165e1f3369629a833bc5f9bbf365335a9340bbc53fbab019a5ef6c3afb7712a1`;
  `structure.test.ts` 33434 bytes,
  `9b4c85ea47f432af4b6066f6bde32df14536870d4a5b65aa21d36b31ebf01289`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed. Mtimes: `hemicycle.test.ts` and `structure.test.ts` after the
  production files (RED is the test-generator's; the implementer has not run
  yet).

## Handoff

- `leader` reads this contract, validates the hermetic RED (97/89/5/3, exit 1)
  and forwards the exact unchanged artifacts to the `implementer`.
- The `implementer` reproduces the 5 failures before editing, then:
  1. removes the type `<Badge>` above the detail `h1` and makes the subtitle
     type conditional on `electionName` (keep `electionName ?? tipo` and
     `formatDate(...)`);
  2. keeps the guide `<line>` outside the dots map and adds the computed
     threshold label (`majorityThreshold`, no literal `176`);
  3. adds `splitSeatlessParties` to `web/lib/hemicycle.ts` with the declared
     signature and uses it in `national-results-table.tsx` to render the seat
     holders always visible and the rest in `<details><summary>Otras
     candidaturas (N)</summary>…`;
  4. moves the shared DTOs out of `app/api/` (e.g. `web/lib/dto.ts`) so no
     `lib/` module imports from `app/api/`, updating the imports in
     `lib/`, pages, components and the BFF;
  until `cd web && pnpm test && pnpm lint` are GREEN. It must not modify any
  test file, `specs/023_web_elections/tests.md` or this contract.
- If the approved scope is not enough, this contract returns to `leader` as
  `REQUIREMENTS_MISSING`; no requirement is invented.

---

# Test contract — Barras >3 % nacional (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04) **sin cambios** y petición
  directa del usuario: el gráfico de barras «Votos por candidatura» solo debe
  mostrar los partidos que superan el **3 % nacional estricto** (`pct` nulo
  fuera); `voteBars` del payload de series aplica la misma regla; la tabla de
  resultados no cambia. No hay puerta abierta.
- **Origin of this cycle:** petición explícita del usuario sobre R14
  («principales candidaturas» del gráfico de barras) y R20 (`voteBars` del
  payload de series). No se modifica el spec, la API, el DTO ni el esquema.
- **Scope of this handoff:** tests herméticos/herméticos estructurales. **Solo**
  se tocan `web/tests/hemicycle.test.ts`, `web/tests/bff.test.ts`,
  `web/tests/structure.test.ts`, `specs/023_web_elections/tests.md` y este
  contrato. No se toca producción (`web/app/**`, `web/components/**`,
  `web/lib/**`), `docs/**`, `web/AGENTS.md`, `package.json` ni
  `pnpm-lock.yaml`. No hay assets, fixtures ni snapshots nuevos. No se toca
  `web/components/national-results-table.tsx` (otro agente puede estar
  editándolo en paralelo; sus tests se leen, no se modifican).

## Contrato de la función pura (a implementar en `web/lib/hemicycle.ts`)

```ts
export function selectNationalBarParties(
  standings: readonly NationalPartyStandingDto[],
  minPct = 3,
): NationalPartyStandingDto[];
```

- Incluye solo `pct !== null && pct > minPct` (el 3 exacto queda fuera; nulo
  queda fuera), con independencia de `seats`.
- Ordena por `votes DESC`, después `partyName ASC` y `partyId ASC` (mismos
  desempates que usa el resto de `hemicycle.ts`). No muta la entrada.
- `[]` de entrada → `[]`.
- `selectVoteBarParties` **no cambia**: sigue alimentando la tabla de portada
  (`app/page.tsx`) y su test previo debe seguir en verde.

Consumo esperado:

- `web/components/national-results-chart.tsx`:
  `const parties = selectNationalBarParties(standings);` (y deja de usar
  `selectVoteBarParties`).
- `web/app/api/_lib/elections.ts` (series): `voteBars: selectNationalBarParties(merged)`
  importado de `../../../lib/hemicycle.ts` (y deja de usar
  `selectVoteBarParties` en `voteBars`).
- La tabla (`components/national-results-table.tsx`, `app/page.tsx`,
  `app/elecciones/[id]/page.tsx`) **no usa** `selectNationalBarParties`.

## Exact test changes

`web/tests/hemicycle.test.ts` — dos tests nuevos tras
`selectVoteBarParties keeps seat holders and caps the seatless fallback`:

1. `selectNationalBarParties keeps only parties strictly above 3% by votes`
   (R14): exporta la función; fixture límite con `pct` `33.06`, `3.01` (dentro),
   `3`, `2.99`, `null` (fuera) y escaños variados → ids `[1, 2]`; todas
   `pct > 3`; lista desordenada por votos → orden `votes DESC`.
2. `selectNationalBarParties returns an empty list and accepts a custom threshold`
   (R14): `[]` → `[]`; `minPct = 10` y `minPct = 8` con `pct` `8` exacto fuera.

`web/tests/bff.test.ts`:

3. `series voteBars use the >3% national helper` (R20, estructural): lee
   `app/api/_lib/elections.ts`; importa `../../../lib/hemicycle.ts`, referencia
   `selectNationalBarParties` y `voteBars: selectNationalBarParties(merged)`, y
   no `voteBars: selectVoteBarParties(...)`.
4. `handleGetElectionSeries returns 200 with the seat and turnout payload`
   (R20, behavioral, existente): `voteBars` pasa de `[1,2,3,4,5]` a `[1,2,4,3]`
   y todas tienen `pct !== null && pct > 3` (el 1,65 % de Junts y el 0,41 % de
   PACMA quedan fuera; empate a 3 M entre VOX y Sumar resuelto por nombre).
5. `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold`
   (R20, existente): el caso sin escaños pasa de 6 a 4 `voteBars`
   (`[1,2,4,3]`, siguen todas con `seats === 0`).

`web/tests/structure.test.ts`:

6. `national-results-chart: BarChart inside ChartContainer with an empty state`
   (R14, existente ampliado): usa `selectNationalBarParties(standings)` y no
   `selectVoteBarParties`; conserva `ChartContainer`, `BarChart` vertical,
   estado vacío y frontera BFF.
7. `national results tables ignore the >3% bar filter` (R14, nuevo): la tabla
   conserva `splitSeatlessParties` y no referencia ni
   `selectNationalBarParties` ni `selectVoteBarParties`; `app/page.tsx` y
   `app/elecciones/[id]/page.tsx` no usan el nuevo filtro; la portada mantiene
   `selectVoteBarParties(standings)` para su tabla.

Ningún otro test se debilita ni se elimina. Las únicas expectativas existentes
que cambian son las dos de `voteBars` (puntos 4 y 5), porque el usuario cambió
explícitamente esa regla de comportamiento.

## Run command and working directory

```sh
cd web && pnpm test
```

Script: `node --env-file-if-exists=.env.local --test` (pnpm `web@0.1.0`).
El checkout contiene un `.env.local` gitignored (creado fuera de este ciclo,
**no modificado ni borrado**), por lo que los 3 tests live de
`gold_live.test.ts` se ejecutan contra el Postgres local y **pasan**: 0 skips.
Comando canónico para el implementer: el mismo `cd web && pnpm test`; también
vale `cd web && node --test` como prueba hermética sin `.env.local` (3 skips).

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 101
ℹ suites 0
ℹ pass 95
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 224.7145
```

Failing tests (comportamiento ausente, no sintaxis ni entorno):

| Test | Error literal |
| --- | --- |
| `series voteBars use the >3% national helper` (`bff.test.ts:234`) | `AssertionError [ERR_ASSERTION]: usa selectNationalBarParties` — el fuente de `elections.ts` importa `selectVoteBarParties` |
| `handleGetElectionSeries returns 200 with the seat and turnout payload` (`bff.test.ts:562`) | `AssertionError [ERR_ASSERTION]: solo pct > 3, con votos DESC y nombre ASC en el empate` — `actual: [1,2,3,4,5]`, `expected: [1,2,4,3]` |
| `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (`bff.test.ts:613`) | `AssertionError [ERR_ASSERTION]: sin escaños, voteBars filtra por pct > 3 y ordena por votos` — `actual: [1,2,4,3,5,6]`, `expected: [1,2,4,3]` |
| `selectNationalBarParties keeps only parties strictly above 3% by votes` (`hemicycle.test.ts:367`) | `AssertionError [ERR_ASSERTION]: exporta selectNationalBarParties` — `actual: 'undefined'`, `expected: 'function'` |
| `selectNationalBarParties returns an empty list and accepts a custom threshold` (`hemicycle.test.ts:440`) | `TypeError: selectNationalBarParties is not a function` (export ausente) |
| `national-results-chart: BarChart inside ChartContainer with an empty state` (`structure.test.ts:522`) | `AssertionError [ERR_ASSERTION]: filtra las barras por el umbral nacional del 3 %` — el gráfico importa `selectVoteBarParties` |

Por qué el RED es genuino y acotado:

- `web/lib/hemicycle.ts` todavía no exporta `selectNationalBarParties`.
- `web/components/national-results-chart.tsx` sigue llamando
  `selectVoteBarParties(standings)`.
- `web/app/api/_lib/elections.ts` sigue con
  `voteBars: selectVoteBarParties(merged)`, por lo que el payload real incluye
  Junts (1,65 %) y PACMA (0,41 %).
- El nuevo test de no regresión `national results tables ignore the >3% bar
  filter` pasa (la tabla no usa el filtro hoy): es un guardia, no un fallo
  esperado.
- Los otros 95 tests siguen en verde y los 3 live pasan con `.env.local`; no se
  debilitó ningún test existente.

## Coverage

- **R14 — gráfico de barras >3 %:** tests 1, 2, 6 y 7.
- **R20 — `voteBars` de series:** tests 3, 4 y 5.
- **R14 — no regresión de tablas (portada y detalle):** test 7.
- **R24:** la suite completa sigue ejecutándose con `cd web && pnpm test`.
- **R1–R25:** el resto de requisitos mantiene su cobertura previa; este ciclo
  solo añade/ajusta lo anterior.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Cambian
`bff.test.ts`, `hemicycle.test.ts` y `structure.test.ts`**; los otros cinco
conservan su SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (>3 %) | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| modify (>3 %) | `web/tests/hemicycle.test.ts` | 18425 | `aa21e01539bc9959af6b3e41a587544ad230796e60f34482d854dbf947fb43c4` |
| modify (>3 %) | `web/tests/structure.test.ts` | 39525 | `d37d0a2dc2aa840b6ec31256020ddaedfb06387cfcf25cc509436627ce7aaba6` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Barras >3 % nacional») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baselines (before this cycle):
  `bff.test.ts` 23321 bytes,
  `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9`;
  `hemicycle.test.ts` 15610 bytes,
  `1d1536449a57816b70dca89c2d8ae6661481cda517eb30236f9016338082bf2c`;
  `structure.test.ts` 38158 bytes,
  `ee96b05f89e884ac13e1aea07274b7d1e7e5f3ac5eff1eb2042b56d7027d35c5`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato, valida el RED (101/95/6/0, exit 1) y traslada los
  artefactos exactos y sin cambios al `implementer`.
- El `implementer` reproduce los 6 fallos antes de editar, después:
  1. añade `selectNationalBarParties` a `web/lib/hemicycle.ts` con el contrato
     anterior (filtro estricto `> minPct`, orden `votes DESC`, sin mutar);
  2. cambia `web/components/national-results-chart.tsx` a
     `selectNationalBarParties(standings)`;
  3. cambia `voteBars` en `web/app/api/_lib/elections.ts` a
     `selectNationalBarParties(merged)`;
  4. **no toca** la tabla ni `selectVoteBarParties`;
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Corrección de tipos del ciclo >3 % (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04), sin cambios. No hay puerta
  abierta.
- **Origin of this cycle:** `reviewer` devolvió CHANGES_REQUESTED por errores de
  TIPOS en `web/tests/hemicycle.test.ts` (líneas 425-428 y 446-447): seis
  llamadas a `standing({...})` omitían `seats`, y el helper exige
  `Pick<Standing, "seats" | "partyId" | "partyName" | "votes">`.
- **Scope of this handoff:** solo tests/docs de test. Se añadió `seats: 0` a las
  seis llamadas y se refrescó este contrato y `specs/023_web_elections/tests.md`.
  No se tocó producción (`web/app/**`, `web/components/**`, `web/lib/**`),
  `docs/**`, `.agents/**`, `web/package.json`, `pnpm-lock.yaml`, el spec (salvo
  `tests.md`) ni el estado de la feature. Sin git/gh mutante.

## Exact test change

`web/tests/hemicycle.test.ts` — solo dos fixtures:

- `selectNationalBarParties keeps only parties strictly above 3% by votes`: las
  cuatro llamadas del bloque `shuffled` (`partyId` 10–13) reciben `seats: 0`.
- `selectNationalBarParties returns an empty list and accepts a custom threshold`:
  las dos llamadas de `parties` (`partyId` 1 y 2) reciben `seats: 0`.

Sin cambios en aserciones, orden, semántica ni en el resto del test (el filtro
`> 3 %` no depende de `seats`, así que los ids esperados siguen igual).

## Run command and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

(El checkout tiene `.env.local`, así que los 3 live de `gold_live.test.ts` se
ejecutan y pasan: 0 skips.)

## GREEN proof (actual, after this edit)

```text
$ cd web && pnpm exec tsc --noEmit
TSC_EXIT=0
```

```text
$ cd web && pnpm test
ℹ tests 101
ℹ pass 101
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
EXIT=0
```

El ciclo >3 % queda GREEN: las 101 pruebas pasan (antes 95/6 en RED) y no hay
errores de tipos. No se debilitó ni eliminó ninguna aserción.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Solo cambia
`hemicycle.test.ts`** (bytes respecto al ciclo >3 %); los otros siete conservan
su SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (type fix) | `web/tests/hemicycle.test.ts` | 18485 | `41095f203416e3ad76668b8959a7605bc5eb9b2e2512d4b22c8c7e549bbc8426` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| unchanged | `web/tests/structure.test.ts` | 39525 | `d37d0a2dc2aa840b6ec31256020ddaedfb06387cfcf25cc509436627ce7aaba6` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Barras >3 %» a GREEN, nota de la corrección de tipos) |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baseline (before this correction): `hemicycle.test.ts` 18425 bytes,
  `aa21e01539bc9959af6b3e41a587544ad230796e60f34482d854dbf947fb43c4`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato y confirma el GREEN (101/101, `tsc` 0 errores).
- No queda trabajo de tests pendiente para este ciclo; el `reviewer` puede
  revalidar la trazabilidad R14/R20 en `specs/023_web_elections/tests.md`.

---

# Test contract — Filas enlazadas (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04) **sin cambios** y petición
  directa del usuario: cada fila de `/elecciones` debe ser clicable en toda su
  superficie (hoy solo lo son el nombre y la flecha). No hay puerta abierta.
- **Origin of this cycle:** petición explícita del usuario sobre R7 («enlazando
  cada entrada a `/elecciones/[id]`»). No cambia el modelo de datos, la API, el
  DTO ni el esquema.
- **Scope of this handoff:** test estructural en `web/tests/structure.test.ts`
  (lectura del fuente) y este contrato más `specs/023_web_elections/tests.md`.
  **No** se tocó producción (`web/app/**`, `web/components/**`, `web/lib/**`),
  `docs/**`, `.agents/**`, `web/package.json`, `pnpm-lock.yaml` ni el estado de
  la feature. Sin git/gh mutante. No hay assets, fixtures ni snapshots nuevos.

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R7 | T1 | `web/tests/structure.test.ts` → `elecciones page: each row is one stretched link with hover and focus feedback` |

## Exact test change

`web/tests/structure.test.ts` — un test nuevo al final del archivo, justo antes
de `lib modules never import from app/api`. Lee `app/elecciones/page.tsx`,
recorta el bloque `elections.map(` … `</TableBody>` y exige:

1. **Un único enlace por fila:** exactamente **una** aparición de
   `/elecciones/${` en el bloque del `.map` (`2 !== 1` hoy) y exactamente un
   `<Link>`.
2. **Enlace estirado:** el `<Link>` incluye `after:absolute` + `after:inset-0`
   (o, como equivalente explícito, las clases `absolute` e `inset-0`), y el
   `<TableRow>` que lo contiene lleva `relative`.
3. **Flecha no enlazada:** el bloque no contiene `aria-label=…Ver` (sin segundo
   enlace «Ver …»); conserva `<ArrowRight>` con `aria-hidden` como icono
   decorativo.
4. **Feedback de interacción:** el `TableRow` contiene `hover:` (admite
   `group-hover:`) y el bloque contiene `focus-within` o `focus-visible`.
5. **No regresión del índice:** no se modificó ni debilitó ninguna aserción
   existente; siguen en pie el estado vacío, la fecha en móvil, el badge
   condicional y la frontera BFF del test
   `elecciones page: force-dynamic Server Component over getElections`.

No se impone el color, el icono exacto ni el nombre de la clase de foco. La
implementación esperada (no asertada) es un `<Link>` con
`className="… after:absolute after:inset-0 …"` dentro de un
`<TableRow className="group relative … hover:… focus-within:…">`, con la flecha
como `<ArrowRight aria-hidden />` fuera del enlace.

## Run command and working directory

```sh
cd web && pnpm test
cd web && pnpm exec tsc --noEmit
```

`pnpm test` es `node --env-file-if-exists=.env.local --test` (pnpm `web@0.1.0`).
El checkout contiene un `.env.local` gitignored (creado fuera de este ciclo;
**no modificado ni borrado**), por lo que los 3 tests live de `gold_live.test.ts`
se ejecutan y pasan: 0 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 102
ℹ pass 101
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Único fallo (comportamiento ausente, no sintaxis ni entorno), `AssertionError`:

```text
test at tests/structure.test.ts:953:1
✖ elecciones page: each row is one stretched link with hover and focus feedback
  AssertionError [ERR_ASSERTION]: un único href /elecciones/${…} por fila (no dos enlaces)
  2 !== 1
      at TestContext.<anonymous> (file:///Users/javier/Developer/1poller/web/tests/structure.test.ts:961:10)
      actual: 2
      expected: 1
      operator: 'strictEqual'
```

Por qué el RED es genuino y acotado:

- `web/app/elecciones/page.tsx:72` y `:100` renderizan **dos** `<Link>` con
  `href={`/elecciones/${election.electionId}`}` por fila (nombre y flecha); la
  primera aserción falla con `2 !== 1` antes de evaluar el resto.
- El test no depende de ninguna función de producción ni de red/PostgreSQL:
  solo lee el fuente del índice.
- Los otros 101 tests siguen en verde (0 skips por `.env.local`); no se
  debilitó ninguna aserción existente.
- `cd web && pnpm exec tsc --noEmit` termina con **exit 0**.

## Coverage

- **R7 — fila completa clicable:** el test nuevo prueba el enlace único, el
  patrón de estiramiento y el `relative` de la fila.
- **R7 — flecha decorativa:** prueba que ya no hay segundo enlace «Ver …» y que
  la flecha conserva `aria-hidden`.
- **R7 — feedback:** prueba `hover:` en la fila y `focus-within`/
  `focus-visible`.
- **R8/R18 (no regresión):** el resto de aserciones del índice y la suite
  completa siguen en verde; solo el test nuevo está en RED.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Solo cambia
`structure.test.ts`** en este ciclo; los otros siete conservan su SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (filas enlazadas) | `web/tests/structure.test.ts` | 41735 | `babfae1e4ca5cbd68496d2d4f0a522c4b18c41e8d37e21e5a72a846ae0380d65` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/hemicycle.test.ts` | 18485 | `41095f203416e3ad76668b8959a7605bc5eb9b2e2512d4b22c8c7e549bbc8426` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Filas enlazadas») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baseline (before this cycle): `structure.test.ts` 39525 bytes,
  `d37d0a2dc2aa840b6ec31256020ddaedfb06387cfcf25cc509436627ce7aaba6`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato, valida el RED (102/101/1/0, exit 1, `tsc` 0) y
  traslada los artefactos **sin cambios** al `implementer`.
- El `implementer` reproduce el fallo antes de editar y en
  `web/app/elecciones/page.tsx`:
  1. deja un único `<Link href={`/elecciones/${election.electionId}`}>` por
     fila, estirado con `after:absolute after:inset-0`;
  2. pone `relative` (y el feedback `hover:` + `focus-within`/`focus-visible`)
     en el `<TableRow>`;
  3. elimina el segundo `<Link aria-label="Ver …">` y deja la flecha como
     `<ArrowRight aria-hidden />` decorativa;
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Test contract — Escala de barras 0–50 % (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04) **sin cambios** y petición
  directa del usuario: el eje X de «Votos por candidatura» es **0–50 %**; si el
  partido más votado supera el 50 %, el límite sube en pasos de 10 (51 → 60,
  62 → 70, 71 → 80, 100 → 100), y el porcentaje se rotula al final de cada
  barra. No hay puerta abierta.
- **Origin of this cycle:** petición explícita del usuario sobre R14 (gráfico de
  barras de resultados nacionales). No cambia el modelo de datos, la API, el
  DTO, el SQL ni el esquema.
- **Scope of this handoff:** solo tests + documentos de test. Se modifican
  `web/tests/hemicycle.test.ts` y `web/tests/structure.test.ts`; además
  `specs/023_web_elections/tests.md` y este contrato. **No** se toca producción
  (`web/app/**`, `web/components/**`, `web/lib/**`), `docs/**`, `.agents/**`,
  `web/package.json`, `pnpm-lock.yaml` ni el estado de la feature. Sin git/gh
  mutante. No hay assets, fixtures ni snapshots nuevos.
- **Aviso de concurrencia:** otro agente trabaja en
  `web/app/elecciones/page.tsx` (ciclo «Filas enlazadas», R7) y su test
  `elecciones page: each row is one stretched link with hover and focus feedback`
  vive en `structure.test.ts`. No se ha tocado: en la ejecución de este contrato
  ese test ya pasa. Solo se añaden aserciones al test del gráfico y un test
  nuevo en `hemicycle.test.ts`.

## Contrato de la función pura (a implementar en `web/lib/hemicycle.ts`)

```ts
export function computeVoteBarDomainMax(
  standings: readonly NationalPartyStandingDto[],
): number;
```

- `pct` nulo se ignora. Si no queda ningún `pct`, o el máximo es ≤ 50,
  devuelve `50`.
- Si el máximo supera 50, devuelve `Math.ceil(maxPct / 10) * 10`
  (51 → 60, 62 → 70, 71 → 80, 100 → 100).
- Es pura: no muta `standings`.

Consumo esperado en `web/components/national-results-chart.tsx`:

- importa `computeVoteBarDomainMax` de `@/lib/hemicycle.ts` (junto a
  `selectNationalBarParties`);
- `<XAxis type="number" domain={[0, computeVoteBarDomainMax(parties)]} … />`
  (mismo patrón exacto que asertan los tests: `domain={[0,
  computeVoteBarDomainMax(`);
- la `<Bar>` mide el porcentaje: `dataKey="pct"`, conservando `barSize={32}` e
  `isAnimationActive={false}`;
- dentro de `<Bar>…</Bar>` hay un
  `<LabelList dataKey="pct" position="right" formatter={formatPercent} />`
  (importado de `recharts` y `formatPercent` de `@/lib/format.ts`), para que el
  valor se vea al final de cada barra.

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R14 | T7 | `web/tests/hemicycle.test.ts` → `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50` |
| R14 | T7 | `web/tests/structure.test.ts` → `national-results-chart: BarChart inside ChartContainer with an empty state` (ampliado) |

## Exact test changes

`web/tests/hemicycle.test.ts` — un test nuevo antes de
`computeTurnoutBreakdown derives abstention from the summary`:

- `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50`:
  - cast tipado del módulo para que `tsc --noEmit` siga limpio mientras el
    export no existe (el contrato real es el `typeof === "function"`);
  - casos `33.06 → 50`, `50 → 50`, `51 → 60`, `62 → 70`, `71 → 80`,
    `100 → 100` con una sola candidatura fixture;
  - `[]` → `50`;
  - `[pct null, pct 62]` → `70` (el nulo se ignora).

`web/tests/structure.test.ts` — aserciones añadidas al final del test existente
`national-results-chart: BarChart inside ChartContainer with an empty state`
(no se añade un test nuevo; se conservan todas las aserciones previas,
incluidas `selectNationalBarParties(standings)` y la ausencia de
`selectVoteBarParties`):

- el fuente referencia `computeVoteBarDomainMax`;
- el `<XAxis>` contiene `type="number"` y
  `domain={[0, computeVoteBarDomainMax(`;
- el bloque `<Bar>…</Bar>` contiene `dataKey="pct"`, `barSize={32}` e
  `isAnimationActive={false}`;
- su `<LabelList>` contiene `dataKey="pct"`, `position="right"` y
  `formatPercent`.

No se debilitó ni eliminó ninguna aserción existente. El test ajeno
`elecciones page: …` y el resto de la suite quedan intactos.

## Run commands and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

`pnpm test` es `node --env-file-if-exists=.env.local --test` (pnpm
`web@0.1.0`). El checkout contiene un `.env.local` gitignored (creado fuera de
este ciclo; **no modificado ni borrado**), por lo que los 3 tests live de
`gold_live.test.ts` se ejecutan y pasan: 0 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 103
ℹ suites 0
ℹ pass 101
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 267.945125
```

Failing tests (comportamiento ausente, no sintaxis ni entorno), ambos
`AssertionError`:

```text
test at tests/hemicycle.test.ts:510:1
✖ computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50
  AssertionError [ERR_ASSERTION]: exporta computeVoteBarDomainMax
  + actual - expected
  + 'undefined'
  - 'function'
```

```text
test at tests/structure.test.ts:522:1
✖ national-results-chart: BarChart inside ChartContainer with an empty state
  AssertionError [ERR_ASSERTION]: calcula el máximo del eje a partir de los porcentajes
  expected: /\bcomputeVoteBarDomainMax\b/
```

Por qué el RED es genuino y acotado:

- `web/lib/hemicycle.ts` todavía no exporta `computeVoteBarDomainMax`; la
  primera aserción falla con `'undefined' !== 'function'`.
- `web/components/national-results-chart.tsx` sigue con `<XAxis … dataKey="votes"
  hide />`, `<Bar dataKey="votes">` y sin `LabelList`, por lo que las aserciones
  de dominio y rótulo son comportamiento ausente.
- Los otros 101 tests están en verde: incluido el test ajeno de filas
  enlazadas (`elecciones page: each row is one stretched link with hover and
  focus feedback`), que ya pasa con la implementación del otro agente.
- `cd web && pnpm exec tsc --noEmit` termina con **exit 0** (el único acceso al
  export ausente va por un cast tipado).

## Coverage

- **R14 — eje 0–50 % y pasos de 10:** `computeVoteBarDomainMax keeps a 0-50%
  axis and rounds up in tens above 50` (casos límite completos).
- **R14 — valor al final de la barra:** el test estructural del gráfico
  (`<LabelList dataKey="pct" position="right">` con `formatPercent`).
- **R14 — no regresión:** se conservan las aserciones previas del gráfico
  (`selectNationalBarParties(standings)`, sin `selectVoteBarParties`, estado
  vacío, frontera BFF) y el filtro >3 % que cubre
  `selectNationalBarParties keeps only parties strictly above 3% by votes`.
- **R24:** la suite completa sigue ejecutándose herméticamente con
  `cd web && pnpm test`.
- **R1–R25:** el resto de requisitos mantiene su cobertura previa; este ciclo
  solo añade lo anterior.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Cambian
`hemicycle.test.ts` y `structure.test.ts`**; los otros seis conservan su
SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (escala 0–50 %) | `web/tests/hemicycle.test.ts` | 20206 | `398505b3c5590a86dff6f529d0e93054d9b70b5d5823a48c86384e4a0af2df48` |
| modify (escala 0–50 %) | `web/tests/structure.test.ts` | 43289 | `3a366b0ac321823082295d2226ccfe51e58031d83b62d52a37b8e57ed92637c7` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Escala de barras 0–50 %») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Previous baselines (before this cycle):
  `hemicycle.test.ts` 18485 bytes,
  `41095f203416e3ad76668b8959a7605bc5eb9b2e2512d4b22c8c7e549bbc8426`;
  `structure.test.ts` 41735 bytes,
  `babfae1e4ca5cbd68496d2d4f0a522c4b18c41e8d37e21e5a72a846ae0380d65`.
  (La baseline de `structure.test.ts` es la del ciclo «Filas enlazadas», que ya
  estaba aplicada al empezar; este contrato no revierte ni altera su test.)
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato, valida el RED (103/101/2/0, exit 1) y `tsc` 0, y
  traslada los artefactos exactos y sin cambios al `implementer`.
- El `implementer` reproduce los 2 fallos antes de editar, después:
  1. añade `computeVoteBarDomainMax(standings)` a `web/lib/hemicycle.ts` con el
     contrato anterior;
  2. en `web/components/national-results-chart.tsx`:
     - incluye `pct` en cada fila de `data` (el rótulo lo necesita) y pasa la
       barra a `dataKey="pct"`;
     - pone `domain={[0, computeVoteBarDomainMax(parties)]}` en el `<XAxis>`
       (mantiene `type="number"`, puede seguir oculto);
     - añade `<LabelList dataKey="pct" position="right"
       formatter={formatPercent} />` dentro del `<Bar>` e importa `LabelList`
       de `recharts` y `formatPercent` de `@/lib/format.ts`;
     - conserva `barSize={32}`, `isAnimationActive={false}`, el filtro
       `selectNationalBarParties` y el estado vacío;
  3. **no toca** el BFF, `app/page.tsx` ni `app/elecciones/page.tsx` (otro
     agente trabaja en este último); la tabla de resultados queda cubierta por
     la ampliación posterior de este mismo ciclo (sección «Ampliación: mini
     barras adaptativas»);
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Ampliación — mini-barras adaptativas (mismo ciclo 0–50 %, 2026-12-04)

- **Feature:** `id 23` `web_elections`, status `in_progress`. Sin cambio de spec.
- **Approved scope:** petición directa del usuario: las mini-barras de la tabla
  «Resultados nacionales» (`web/components/national-results-table.tsx`) dejan
  de dibujar `pct` sobre 100 y usan la **misma escala adaptativa** que el
  gráfico (0–50 %, con pasos de 10 por encima de 50). Esta sección **amplía y
  prevalece** sobre la sección «Escala de barras 0–50 %» anterior; el resto de
  este contrato sigue vigente.
- **Scope of this handoff:** solo tests + documentos de test. Se modifican
  `web/tests/hemicycle.test.ts` y `web/tests/structure.test.ts`; además
  `specs/023_web_elections/tests.md` y este contrato. **No** se toca producción,
  `docs/**`, `.agents/**`, `package.json`, `pnpm-lock.yaml` ni el estado de la
  feature. Sin git/gh mutante. No hay assets, fixtures ni snapshots nuevos.

## Contrato de la segunda función pura (en `web/lib/hemicycle.ts`)

```ts
export function computeVoteBarWidthPct(
  pct: number | null,
  domainMax: number,
): number;
```

- `pct` nulo o ≤ 0 → `0`; `domainMax <= 0` → `0`.
- En otro caso, `Math.min(100, (pct / domainMax) * 100)`.
- Es pura; no redondea (el test compara con dos decimales).

Consumo esperado en `web/components/national-results-table.tsx`:

- calcula el dominio una sola vez con **todas** las `standings` de la tabla
  (`computeVoteBarDomainMax(standings)`, incluidas las del desplegable «Otras
  candidaturas»), no con el subconjunto de cada fila;
- pasa ese `domainMax` a `PartyRow`;
- el ancho de la barra es
  `width: `${computeVoteBarWidthPct(party.pct, domainMax)}%``;
- se elimina el cálculo directo actual
  `width: `${Math.min(100, Math.max(0, pct))}%`` sobre el `pct` del partido.

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R14 | T7 | `web/tests/hemicycle.test.ts` → `computeVoteBarWidthPct scales the mini bars against the adaptive domain` |
| R14 | T7 | `web/tests/structure.test.ts` → `national-results-table: mini bars use the adaptive 0-50% scale` |

## Exact test changes

`web/tests/hemicycle.test.ts` — un test nuevo justo después de
`computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50`:

- `computeVoteBarWidthPct scales the mini bars against the adaptive domain`:
  - cast tipado del módulo para que `tsc --noEmit` siga limpio mientras el
    export no existe (el contrato real es el `typeof === "function"`);
  - casos `(33.06, 50) → 66.12`, `(62, 70) → 88.57`, `(12.33, 50) → 24.66`,
    `(100, 100) → 100`, `(0, 50) → 0`, `(-5, 50) → 0`, `(null, 50) → 0`,
    `(50, 0) → 0`, comparando `Number(width.toFixed(2))`.

`web/tests/structure.test.ts` — test nuevo
`national-results-table: mini bars use the adaptive 0-50% scale` (no se toca
ninguna aserción existente, incluidas las del ciclo de observaciones y las del
test ajeno de filas enlazadas):

- el fuente referencia `computeVoteBarDomainMax` y `computeVoteBarWidthPct`;
- contiene `computeVoteBarDomainMax(standings)` (dominio con las standings
  completas);
- contiene `computeVoteBarWidthPct(… domainMax)` (ancho con el helper y el
  dominio);
- el `style` incluye `width: `${computeVoteBarWidthPct(`;
- no contiene `Math.min(100, Math.max(0, pct))` ni `width: `${pct}%``.

## Run commands and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

`pnpm test` es `node --env-file-if-exists=.env.local --test` (pnpm
`web@0.1.0`). El checkout tiene un `.env.local` gitignored (creado fuera de
este ciclo; **no modificado ni borrado**), así que los 3 live de
`gold_live.test.ts` corren y pasan: 0 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 105
ℹ pass 101
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Los 4 fallos son los dos de la cobertura 0–50 % del gráfico (aún sin
implementar) y estos dos nuevos, todos `AssertionError` de comportamiento
ausente:

```text
test at tests/hemicycle.test.ts:563:1
✖ computeVoteBarWidthPct scales the mini bars against the adaptive domain
  AssertionError [ERR_ASSERTION]: exporta computeVoteBarWidthPct
  + actual - expected
  + 'undefined'
  - 'function'
```

```text
test at tests/structure.test.ts:622:1
✖ national-results-table: mini bars use the adaptive 0-50% scale
  AssertionError [ERR_ASSERTION]: importa y usa computeVoteBarDomainMax
  expected: /\bcomputeVoteBarDomainMax\b/
```

Por qué el RED es genuino y acotado:

- `web/lib/hemicycle.ts` no exporta `computeVoteBarWidthPct` (ni
  `computeVoteBarDomainMax` todavía).
- `web/components/national-results-table.tsx` solo importa
  `splitSeatlessParties` y dibuja el ancho con
  `width: `${Math.min(100, Math.max(0, pct))}%``; no hay dominio ni helper.
- Los otros 101 tests están en verde (incluido el test ajeno de filas
  enlazadas); no se debilitó ninguna aserción.
- `cd web && pnpm exec tsc --noEmit` termina con **exit 0** (los accesos a los
  exports ausentes van por casts tipados).

## Coverage

- **R14 — ancho adaptativo:** `computeVoteBarWidthPct scales the mini bars
  against the adaptive domain` (casos límite y dominio inválido) y el test
  estructural de la tabla (dominio desde las standings completas, ancho desde
  el helper, sin `pct/100`).
- **R14 — no regresión:** se conservan las aserciones previas de la tabla
  (`splitSeatlessParties`, `withSeats`/`seatless`, `<details>`/`<summary>`,
  «Otras candidaturas», formato `es-ES` y estado vacío) y del gráfico.
- **R24:** la suite completa sigue ejecutándose herméticamente con
  `cd web && pnpm test`.
- **R1–R25:** sin cambios de cobertura; este ciclo solo añade lo anterior.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Cambian
`hemicycle.test.ts` y `structure.test.ts`**; los otros seis conservan su
SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (mini-barras) | `web/tests/hemicycle.test.ts` | 21713 | `ea1211b99ebc3d22bfc427813a91efdab29b79ce5d5f4bf4375b5023a077476b` |
| modify (mini-barras) | `web/tests/structure.test.ts` | 44589 | `3a430f54c3e3078bae896f09f6c42dd8601e895601f0e4597b31e3fee1d0b03a` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (sección «Escala de barras 0–50 %» ampliada) |
| modify | `progress/tests_web_elections.md` | — | (esta ampliación) |

- Previous baselines (before this amendment): `hemicycle.test.ts` 20206 bytes,
  `398505b3c5590a86dff6f529d0e93054d9b70b5d5823a48c86384e4a0af2df48`;
  `structure.test.ts` 43289 bytes,
  `3a366b0ac321823082295d2226ccfe51e58031d83b62d52a37b8e57ed92637c7`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato (sección anterior + esta ampliación), valida el RED
  (105/101/4/0, exit 1) y `tsc` 0, y traslada los artefactos exactos y sin
  cambios al `implementer`.
- El `implementer` reproduce los 4 fallos antes de editar, después:
  1. añade `computeVoteBarDomainMax` y `computeVoteBarWidthPct` a
     `web/lib/hemicycle.ts` con los contratos de este documento;
  2. aplica la escala 0–50 % al gráfico (`national-results-chart.tsx`, sección
     anterior);
  3. en `national-results-table.tsx`: importa ambos helpers, calcula
     `computeVoteBarDomainMax(standings)` con las standings completas, pasa el
     `domainMax` a `PartyRow` y pinta el ancho con
     `computeVoteBarWidthPct(party.pct, domainMax)`;
  4. **no toca** el BFF ni `app/page.tsx`/`app/elecciones/page.tsx` (otro
     agente trabaja en este último);
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Ampliación — tooltip de votos en es-ES (mismo ciclo 0–50 %, 2026-12-04)

- **Feature:** `id 23` `web_elections`, status `in_progress`. Sin cambio de spec.
- **Approved scope:** petición directa del usuario: el tooltip del gráfico
  mostraba «Votos8,161,117» (pegado y en formato inglés). Debe mostrar
  «8.161.117 votos» (formato `es-ES`, miles con punto, sufijo «votos»). Esta
  sección amplía las dos anteriores del ciclo 0–50 % y prevalece sobre ellas.
- **Scope of this handoff:** solo tests + documentos de test. Se modifica
  `web/tests/structure.test.ts`; además `specs/023_web_elections/tests.md` y
  este contrato. **No** se toca producción (`web/app/**`, `web/components/**`,
  `web/lib/**`), `docs/**`, `.agents/**`, `package.json`, `pnpm-lock.yaml` ni el
  estado de la feature. Sin git/gh mutante. No hay assets, fixtures ni
  snapshots nuevos.

## Contrato estructural (a implementar en `national-results-chart.tsx`)

- `components/national-results-chart.tsx` importa `formatInteger` de
  `@/lib/format.ts`.
- El `ChartTooltip` pasa un `ChartTooltipContent` con `formatter` que llama a
  `formatInteger(value)` y añade el literal `votos`, de forma que el texto sea
  `8.161.117 votos` (sin pegar el nombre «Votos» a la cifra).
- No se exige tocar `components/ui/chart.tsx` ni ningún `gap-`: al usar
  `formatter`, el contenido por defecto (nombre + valor) deja de renderizarse,
  así que la aserción mínima que impide volver a «Votos8.161.117» es que el
  formatter exista, use `formatInteger` y añada «votos».

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R14 | T7 | `web/tests/structure.test.ts` → `national-results-chart: tooltip formats votes in es-ES with a 'votos' suffix` |

## Exact test changes

`web/tests/structure.test.ts` — un test nuevo después de
`national-results-chart: BarChart inside ChartContainer with an empty state`:

- importa `formatInteger` desde `@/lib/format.ts`;
- extrae la etiqueta `<ChartTooltipContent …>` y exige `formatter=`, una
  llamada `formatInteger(` y el literal `votos` (case-insensitive) dentro de
  ella.

No se añade test unitario de `formatInteger`: ya lo cubre `format.test.ts`
(«24.743.612»); duplicarlo no aportaría nada. No se debilitó ni eliminó ninguna
aserción existente.

## Run commands and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (pnpm
`web@0.1.0`); el `.env.local` gitignored ya existente hace correr y pasar los 3
live de `gold_live.test.ts` (0 skips).

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 106
ℹ pass 101
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Fallo nuevo (comportamiento ausente, no sintaxis ni entorno), `AssertionError`:

```text
test at tests/structure.test.ts:596:1
✖ national-results-chart: tooltip formats votes in es-ES with a 'votos' suffix
  AssertionError [ERR_ASSERTION]: importa formatInteger de @/lib/format.ts
  expected: /import\s*\{[^}]*\bformatInteger\b[^}]*\}\s*from\s*["']@\/lib\/format\.ts["']/
```

Los otros 4 fallos son los RED ya abiertos del ciclo 0–50 %
(`computeVoteBarDomainMax`, `computeVoteBarWidthPct`, el dominio/rótulo del
gráfico y las mini-barras de la tabla). Los 101 tests restantes están en verde,
incluido el test ajeno de filas enlazadas; no se debilitó ninguna aserción.
`cd web && pnpm exec tsc --noEmit` termina con **exit 0**.

## Coverage

- **R14 — tooltip legible:** `national-results-chart: tooltip formats votes in
  es-ES with a 'votos' suffix` (formatter con `formatInteger` y «votos»).
- **R14 — no regresión:** la aserción del formatter convive con las del
  dominio/rótulo (sección anterior) y con el resto del test del gráfico.
- **R24:** la suite completa sigue ejecutándose herméticamente con
  `cd web && pnpm test`.
- **R1–R25:** sin cambios de cobertura; este ciclo solo añade lo anterior.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Solo cambia
`structure.test.ts`** en esta ampliación; los otros siete conservan su SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (tooltip) | `web/tests/structure.test.ts` | 45548 | `19bb40cfa1225831604a6848f7680aa8a5c9bd474e126cb0519833c192c97d36` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/hemicycle.test.ts` | 21713 | `ea1211b99ebc3d22bfc427813a91efdab29b79ce5d5f4bf4375b5023a077476b` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (sección «Escala de barras 0–50 %» ampliada) |
| modify | `progress/tests_web_elections.md` | — | (esta ampliación) |

- Previous baseline (before this amendment): `structure.test.ts` 44589 bytes,
  `3a430f54c3e3078bae896f09f6c42dd8601e895601f0e4597b31e3fee1d0b03a`.
- Inventory additions: none. Deletions: none. No test asset was created or
  removed.

## Handoff

- `leader` lee este contrato, valida el RED (106/101/5/0, exit 1) y `tsc` 0, y
  traslada los artefactos exactos y sin cambios al `implementer`.
- El `implementer` reproduce los 5 fallos antes de editar y, en
  `web/components/national-results-chart.tsx`:
  1. importa `formatInteger` de `@/lib/format.ts`;
  2. pasa un `formatter` a `ChartTooltipContent` que devuelva
     `${formatInteger(value as number)} votos`;
  además de la escala 0–50 % y las mini-barras de las secciones anteriores;
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Test contract — Recorte ponytail (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` en el checkout compartido
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04) **sin cambios** y petición
  directa del usuario (`ponytail-review`) antes de commitear: eliminar
  duplicación sin cambiar comportamiento. No hay puerta abierta.
- **Scope of this handoff:** solo tests + documentos de test. Se modifican
  `web/tests/hemicycle.test.ts` y `web/tests/structure.test.ts`; además
  `specs/023_web_elections/tests.md` y este contrato. **No** se toca producción
  (`web/app/**`, `web/components/**`, `web/lib/**`), `docs/**`, `.agents/**`,
  `web/package.json`, `pnpm-lock.yaml`, ni el estado de la feature. Sin git/gh
  mutante. Sin assets, fixtures ni snapshots nuevos.

## Cambios y contrato

1. **`selectVoteBarParties` eliminado.** Su filtro de escaños duplica
   `splitSeatlessParties`. Se borra el test
   `selectVoteBarParties keeps seat holders and caps the seatless fallback` de
   `web/tests/hemicycle.test.ts`. El fixture `CONGRESS` y el tipo `Standing` se
   conservan (los usan otros tests).
2. **Portada.** `web/app/page.tsx` usa
   `const { withSeats } = splitSeatlessParties(standings)` y alimenta la tabla
   con `withSeats`. El test
   `home page: seat-only results and no 'Última elección' eyebrow` exige
   `splitSeatlessParties(standings)` y `withSeats`, y prohíbe
   `selectVoteBarParties` tanto en `app/page.tsx` como en `lib/hemicycle.ts`.
   El guardia `national results tables ignore the >3% bar filter` pasa a exigir
   `splitSeatlessParties(standings)` en la portada.
3. **DTOs sin re-export.** `web/app/api/_lib/gold.ts` ya no tiene
   `export type { NationalResult, NationalSeat }`. `web/app/api/_lib/elections.ts`
   ya no re-exporta `TurnoutBreakdownDto`, `ElectionSummaryDto` ni
   `NationalPartyStandingDto`.
4. **Parseo compartido.** `handleGetElectionDetail` y `handleGetElectionSeries`
   llaman al helper común **`loadElectionContext`** (nombre exacto fijado aquí),
   que concentra `parseElectionId`, `parseSeatMethod` y `getElectionById` una
   sola vez. Los handlers no repiten ninguno de los tres.

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R14 | T7 | `web/tests/structure.test.ts` → `home page: seat-only results and no 'Última elección' eyebrow` |
| R14 | T7 | `web/tests/structure.test.ts` → `national results tables ignore the >3% bar filter` |
| R18, R24 | T5 | `web/tests/structure.test.ts` → `BFF: DTOs are not re-exported and detail/series share loadElectionContext` |

## Exact test changes

`web/tests/hemicycle.test.ts`:

- eliminado el test
  `selectVoteBarParties keeps seat holders and caps the seatless fallback`
  (y su comentario). `CONGRESS` y `Standing` siguen usándose en el resto del
  archivo.

`web/tests/structure.test.ts`:

- `home page: seat-only results and no 'Última elección' eyebrow`: exige
  `/\bsplitSeatlessParties\b/`, `/\bsplitSeatlessParties\s*\(\s*standings\s*\)/`
  y `/\bwithSeats\b/`; prohíbe `/\bselectVoteBarParties\b/` en `app/page.tsx` y
  en `lib/hemicycle.ts`. Conserva las aserciones del «eyebrow».
- `national results tables ignore the >3% bar filter`: la última aserción pasa
  de `selectVoteBarParties(standings)` a `splitSeatlessParties(standings)`.
- nuevo test
  `BFF: DTOs are not re-exported and detail/series share loadElectionContext`:
  - `gold.ts` no casa `/export\s+type\s*\{[^}]*\bNational(?:Result|Seat)\b/`;
  - `elections.ts` no casa el patrón `export type { … Dto }` para
    `TurnoutBreakdownDto`, `ElectionSummaryDto` ni `NationalPartyStandingDto`;
  - declara `loadElectionContext` (`function` o `const`);
  - `parseElectionId(`, `parseSeatMethod(` y `getElectionById(` aparecen
    exactamente 1 vez cada uno en `elections.ts`;
  - `loadElectionContext(` aparece al menos 2 veces (las dos llamadas), además
    de la declaración.

Ninguna otra aserción se debilita ni se elimina.

## Run commands and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (pnpm
`web@0.1.0`). El `.env.local` gitignored ya existente hace correr y pasar los 3
live de `gold_live.test.ts`: 0 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 106
ℹ pass 103
ℹ fail 3
ℹ skipped 0
```

Los 3 fallos son exactamente las aserciones nuevas (comportamiento ausente, no
sintaxis ni entorno), todos `AssertionError`:

```text
test at tests/structure.test.ts:816:1
✖ home page: seat-only results and no 'Última elección' eyebrow
  AssertionError [ERR_ASSERTION]: usa splitSeatlessParties
  expected: /\bsplitSeatlessParties\b/

test at tests/structure.test.ts:1041:1
✖ national results tables ignore the >3% bar filter
  AssertionError [ERR_ASSERTION]: la portada mantiene la agrupación por escaños para su tabla
  expected: /\bsplitSeatlessParties\s*\(\s*standings\s*\)/

test at tests/structure.test.ts:1148:1
✖ BFF: DTOs are not re-exported and detail/series share loadElectionContext
  AssertionError [ERR_ASSERTION]: gold.ts ya no re-exporta NationalResult/NationalSeat
  expected: /export\s+type\s*\{[^}]*\bNational(?:Result|Seat)\b/
  operator: 'doesNotMatch'
```

Por qué el RED es genuino y acotado:

- `web/app/page.tsx:25,51` sigue importando y llamando `selectVoteBarParties`;
  no existe `splitSeatlessParties` en la portada.
- `web/app/api/_lib/gold.ts:4` todavía re-exporta `NationalResult`/`NationalSeat`.
- `web/app/api/_lib/elections.ts` todavía re-exporta los tres DTOs y repite
  `parseElectionId`/`parseSeatMethod`/`getElectionById` en ambos handlers.
- El resto de la suite (103 tests) sigue en verde, incluidos los 3 live con
  `.env.local`; no se debilitó nada.
- `cd web && pnpm exec tsc --noEmit` termina con **exit 0**.

## Coverage

- **R14 — portada solo con escaños:** `home page: seat-only results…` y
  `national results tables ignore the >3% bar filter`.
- **R14 — sin API duplicada:** el test unitario eliminado deja de exigir
  `selectVoteBarParties`; `splitSeatlessParties` ya lo cubre
  `splitSeatlessParties keeps seat holders visible and groups the rest` y los
  tests estructurales de la tabla.
- **R18, R24 — una sola fuente para DTOs y parseo:** el nuevo test BFF.
- **R1–R25:** el resto mantiene su cobertura previa.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Cambian
`hemicycle.test.ts` y `structure.test.ts`**; los otros seis conservan su
SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (ponytail) | `web/tests/hemicycle.test.ts` | 20711 | `b0ea2ff65c05246bdfd49d531bb676336542f38560bf8be624856dad92bdbcc5` |
| modify (ponytail) | `web/tests/structure.test.ts` | 47515 | `29276ba4f639353d3d75ed361b9f485c3850a7d930aac505d3b35e07589176e9` |
| unchanged | `web/tests/bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Recorte ponytail») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Baselines previas (antes de este ciclo): `hemicycle.test.ts` 21713 bytes,
  `ea1211b99ebc3d22bfc427813a91efdab29b79ce5d5f4bf4375b5023a077476b`;
  `structure.test.ts` 45548 bytes,
  `19bb40cfa1225831604a6848f7680aa8a5c9bd474e126cb0519833c192c97d36`.
- Inventory additions: none. Deletions: ninguno de assets (solo se eliminó un
  `test(...)` dentro de `hemicycle.test.ts`; el archivo sigue presente). No hay
  fixtures, snapshots ni assets.

## Handoff

- `leader` lee este contrato, valida el RED (106/103/3/0, exit 1, `tsc` 0) y
  traslada los artefactos **sin cambios** al `implementer`.
- El `implementer` reproduce los 3 fallos antes de editar y:
  1. en `web/lib/hemicycle.ts` elimina `selectVoteBarParties`;
  2. en `web/app/page.tsx` usa
     `const { withSeats } = splitSeatlessParties(standings)` y pasa `withSeats`
     a `NationalResultsTable`;
  3. en `web/app/api/_lib/gold.ts` elimina el `export type { NationalResult,
     NationalSeat }` (el `import type` interno se queda si hace falta);
  4. en `web/app/api/_lib/elections.ts` elimina los tres re-exports de DTOs y
     extrae `loadElectionContext(rawId, rawMethod, reader)` con
     `parseElectionId`, `parseSeatMethod` y `getElectionById`; ambos handlers
     llaman al helper;
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.

---

# Test contract — Layout sin barras (2026-12-04)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/web-elections` en el checkout compartido
  `/Users/javier/Developer/1poller`.
- **Approved spec / scope:** `specs/023_web_elections/{requirements,design,
  tasks}.md` (aprobado por el humano el 2026-12-04) y **enmienda directa del
  usuario de este mismo ciclo**: se elimina el gráfico de barras de
  `/elecciones/[id]`. No hay puerta abierta. El layout final es:
  - **Fila 1:** hemiciclo a la izquierda (`lg:col-span-8`) y ficha compacta a la
    derecha (`lg:col-span-4`) en una rejilla `lg:grid-cols-12`; apilados en
    móvil.
  - **Fila 2:** «Resultados nacionales» (tabla) a ancho completo debajo.
  - **Sin barras:** no se importa ni monta `NationalResultsChart`; se elimina
    `web/components/national-results-chart.tsx`, `selectNationalBarParties` y
    `voteBars` del payload de series. Se conservan `computeVoteBarDomainMax` y
    `computeVoteBarWidthPct` para las mini-barras de la tabla.
- **Esta sección sustituye** al borrador anterior del mismo ciclo (barras +
  tabla en una fila): prevalece el layout sin barras.
- **Scope of this handoff:** solo tests y documentos de test. Se modifican
  `web/tests/structure.test.ts`, `web/tests/bff.test.ts` y
  `web/tests/hemicycle.test.ts`; además `specs/023_web_elections/tests.md` y este
  contrato. **No** se toca producción (`web/app/**`, `web/components/**`,
  `web/lib/**`), `docs/**`, `.agents/**`, `web/package.json`, `pnpm-lock.yaml`
  ni el estado de la feature. Sin git/gh mutante. No hay assets, fixtures ni
  snapshots nuevos.

## Requirement ↔ test mapping

| Requirement | Task | Test (ruta + nombre exacto) |
| --- | --- | --- |
| R9 | T7 | `web/tests/structure.test.ts` → `election detail page: force-dynamic Server Component over the BFF services` (ampliado: prohíbe el gráfico) |
| R10 | T7 | `web/tests/structure.test.ts` → `election detail: compact single-card KPI grid with a 2-column dl` (antes `election detail: 2-column KPI grid and no duplicated turnout block`) |
| R9, R11 | T7 | `web/tests/structure.test.ts` → `election detail: hemiciclo and ficha share a 12-column desktop row` (nuevo) |
| R9, R14 | T7 | `web/tests/structure.test.ts` → `election detail: results table spans the full width below the hemiciclo row` (nuevo) |
| R14 | T7 | `web/tests/structure.test.ts` → `election detail: unique 'Resultados nacionales' without the bar chart` (antes `… and a 'Votos por candidatura' chart`) |
| R14 | T7 | `web/tests/structure.test.ts` → `results tables keep every candidature and the detail page has no bar chart` (antes `national results tables ignore the >3% bar filter`) |
| R14 | T7 | `web/tests/structure.test.ts` → `national-results-table: shadcn Table, em-dash fallback and empty state`; `national-results-table: mini bars use the adaptive 0-50% scale` (sin cambios) |
| R14 | T7 | `web/tests/hemicycle.test.ts` → `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50`; `computeVoteBarWidthPct scales the mini bars against the adaptive domain` (sin cambios) |
| R20 | T5 | `web/tests/bff.test.ts` → `handleGetElectionSeries returns 200 with the seat and turnout payload`; `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (ampliados: sin `voteBars`) |

## Exact test changes

`web/tests/structure.test.ts`:

- **Retirados** `national-results-chart: BarChart inside ChartContainer with an
  empty state` y `national-results-chart: tooltip formats votes in es-ES with a
  'votos' suffix` (el componente desaparece). También se quita
  `components/national-results-chart.tsx` de la lista del test de frontera
  `BFF boundary: detail page, components and 404 stay outside the data layer`.
- `election detail page: force-dynamic Server Component over the BFF services`:
  se sustituyen las aserciones de import/montaje del gráfico por
  `doesNotMatch(page, /national-results-chart|NationalResultsChart|NationalResultsBarChart/)`.
- `election detail: compact single-card KPI grid with a 2-column dl`: extrae el
  bloque `<dl>…</dl>` y exige `<dl>` con `grid-cols-2` sin prefijo, `<dt>` y
  `<dd>` dentro, ninguna `<Card>` dentro del `<dl>` (las métricas ya no son 8
  tarjetas), exactamente una `<Card>` en la página, las 8 etiquetas (Censo,
  Votantes, Participación, Abstención, Votos válidos, Votos a candidaturas,
  Votos en blanco, Votos nulos), Censo/Votantes sin duplicar y `tabular-nums`.
- `election detail: hemiciclo and ficha share a 12-column desktop row`: exige
  `lg:grid-cols-12`, ausencia de `grid-cols-12` sin prefijo (apilado móvil),
  `<div … lg:col-span-8>` envolviendo `<SeatHemicycle` y `lg:col-span-4` junto a
  la `<Card>` de la ficha.
- `election detail: results table spans the full width below the hemiciclo row`:
  la tabla va después del hemiciclo, su contexto no lleva `col-span-1…11` (ancho
  completo) y la página no referencia el gráfico de barras.
- `election detail: unique 'Resultados nacionales' without the bar chart`: un
  único «Resultados nacionales» y ausencia de «Votos por candidatura» /
  `NationalResultsChart` / `NationalResultsBarChart`.
- `results tables keep every candidature and the detail page has no bar chart`:
  la tabla conserva `splitSeatlessParties`; `lib/hemicycle.ts` ya no exporta
  `selectNationalBarParties`; el detalle no monta barras y la portada mantiene
  `splitSeatlessParties(standings)`.

`web/tests/bff.test.ts`:

- **Retirado** `series voteBars use the >3% national helper`.
- `SeriesBody` pierde `voteBars`.
- `handleGetElectionSeries returns 200 …`: la lista exacta de claves pasa a 7
  (`electionId`, `majorityThreshold`, `method`, `seatChartMode`, `seats`,
  `totalSeats`, `turnout`) y añade `"voteBars" in body === false`.
- `handleGetElectionSeries maps the seat chart mode …`: se eliminan las
  aserciones de `voteBars` y se añade `"voteBars" in missing === false`.

`web/tests/hemicycle.test.ts`:

- **Retirados** `selectNationalBarParties keeps only parties strictly above 3%
  by votes` y `selectNationalBarParties returns an empty list and accepts a
  custom threshold`. Se conservan `computeVoteBarDomainMax …` y
  `computeVoteBarWidthPct …` y el fixture `CONGRESS`/tipo `Standing`.

Ninguna otra aserción se debilita ni se elimina: títulos únicos, tabla,
mini-barras, `splitSeatlessParties`, filas enlazadas y docs siguen cubiertos.

## Run commands and working directory

```sh
cd web && pnpm exec tsc --noEmit
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (pnpm
`web@0.1.0`). El `.env.local` gitignored ya existente hace correr y pasar los 3
live de `gold_live.test.ts`: 0 skips.

## RED proof (actual, after this edit)

Command: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 103
ℹ pass 95
ℹ fail 8
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Los 8 fallos son exactamente la cobertura nueva (comportamiento ausente, no
sintaxis ni entorno), todos `AssertionError`:

```text
test at tests/bff.test.ts:535:1
✖ handleGetElectionSeries returns 200 with the seat and turnout payload
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  ... 'turnout',
  +   'voteBars'
    ]
  actual: [ 'electionId', 'majorityThreshold', 'method', 'seatChartMode',
            'seats', 'totalSeats', 'turnout', 'voteBars' ]
  expected: [ 'electionId', 'majorityThreshold', 'method', 'seatChartMode',
              'seats', 'totalSeats', 'turnout' ]

test at tests/bff.test.ts:575:1
✖ handleGetElectionSeries maps the seat chart mode at the 25-seat threshold
  AssertionError [ERR_ASSERTION]: sin barras tampoco hay voteBars
  true !== false

test at tests/structure.test.ts:426:1
✖ election detail page: force-dynamic Server Component over the BFF services
  AssertionError [ERR_ASSERTION]: la ficha ya no importa ni monta el gráfico de barras
  expected: /national-results-chart|NationalResultsChart|NationalResultsBarChart/
  operator: 'doesNotMatch'

test at tests/structure.test.ts:657:1
✖ election detail: compact single-card KPI grid with a 2-column dl
  AssertionError [ERR_ASSERTION]: las métricas viven en un <dl>

test at tests/structure.test.ts:696:1
✖ election detail: hemiciclo and ficha share a 12-column desktop row
  AssertionError [ERR_ASSERTION]: rejilla de 12 columnas en escritorio
  expected: /\blg:grid-cols-12\b/

test at tests/structure.test.ts:720:1
✖ election detail: results table spans the full width below the hemiciclo row
  AssertionError [ERR_ASSERTION]: la ficha no monta el gráfico de barras

test at tests/structure.test.ts:740:1
✖ election detail: unique 'Resultados nacionales' without the bar chart
  AssertionError [ERR_ASSERTION]: la ficha ya no titula ni monta el gráfico de barras

test at tests/structure.test.ts:1002:1
✖ results tables keep every candidature and the detail page has no bar chart
  AssertionError [ERR_ASSERTION]: lib/hemicycle.ts ya no exporta selectNationalBarParties
```

Por qué el RED es genuino y acotado:

- `web/app/api/_lib/elections.ts` sigue devolviendo `voteBars` en el payload de
  series; las dos aserciones de claves/ausencia fallan.
- `web/app/elecciones/[id]/page.tsx` sigue importando y montando
  `NationalResultsBarChart`, renderiza 8 `<Card>` (una por métrica en un
  `metrics.map`) y no tiene rejilla de 12 columnas.
- `web/lib/hemicycle.ts` sigue exportando `selectNationalBarParties`.
- Los otros 95 tests están en verde (0 skips con `.env.local`); no se debilitó
  ninguna aserción existente.
- `cd web && pnpm exec tsc --noEmit` termina con **exit 0**.

## Coverage

- **R9/R11 — hemiciclo y ficha en la misma fila:** `election detail: hemiciclo
  and ficha share a 12-column desktop row` (8 + 4 columnas, rejilla solo `lg`).
- **R10 — ficha compacta:** `election detail: compact single-card KPI grid with a
  2-column dl` (una Card, dl de 2 columnas, dt/dd, 8 métricas).
- **R9/R14 — tabla a ancho completo y sin barras:** `election detail: results
  table spans the full width below the hemiciclo row`,
  `election detail: unique 'Resultados nacionales' without the bar chart`,
  `results tables keep every candidature and the detail page has no bar chart`.
- **R20 — payload de series sin `voteBars`:** los dos tests del handler.
- **R14 — no regresión:** tabla (`national-results-table: …`) y mini-barras
  (`computeVoteBarDomainMax`/`computeVoteBarWidthPct`) intactas.
- **R24:** la suite completa sigue ejecutándose con `cd web && pnpm test`.
- **R1–R25:** el resto mantiene su cobertura previa; solo se retira la del
  gráfico eliminado.

## Ownership inventory (complete, current bytes)

`find web/tests -type f` devuelve exactamente estos ocho `.test.ts`; no hay
fixtures, snapshots ni otros assets bajo `web/tests/`. **Cambian `bff.test.ts`,
`hemicycle.test.ts` y `structure.test.ts`**; los otros cinco conservan su
SHA-256.

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| modify (layout sin barras) | `web/tests/bff.test.ts` | 23209 | `205799b7d566cdbc108fc88592d0cc7d74927eae1223374c066dde2132b584ab` |
| modify (layout sin barras) | `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| modify (layout sin barras) | `web/tests/structure.test.ts` | 45779 | `3ed70a3244ff06aca3d08ddf76f208471f092a945fcd21558281841fd02e8cc1` |
| unchanged | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| unchanged | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| unchanged | `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| unchanged | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| unchanged | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modify | `specs/023_web_elections/tests.md` | — | (cabecera + sección «Layout sin barras») |
| modify | `progress/tests_web_elections.md` | — | (esta sección) |

- Baselines previas (antes de este ciclo): `bff.test.ts` 24420 bytes,
  `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757`;
  `hemicycle.test.ts` 20711 bytes,
  `b0ea2ff65c05246bdfd49d531bb676336542f38560bf8be624856dad92bdbcc5`;
  `structure.test.ts` 47515 bytes,
  `29276ba4f639353d3d75ed361b9f485c3850a7d930aac505d3b35e07589176e9`.
- Inventory additions: none. Deletions: none de assets. Se retiran cinco casos
  de test (dos del gráfico y uno de `voteBars` en `bff`, dos de
  `selectNationalBarParties` en `hemicycle`); los archivos siguen presentes.

## Handoff

- `leader` lee este contrato, valida el RED (103/95/8/0, exit 1) y `tsc` 0, y
  traslada los artefactos exactos y sin cambios al `implementer`.
- El `implementer` reproduce los 8 fallos antes de editar y:
  1. elimina `web/components/national-results-chart.tsx` y su import/montaje en
     `app/elecciones/[id]/page.tsx`;
  2. sustituye las 8 `<Card>` por una sola `<Card>` con `<dl className="grid
     grid-cols-2 …">` y un `<div><dt>{label}</dt><dd>{value}</dd>…</div>` por
     métrica (conserva las 8 etiquetas, valores, detalles y `tabular-nums`);
  3. envuelve hemiciclo (`lg:col-span-8`) y ficha (`lg:col-span-4`) en
     `<section className="grid gap-4 lg:grid-cols-12">` y deja la tabla
     «Resultados nacionales» a ancho completo debajo;
  4. elimina `selectNationalBarParties` de `web/lib/hemicycle.ts` y `voteBars`
     de `web/app/api/_lib/elections.ts`; conserva `computeVoteBarDomainMax` y
     `computeVoteBarWidthPct`;
  hasta `cd web && pnpm test && pnpm lint` en verde. No puede modificar tests,
  `specs/023_web_elections/tests.md` ni este contrato.
- Si el alcance aprobado no basta para un test seguro, este contrato vuelve al
  `leader` como `REQUIREMENTS_MISSING`; no se inventan requisitos.
