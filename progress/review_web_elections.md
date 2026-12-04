# Review — feature 23 `web_elections`

**Verdict:** APPROVED

Revisión **READ-ONLY** final del working tree de `feature/web-elections`
(sin commits), 2026-12-04, sobre el delta posterior al APPROVED previo:
**(1) filas enlazadas** en `/elecciones`, **(2) escala adaptativa 0–50 %** de
barras y mini-barras, **(3) tooltip de votos en es-ES** y ajustes de
`barSize={32}`, `isAnimationActive={false}` y subtítulo del gráfico. Revisado
contra `AGENTS.md`, `.agents/{specs,architecture,conventions,style}.md`,
`web/AGENTS.md`, `CHECKPOINTS.md`, `harness.config.json` y
`specs/023_web_elections/{requirements,design,tasks,tests}.md`.

## Evidencia propia de esta revisión

Ejecutado por el reviewer sobre el working tree actual (sin git/gh mutante):

- `cd web && pnpm test` → **106 tests, 106 pass, 0 fail, 0 skip**, exit 0
  (`.env.local` presente; los 3 `gold_live` corren contra Postgres local).
- `cd web && pnpm lint` → **exit 0**, sin warnings.
- `cd web && pnpm exec tsc --noEmit` → **exit 0**, 0 errores (cubre
  `web/tests/**`).
- `cd web && pnpm build` → **exit 0** (Next 16.5.0; «Finished TypeScript»;
  `/`, `/elecciones`, `/elecciones/[id]` y las 5 rutas BFF generadas).
- `./init.sh` → **exit 0**, `harness ready (18 warning(s))`; `ruff check`,
  `ruff format`, `pytest`, `web tests`, `web lint` y `alembic check` verdes.

### SHA-256 de `web/tests/*.test.ts` vs inventario final del contrato

Coinciden **exactamente los ocho** con `progress/tests_web_elections.md`
(inventario final: secciones «Filas enlazadas» + «Escala de barras 0–50 %» +
«Ampliación — mini-barras adaptativas» + «Ampliación — tooltip de votos»):

| Test | Bytes | SHA-256 | Contrato |
| --- | --- | --- | --- |
| `bff.test.ts` | 24420 | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` | ✅ |
| `docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` | ✅ |
| `format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` | ✅ |
| `gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` | ✅ |
| `hemicycle.test.ts` | 21713 | `ea1211b99ebc3d22bfc427813a91efdab29b79ce5d5f4bf4375b5023a077476b` | ✅ |
| `logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | 45548 | `19bb40cfa1225831604a6848f7680aa8a5c9bd474e126cb0519833c192c97d36` | ✅ |

`find web/tests -type f` devuelve exactamente esos 8 `.test.ts`; no hay
fixtures, snapshots ni assets. Mtimes coherentes con el ciclo
test-generator → handoff → implementer:

`hemicycle.test.ts 15:23:32` y `structure.test.ts 15:28:45` <
`progress/tests_web_elections.md 15:29:19` < producción
`hemicycle.ts`/`national-results-table.tsx` `15:32:45` y
`national-results-chart.tsx 15:32:51` <
`progress/impl_web_elections.md 15:35:44`. Los artefactos de test son
anteriores a la implementación y el handoff no cambió durante ella; no hay
ediciones del implementer sobre tests, fixtures ni contrato.

## Delta revisado

1. **Filas enlazadas (R7).** `web/app/elecciones/page.tsx:70-106` usa un único
   `<Link>` por fila con `after:absolute after:inset-0 after:content-['']`,
   dentro de un `<TableRow className="relative … hover:… focus-within:ring-2
   ring-ring">`; la flecha es `<ArrowRight aria-hidden>` decorativa y ya no hay
   segundo enlace «Ver …». Accesibilidad: un solo destino por fila, nombre
   accesible con `aria-label` («Resultados de …»), foco visible en la fila por
   `focus-within` y `th scope="col"` en todas las cabeceras. El leader verificó
   con Chrome headless/CDP que el clic en la celda de fecha y en la de
   participación navega a `/elecciones/13`; el patrón está cubierto por
   `elecciones page: each row is one stretched link with hover and focus
   feedback`.
2. **Escala adaptativa 0–50 % (R14).** `web/lib/hemicycle.ts:240-269` añade
   `computeVoteBarDomainMax` (50 por defecto; `ceil(max/10)*10` por encima de
   50) y `computeVoteBarWidthPct` (0 con `pct` nulo/≤0 o dominio ≤0; cap 100).
   `national-results-chart.tsx` pinta `<XAxis type="number"
   domain={[0, computeVoteBarDomainMax(parties)]} hidden>`, `<Bar
   dataKey="pct" barSize={32} isAnimationActive={false}>` con `<LabelList
   dataKey="pct" position="right" formatter={formatPercent}>`.
   `national-results-table.tsx:102` calcula el dominio con **todas** las
   `standings` y cada mini-barra usa `computeVoteBarWidthPct(party.pct,
   domainMax)`; desaparece el `Math.min(100, Math.max(0, pct))` sobre 100.
   El subtítulo del gráfico ya dice «Candidaturas que superan el 3 % de los
   votos».
