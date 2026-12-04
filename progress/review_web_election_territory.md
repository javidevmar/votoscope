# Review — feature 24 `web_election_territory`

**Verdict:** APPROVED

Feature `id 24` (`web-sections`, SDD), spec enmendado dos veces (2026-12-04) y
aprobado por el humano. Revisión sobre el working tree sin commitear de
`feature/web-election-territory` (HEAD `38d717a`), con
`specs/024_web_election_territory/{requirements,design,tasks}.md`,
`progress/tests_web_election_territory.md`, `specs/024_web_election_territory/tests.md`
y `progress/impl_web_election_territory.md`.

## Comandos ejecutados (working tree actual)

| Comando | Resultado |
| --- | --- |
| `./init.sh` | **exit 0** — ruff check/format, pytest, web tests, web lint, alembic check OK (18 warnings del arnés) |
| `cd web && pnpm test` | **exit 0** — `tests 155 / pass 155 / fail 0 / skipped 0` |
| `cd web && pnpm lint` | **exit 0** |
| `cd web && pnpm exec tsc --noEmit` | **exit 0** |
| `cd web && pnpm build` | **exit 0** — `/`, `/api/gold/*`, `/elecciones/[id]`, `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]` dinámicas (`ƒ`); sin BD en build |
| Demo (read-only, `:3000`, elección 2023 = `13`) | reproducido por el reviewer: `/elecciones/13` 200; `/ccaa/07` 200; `/provincia/05` 200; `/ccaa/99`, `/ccaa/abc`, `/provincia/53`, `/elecciones/999999999/ccaa/07` 404; BFF `200` (community), `200` (province&community), `400` (level=national), `404` (id inexistente), `Cache-Control: no-store` |

Demo cruzando capas (`design.md` §Slice, `Layers`): páginas Server Component →
componentes compartidos → `lib/*` → BFF `app/api/` → `gold.*`. Vertical, sin
`Enabler` (correcto: `Enabler: no`).

## Requirements ↔ tests traceability