3. **Tooltip (R14).** `national-results-chart.tsx:93-110` importa
   `formatInteger` y pasa a `ChartTooltipContent` un `formatter` que lee
   `item.payload.votes` y devuelve `${formatInteger(...)} votos` (p. ej.
   «8.161.117 votos»), sin el nombre «Votos» pegado ni coma inglesa.
4. **Datos y API.** No existe export CSV en la app ni se ha tocado ninguno. La
   tabla conserva sus datos y su orden (`mergeNationalResultsWithSeats` +
   `splitSeatlessParties`); `selectVoteBarParties` sigue intacto y alimenta la
   tabla de la portada (`app/page.tsx:51`). El único cambio de payload es
   `voteBars` de `/series`, que pasa a `selectNationalBarParties(merged)`
   (`app/api/_lib/elections.ts:173`): filtro **>3 %** aprobado por el usuario y
   cubierto por R20; `results`, `seats`, `seatChartMode`, `totalSeats` y la SQL
   no cambian.

## Requirements ↔ tests traceability

Todos los `R1–R25` tienen al menos un test concreto y la suite hermética pasa
(106/106, 0 skip). La tabla de `specs/023_web_elections/tests.md` mapea los 25
requisitos y T1–T11, incluidas las nuevas secciones «Filas enlazadas» y
«Escala de barras 0–50 %». Las coberturas de este delta mapean a **R7** (filas)
y **R14** (escala, rótulos, mini-barras y tooltip); R20 mantiene la cobertura
del filtro >3 % en `voteBars`.

- R1: [x] `globals.css: Stitch design tokens`; `layout: Inter…`; `card: no resting shadow` (`structure.test.ts`).
- R2: [x] `app-shell: …`; `site-nav: …`; `app-shell: sidebar subtitle…`; `site-nav: the 'Abrir menú' trigger…` (`structure.test.ts`).
- R3: [x] `app-shell: …` (infoelectoral + `CC BY-SA`, sin JEC).
- R4: [x] `dependencies: approved chart stack…`; `UI system: …`; `card: no resting shadow`.
- R5: [x] `home page: dynamic Server Component…`; `home page: seat-only results…`.
- R6: [x] `elections query lists every election…` (`gold_contract`); `handleListElections returns 200 { elections }…`; `elecciones page: force-dynamic…`.
- R7: [x] `formatInteger formats numbers in es-ES`; `formatDate…`; `formatElectionType…` (`format.test.ts`); `elecciones page: force-dynamic…`; `elecciones page: each row is one stretched link with hover and focus feedback`; `tables: every table header declares scope='col'` (`structure.test.ts`).
- R8: [x] `handleListElections returns 200 with an empty elections array`; estado vacío del índice.
- R9: [x] `App Router: layout, pages and the BFF routes exist`; `election detail page: force-dynamic…`.
- R10: [x] `computeTurnoutBreakdown…`; `handleGetElectionDetail returns 200 with the merged standing and turnout`; `election detail: 2-column KPI grid…`.
- R11: [x] `computeMajorityGuide…`; `buildHemicycleDots…`; `seat-hemicycle: circles…`; `… majority guide sits outside the dots…`.
- R12: [x] `selectSeatChartMode…`; `handleGetElectionSeries maps the seat chart mode…`; `seat-hemicycle: … half-donut…`.
- R13: [x] `buildHemicycleDots is empty for no seats`; `seat-hemicycle: … empty state`.
- R14: [x] `mergeNationalResultsWithSeats…`; `selectVoteBarParties keeps seat holders…`; `selectNationalBarParties keeps only parties strictly above 3%…`; `… custom threshold`; `computeVoteBarDomainMax keeps a 0-50% axis…`; `computeVoteBarWidthPct scales the mini bars…` (`hemicycle.test.ts`); `national-results-chart: BarChart inside ChartContainer…`; `national-results-chart: tooltip formats votes in es-ES…`; `national-results-table: mini bars use the adaptive 0-50% scale`; `national-results-table: seatless candidatures fold into 'Otras candidaturas'`; `national results tables ignore the >3% bar filter` (`structure.test.ts`).
- R15: [x] estados vacíos de barras y tabla (`structure.test.ts`).
- R16: [x] `parseElectionId…` (`bff`); `election detail page: … notFound()`; `not-found page: Stitch 404…`.
- R17: [x] `every GOLD_SQL entry is a single read-only SELECT…`; `election by id query…`; `national seats query…`; live con `t.skip` sin BD.
- R18: [x] tests de frontera BFF; `lib modules never import from app/api`; grep sin `pg`/SQL/URL/`"use server"` fuera de `app/api/`.
- R19: [x] `each Route Handler declares GET, force-dynamic and Cache-Control: no-store`; listado `no-store`.
- R20: [x] `BFF inventory: exactly the five approved Route Handlers…`; `series voteBars use the >3% national helper`; `handleGetElectionSeries returns 200…`; `… 25-seat threshold`.
- R21: [x] `parseSeatMethod defaults to dhondt…`; 400 antes de leer BD.
- R22: [x] `handleGetElectionDetail answers 404 without reading results or seats`; idem series.
- R23: [x] 500 enmascarado y log sin credenciales en listado/detalle/series.
- R24: [x] `pnpm test` 106/106 hermético (0 skip), `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh` verdes.
- R25: [x] `docs.test.ts` sobre `web/AGENTS.md`, `docs/db/gold.md`, `.agents/conventions.md` y `web/README.md`.