- R1: [x] `structure.test.ts` «election detail page: national scope with the linked CCAA list only» (servicios `getElectionById`/`getNationalResults`/`getNationalSeats`/`getCommunityResults`/`getCommunitySeats`); `bff.test.ts` «handleGetElectionTerritory returns 200 for level=community»; smoke `/elecciones/13`.
- R2: [x] `territory.test.ts` «groupCommunityStandings sorts communities by INE code and merges their seats», «buildCommunityHref builds the independent community route», «getLeadingStanding returns the first standing or null»; `structure.test.ts` «territory-list: …»; smoke: 19 enlaces `/ccaa/01`..`19` y **0** enlaces `/provincia/` en el nacional.
- R3: [x] `groupCommunityStandings applies the donut seat mode and orders candidatures` (0 escaños) + `territory-list` estado vacío en `<Card>`.
- R4: [x] `structure.test.ts` «community page: force-dynamic Server Component with INE validation, 404 and donut fiche» (`getCommunityTurnout` incluido); `bff.test.ts` «handleGetElectionTerritory returns 200 for level=province&community=01»; `gold_contract.test.ts` «community turnout query aggregates station_turnout by community»; smoke `/ccaa/07`.
- R5: [x] `territory.test.ts` «groupProvinceStandings sorts provinces…», «formatElectionBreadcrumbLabel prefers the name and falls back to type + year», los 3 tests de `buildTurnoutSummaryMetrics`; `structure.test.ts` «community page…» (breadcrumb, `TerritoryList` «Provincias de …», `buildProvinceHref`); smoke `/ccaa/07`: 8 métricas, 9 provincias, badge 16.
- R6: [x] `territory.test.ts` «buildProvinceHref…», «findSelectedArea…»; `gold_contract.test.ts` «province turnout query aggregates station_turnout by province»; `bff.test.ts` «turnout gold services reject invalid INE codes with RangeError»; `structure.test.ts` «province page: force-dynamic … 404, breadcrumbs and donut» (`backHref`/«Volver a»); smoke `/provincia/05`: enlace a `/ccaa/07`, badge 2.
- R7: [x] `structure.test.ts` «community page…» y «province page…» (parseo + primer `notFound()` **antes** de `getElectionById`, último tras resultados); `territory.test.ts` «findSelectedArea… null»; smoke 7 rutas 404 con `not-found.tsx` común. Verificado en código: `app/elecciones/[id]/ccaa/[code]/page.tsx:26-44,52,72` y `provincia/[code]/page.tsx:26-44,73`.
- R8: [x] `structure.test.ts` «seat-chart: circles keeps the majority guide and the donut stays clean», «seat-chart: the circles majority guide paints above the seat dots», «seat-chart: the circles guide sits outside the dots and labels its threshold»; smoke `/elecciones/13`: `Hemiciclo con 350 escaños` y exactamente **1** `<line>`.
- R9: [x] `hemicycle.test.ts` «selectTerritorySeatChartMode is donut above zero and empty at zero»; `structure.test.ts` «seat-chart: circles keeps the majority guide and the donut stays clean» (`startAngle={90}`, `endAngle={-270}`, sin `computeDonutMajorityGuide`/`DONUT_VIEWBOX`/overlay, una sola `<line>`), «lib/hemicycle.ts drops the orphan donut guide helpers»; smoke CCAA/provincia: **0** `<line>` y badge fuera del gráfico.
- R10: [x] `selectTerritorySeatChartMode` (`0 → empty`); `handleGetElectionTerritory reports seatChartMode empty for a 0-seat scope`; `buildTurnoutSummaryMetrics keeps the eight labels with em dashes when empty`; `seat-chart: optional title/emptyMessage…`; `results-table: accepts an optional emptyMessage`.
- R11: [x] `gold_contract.test.ts` «every GOLD_SQL entry is a single read-only SELECT over contract views» (inventario exacto de **13** claves, `from|join` solo `gold.*`, sin `silver`/`bronze`, un único `SELECT`, sin `;`), las 9 consultas nombradas y `live: community and province turnout are finite and coherent`.
- R12: [x] `structure.test.ts` «lib/territory.ts and lib/dto.ts stay outside the BFF and the client», «lib modules never import from app/api», «BFF boundary: SQL and pg only under app/api/», «BFF boundary: detail page, shared components and 404 stay outside the data layer» (3 páginas + 6 componentes). Grep del reviewer: cero `pg`/SQL/`NEXT_PUBLIC_DATABASE_URL`/`"use server"` fuera de `app/api/`.
- R13: [x] `bff.test.ts` «handleGetElectionTerritory returns 200 for level=community», «…level=province&community=01», «…level=province&province=28», «territory Route Handler declares GET, force-dynamic, awaits params and no-store», «BFF inventory: exactly the six approved Route Handlers…»; `seatChartMode` `"donut"` con escaños y `"empty"` con 0.
- R14: [x] `bff.test.ts` `parseTerritoryLevel`/`parseCommunityIneCode`/`parseProvinceIneCode`, «handleGetElectionTerritory rejects invalid input with 400 before reading», «…rejects incoherent filters with 400…», «territory Route Handler answers 400 and no-store for invalid input», «provincial gold services reject invalid codes and methods with RangeError», «turnout gold services reject invalid INE codes with RangeError» (`"00"`, `"20"`, `"abc"` / `"00"`, `"53"`, `"abc"`).
- R15: [x] `bff.test.ts` «handleGetElectionTerritory answers 404 without reading results or seats» (solo `getElectionById`; lectores de resultados/escaños lanzan si se llaman). Código: `app/api/_lib/territory.ts:144-151`.
- R16: [x] `bff.test.ts` «handleGetElectionTerritory masks failures as 500 and logs without credentials» (payload y log sin `postgresql`/`votoscope_web`/`s3cret`; `no-store`). Código: `_lib/territory.ts:71-76,174`.
- R17: [x] suite completa `cd web && pnpm test` (155/155, 0 skips en este checkout con `.env.local`; `gold_live` salta documentadamente sin BD), más `pnpm build` + smoke de las tres fichas y el BFF (los `.tsx` no se ejecutan bajo `node --test`, verificado en T9 y reproducido por el reviewer).
- R18: [x] `docs.test.ts` «docs/db/gold.md maps the CCAA and province routes without ?ccaa», «web/AGENTS.md documents the territory pages, shared components and BFF», «web/README.md lists the territory routes and endpoint without ?ccaa»; 13 filas previas del contrato conservadas y `?ccaa` ausente en los tres documentos.

Sin huecos de trazabilidad. `tests.md` mapea R1–R18 con nombres de test reales
(verificados uno a uno contra `web/tests/*.test.ts`) y recoge los RED de los
ciclos T1/T3/T5/T7; T2/T4/T6/T8 (GREEN) y T9 (puerta) quedan evidenciados en
`tasks.md` e `impl_web_election_territory.md`.

## Tasks complete

- T1: [x] RED T1-enmienda documentado (150/115/35) y contrato persistente.
- T2: [x] GREEN 150/150 + lint; defectos de test devueltos al generator y corregidos (`hemicycle.test.ts:625`).
- T3: [x] RED T3-enmienda (152/149/3, solo páginas ausentes).
- T4: [x] GREEN 152/152 + lint + tsc.
- T5: [x] RED real 155/138/17 (14 del ciclo + 3 de docs).
- T6: [x] GREEN 152/155 (solo los 3 de docs pendientes de T8) + lint + tsc.
- T7: [x] RED docs 155/152/3.
- T8: [x] GREEN 155/155 + lint.
- T9: [x] `pnpm build`, `./init.sh` verde, smoke 15/15, trazabilidad R1–R18 y SHAs intactos. Puerta justificada: los `.tsx` no se pueden renderizar con `node --test`, así que build + smoke HTTP cubren el render real y los `200`/`404` (permitido en la «Nota de verificación» de `requirements.md`).

Ningún `[ ]` en `tasks.md` (comprobado: 0 coincidencias).

## Test ownership

SHA-256 recalculados por el reviewer sobre los bytes actuales; **todos** coinciden
con la tabla «Estado FINAL de T7» del contrato persistente (y con el informe T9):

| Path | SHA-256 actual (contrato) |
| --- | --- |
| `bff.test.ts` | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` |
| `docs.test.ts` | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `gold_contract.test.ts` | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` |
| `gold_live.test.ts` | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` |
| `hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `structure.test.ts` | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` |
| `territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

`docs.test.ts` coincide exactamente con su SHA de contrato (`37298dc0…`,
11543 bytes). No hay fixtures/snapshots/assets. El implementer no editó tests:
las correcciones de test (lint de `bff.test.ts:899`, tipado TS7022 en
`hemicycle.test.ts:625`) están registradas como devueltas al `test-generator` y
refrescadas en el contrato con su RED/GREEN, no como cambios del implementer.
Sin tests relajados detectados: las aserciones son de comportamiento/contrato
(inventario SQL exacto, matriz HTTP, ausencia de `<line>` en el donut,
`deepEqual` de las 8 métricas, `"—"` sin filas, negativos de `?ccaa` y
componentes retirados).

## Checkpoints

- C1: [x] `AGENTS.md`, `CHECKPOINTS.md`, `harness.config.json`, `init.sh`, `.agents/specs.md`, cola y progreso; los 6 agentes y los 2 comandos; `./init.sh` exit 0.
- C2: [x] una sola `in_progress` (24); 23 `done` con checks verdes; ids/nombres únicos y estados válidos; `progress/current.md` describe solo la sesión activa (ver observación 1 sobre su «Próximo paso» obsoleto).
- C3: [x] capas y frontera BFF; naming/errores/logging según convenciones; docs en el mismo cambio; sin dependencias nuevas (`package.json`/`pnpm-lock.yaml` sin tocar); sin secretos, prints ni TODO/FIXME.
- C4: [x] `./init.sh` verde con los checks `required`; tests reales; sin skips no explicados (live documentado); RED antes de producción en cada ciclo, RED reproducido y GREEN; inventario y SHA contra el baseline del contrato, no HEAD; `pnpm build` y smoke reproducibles en `impl`.
- C5: [x] árbol con solo cambios previstos; sin commits ni push (pendientes del OK del usuario); la sesión no se ha cerrado todavía.
- C6: [x] tres ficheros de spec; EARS; `Demo` cruzando las `Layers`; toda `R<n>` con test; `tests.md` completo; las 9 tareas `[x]`; mapa R↔test en `impl`; este review `APPROVED`.
- C7: [x] evidencia de rama/PR abajo; ítems de épico resueltos; push/PR pendientes, no inventados.