## Tasks complete

- T1–T11: `[x]`; `specs/023_web_elections/tasks.md` no contiene ningún `[ ]`.
- T11 satisfecha: `pnpm test`, `pnpm lint`, `pnpm build`, smoke HTTP documentado
  en `progress/impl_web_elections.md` y `./init.sh` verde; el delta añade
  smoke Chrome headless/CDP con capturas en `progress/chart_scale/`.

## Checkpoints

- C1: [x] arnés completo, 6 agentes, 2 comandos; `./init.sh` exit 0.
- C2: [x] una sola feature `in_progress` (23); ids/nombres únicos y estados válidos; `progress/current.md` describe la sesión activa.
- C3: [x] capas y frontera BFF correctas; nombres/idioma/logging/errores según convenciones; sin dependencias nuevas no aprobadas; sin secretos, prints, `TODO`/`FIXME` ni cambios de esquema/migraciones/ERD; documentación afectada actualizada en el mismo cambio.
- C4: [x] `./init.sh`, `pnpm test` 106/106, `pnpm lint`, `tsc --noEmit` y `pnpm build` en verde; RED reproducido (106/101/5) y GREEN con inventario/SHA intactos frente al contrato; handoff sin cambios durante la implementación.
- C5: [x] working tree solo con cambios previstos de la feature 23; evidencia gráfica en `progress/chart_scale/` y `progress/table_spacing/`; commits/push pendientes del OK explícito del usuario.
- C6: [x] los tres archivos del spec existen, EARS y trazabilidad completos; `tests.md` mapea R/T y el `Demo` es ejecutable de extremo a extremo (`pnpm build` exit 0 y smoke HTTP).
- C7: [x] evidencia de rama/PR correcta; predecesora 22 `done` y PR #26 `MERGED`; sin PR propio ni push todavía (pendiente de autorización, no fabricado); sin PR de epic agregado.

## Branch/PR evidence

- Remoto `origin` = `git@github.com:javidevmar/votoscope.git`; base `main`.
- `origin/main` = `HEAD` = `f73ed65`; rama `feature/web-elections` en ese
  commit, sin commits propios ni upstream.
- Predecesora: PR #26 (`feature/election-seats` → `main`) `MERGED`,
  `mergedAt 2026-12-04T10:08:05Z` (verificado con `gh pr view`, no solo
  ancestry). Cadena epic: 22 `done` → 23 `in_progress` → 24/25/26 `pending`.
- Feature 23: **sin PR** (`gh pr list --head feature/web-elections --state all`
  → vacío). Publicar/commitear sigue pendiente de autorización explícita; no se
  exige antes de revisar el working tree.

## Observaciones no bloqueantes

1. **`specs/023_web_elections/tests.md` (cabecera)**: sigue diciendo que el
   ciclo «Escala de barras 0–50 %» está en RED (103 tests, 2 fail) cuando el
   estado final es GREEN (106/106). La tabla R↔T sí está completa y correcta;
   conviene refrescar la prosa en el próximo pase del `test-generator`.
2. **`specs/023_web_elections/design.md`**: `D3` y el listado de `Files`
   (línea 159) todavía no mencionan `selectNationalBarParties`,
   `computeVoteBarDomainMax`, `computeVoteBarWidthPct` ni
   `splitSeatlessParties`. Alinear en el próximo pase del `spec-author`.
3. **`web/tests/structure.test.ts:522+`**: el regex `<LabelList\b[^>]*>` /
   `<ChartTooltipContent\b[^>]*>` obliga a escribir los `formatter` como
   `function` (una flecha `=>` cortaría el match por el `>`); funciona, pero
   conviene un extractor más robusto en un ciclo futuro.
4. **`progress/current.md` y `web/AGENTS.md`**: conservan una nota antigua
   sobre `next upgrade` y «feature 23 completa» mientras
   `feature_list.json` sigue `in_progress`. Limpiar al cerrar la sesión.
5. **Colores solo en la base de datos**: los colores nuevos de partido viven en
   `silver.party`/matviews y no en `party_catalog.toml`; un rebuild desde cero
   los perdería (fuera del alcance de esta feature).

## Required changes

Ninguno bloqueante. El delta cumple R7/R14/R20, la suite y la puerta completa
están en verde y los artefactos de test coinciden byte a byte con el contrato
final. No se edita ningún test, fixture, snapshot ni handoff en esta revisión.