## Branch/PR evidence

- Remoto: `origin` = `git@github.com:javidevmar/votoscope.git`. No existe
  `development`; base por defecto `main`.
- Rama actual: `feature/web-election-territory`, **sin upstream** todavía.
- Base: `main` == `origin/main` == `38d717ab5ab0a1e1eb435d11be550b5bb50ce5ff`;
  `origin/main` es ancestro de HEAD (merge-base = el propio HEAD), árbol limpio
  respecto a `main` salvo los cambios de la feature.
- Épico `web-sections`: predecesora 23 `web_elections` **done**, PR #27
  (`feature/web-elections`) MERGED 2026-12-04T17:28:16Z según
  `progress/current.md`; HEAD de la rama = commit de ese merge. Orden 23 → 24
  respetado; 25/26 siguen `pending`.
- PR de la feature 24: **no creado** (`gh pr list --head …` vacío). Push y PR
  están explícitamente pendientes de autorización del usuario; no se exige
  publicación para aprobar el working tree.
- Sin operaciones git mutantes por parte del reviewer (`git status`, `git log`,
  `gh pr list` y `shasum` son de solo lectura).

## Hallazgos y riesgos (no bloqueantes)

1. **`progress/current.md:47-49`** conserva un «Próximo paso» obsoleto («Pausa
   humana: revisar y aprobar el spec … T1») cuando la feature ya está
   `in_progress` y en T9/reviewer. Conviene refrescarlo en el cierre de sesión;
   no afecta a código ni a aceptación.
2. **Documentos de arnés ajenos a la feature en el working tree:**
   `AGENTS.md:96` y `.agents/specs.md` añaden la política de reparto de modelos.
   No es código de la 24; al commitear, separar en un commit de `chore`/`docs`
   distinto del `feat` de la feature (el OK de commit es del usuario).
3. **Smoke de T9 sobre un `next dev` preexistente (`:3000`, PID 72932)**, no
   sobre un servidor levantado de cero; el informe justifica que sirve el código
   actual. El reviewer ha reproducido el Demo completo contra ese servidor y
   confirma los marcadores de la versión actual (19 CCAA, 350 círculos con 1
   `<line>`, CCAA/provincia con 0 `<line>` y badge 16/2, BFF `no-store`,
   `400`/`404`), así que la evidencia es válida.
4. **`components/seat-chart.tsx:100-244`** mantiene la rama nacional
   `half-donut` (`selectSeatChartMode` para <25 escaños). Con el Congreso (350)
   no se alcanza, pero no es código muerto del todo (modo del ámbito nacional
   fuera del MVP actual); no requiere acción.
5. **`app/elecciones/[id]/{ccaa,provincia}/[code]/page.tsx`** envuelven
   `parseElectionId`/`parse*IneCode` en `try { … } catch { notFound() }`
   genérico. Hoy los parsers solo lanzan `RangeError`, así que el comportamiento
   es correcto (R7); ceñir el `catch` a `RangeError` sería más explícito, pero
   es un nit de estilo, no un defecto.
6. **Datos de la tarjeta resumen:** las 8 métricas de CCAA/provincia salen de
   `SUM` sobre `gold.station_turnout` y las del nacional de
   `gold.election_summary`; el diseño D4 lo declara intencional y coherente
   (mismas filas de `silver.turnout`, incluidas CERA). Sin divergencia
   observada en el smoke.

## Required changes

Ninguno. La feature cumple R1–R18, las 9 tareas están `[x]`, los tests son del
`test-generator` con SHA intactos, la frontera BFF está limpia y
`./init.sh`/`pnpm test`/`pnpm lint`/`tsc`/`pnpm build` están en verde.
