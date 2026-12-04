# Test contract — feature 24 `web_election_territory` (T1, RED)

- **Feature:** `id 24` `web_election_territory` (epic `web-sections`), estado
  `in_progress` en `feature_list.json`.
- **Rama / checkout:** `feature/web-election-territory` en
  `/Users/javier/Developer/1poller` (HEAD `38d717a`, sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  (`R1–R18`, `T1–T7`), aprobado por el humano el 2026-12-04. No hay puerta
  abierta.
- **Alcance de este ciclo:** **solo T1** (walking skeleton por CCAA + BFF base
  + frontera). Fuera de alcance: lo provincial (`SQL_PROVINCE_*`,
  `groupProvinceStandings`, `findSelectedArea`, `searchParams`/avisos de
  `?ccaa=`, half-donut provincial) y documentación (`docs.test.ts`) — son T3 y
  T5.
- **Archivos tocados por el `test-generator`:** `web/tests/territory.test.ts`
  (nuevo), `web/tests/gold_contract.test.ts`, `web/tests/bff.test.ts`,
  `web/tests/structure.test.ts`, `specs/024_web_election_territory/tests.md` y
  este contrato. **No** se tocó producción, `package.json`, `pnpm-lock.yaml`,
  requirements/design/tasks ni `feature_list.json`. Sin dependencias nuevas.
- **Trazabilidad:** `specs/024_web_election_territory/tests.md` (solo filas
  R1, R2, R3, R11–R17 y T1 de este ciclo).

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). En este checkout existe `web/.env.local` (255 bytes), por lo que
`gold_live.test.ts` se ejecutó contra PostgreSQL local (0 skips). **Los tests
nuevos son herméticos**: no leen `.env.local`, no abren conexiones ni consultan
la base; los lectores del handler son inyectados.

## Contrato por archivo

### `web/tests/territory.test.ts` (nuevo)

Helpers locales: `loadTerritory()` (assert de `existsSync` antes del import
dinámico para un RED limpio), `requiredFunction()`, fixtures `result()`,
`seat()`, `RESULTS` y `SEATS` (comunidades `01`, `02`, `03` desordenadas; `02`
con empate de escaños/votos para probar el desempate por nombre; `03` sin
escaños).

Tests exactos:

1. `groupCommunityStandings sorts communities by INE code and merges their seats`
   (R2): orden `community_ine_code ASC` (`01`, `02`, `03`), `code`/`name`/
   `communityName`, `provinceIneCode`/`provinceName` `null`, `level:
   "community"`, `totalSeats` `[6, 30, 0]` y fusión por `partyId`.
2. `groupCommunityStandings applies the seat mode and orders candidatures`
   (R2, R3, R17): `6 → half-donut` (umbral `4`), `30 → circles` (umbral `16`),
   `0 → empty` (umbral `null`); candidaturas `seats DESC, votes DESC,
   partyName ASC` (`[10, 12, 11]`), y una candidatura sin escaños conserva fila
   con `0`.
3. `buildCommunityHref builds the ?ccaa= link and the clean href` (R2):
   `/elecciones/24?ccaa=01`, `/elecciones/24?ccaa=19`, `/elecciones/24` con
   `undefined`/`null`.
4. `getLeadingStanding returns the first standing or null` (R2): devuelve la
   primera standing ordenada y `null` sin resultados.

### `web/tests/gold_contract.test.ts` (ampliado)

- `every GOLD_SQL entry is a single read-only SELECT over contract views`:
  inventario de **7** claves (`community_results`, `community_seats` + las 5
  previas), `assertReadOnlyGoldSelect` sobre todas y las nuevas claves iguales a
  `SQL_COMMUNITY_RESULTS` / `SQL_COMMUNITY_SEATS`.
- `community results query filters by $1 and level = 'community'` (R2, R11,
  R17): único `SELECT` sobre `gold.result_by_area`, `election_id = $1`,
  `level = 'community'`, columnas `community_*`/`party_*`/`votes`/`pct` y
  `ORDER BY community_ine_code ASC, votes DESC, party_id ASC`.
- `community seats query sums election_seat per community and party` (R1, R11,
  R17): `gold.election_seat JOIN gold.result_by_area` con
  `level = 'province'`, `SUM(...seats)`, `election_id = $1`, `method = $2`,
  agrupación por `community_ine_code`/`party_id` y orden por
  `community_ine_code ASC`.

### `web/tests/bff.test.ts` (ampliado)

- `APPROVED_ROUTES` pasa a **6** rutas (incluye
  `app/api/gold/elections/[id]/territory/route.ts`); helper `requiredFunction`.
- `territory Route Handler declares GET, force-dynamic, awaits params and
  no-store` (R13): existencia de `route.ts` y de `_lib/territory.ts`, `GET`,
  `force-dynamic`, `await …params`, `no-store` (en la ruta o en
  `_lib/territory.ts`), sin SQL ni `pg`.
- `parseTerritoryLevel accepts community/province and rejects the rest` (R13,
  R14): `community`/`province`; `RangeError` con `null`, `""`, `national`,
  `Community`, ` community`, `ccaa`.
- `parseCommunityIneCode accepts 01..19 and rejects everything else` (R13, R14):
  acepta `"01"`–`"19"`; rechaza `null`, `""`, `00`, `20`, `1`, `001`, `19 `,
  `BAD!`.
- `parseProvinceIneCode accepts 01..52 and rejects everything else` (R13, R14):
  acepta `"01"`–`"52"`; rechaza `null`, `""`, `00`, `53`, `1`, `052`, `28 `,
  `BAD!`.
- `parseOptionalCommunityParam classifies the optional ?ccaa parameter` (R6,
  R7): `undefined → none`, `"01"`/`"19" → valid`, y `""`/`00`/`20`/`BAD!`/`1`/
  `["01"]`/`["01","02"] → invalid`.
- `handleGetElectionTerritory returns 200 for level=community` (R13, R17):
  `electionId`, `level`, `method` `"dhondt"`, `communityIneCode`/`provinceIneCode`
  `null`, `areas` ordenadas (`01`, `02`) con `totalSeats` `6`/`30`,
  `majorityThreshold` `4`/`16`, `seatChartMode` `"half-donut"`/`"circles"`;
  llama `getCommunityResults` + `getCommunitySeats(…, "dhondt")` y nunca los
  lectores provinciales; `Cache-Control: no-store`.
- `handleGetElectionTerritory rejects invalid input with 400 before reading`
  (R14): `invalid_election_id` (`abc`, `0`, `-1`), `invalid_method` (`BAD!`,
  `Dhondt`), `invalid_level` (`null`, `national`), `invalid_community_code`
  (`99`, `BAD!`); todos `400` + `no-store` y **cero llamadas** al lector.
- `handleGetElectionTerritory answers 404 without reading results or seats`
  (R15): elección ausente → `404 {error:"election_not_found"}`, solo
  `getElectionById`.
- `handleGetElectionTerritory masks failures as 500 and logs without
  credentials` (R16): fallo del lector → `500 {error:"internal"}` + `no-store`;
  payload y log sin `postgresql`/`votoscope_web`/`s3cret`.

### `web/tests/structure.test.ts` (ampliado)

- `App Router: layout, pages and the BFF routes exist`: inventario exacto de
  **6** Route Handlers (incluye `territory/route.ts`).
- `election detail page: loads the community breakdown and mounts
  TerritoryBreakdown` (R1, R2): la página importa el BFF, consulta
  `getCommunityResults`/`getCommunitySeats`, importa y monta
  `<TerritoryBreakdown>`; sigue siendo Server Component y sin SQL/`pg`/
  `NEXT_PUBLIC_DATABASE_URL`.
- `territory-breakdown: Server Component table with scoped headers and ?ccaa
  links` (R2, R3, R12): `components/territory-breakdown.tsx` existe, es Server
  Component, usa `Table`/`TableHeader`/`TableBody`/`TableRow`/`TableHead`/
  `TableCell` de shadcn/ui, todas las `<TableHead>` declaran `scope="col"`,
  enlaces `buildCommunityHref`/`?ccaa=`, `formatInteger`, `formatPercent`,
  columna «Escaños», estado vacío y frontera BFF limpia.
- `lib/territory.ts and lib/dto.ts stay outside the BFF and the client` (R12,
  R17): ambos existen, sin `"use client"`/`"use server"`, sin imports de
  `app/api/`, sin SQL, sin `pg` y sin `NEXT_PUBLIC_DATABASE_URL`.

## RED real (tras este ciclo)

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 121
ℹ pass 100
ℹ fail 21
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Los 21 fallos son `AssertionError` por comportamiento/módulo ausente (cero
errores de sintaxis, cero imports rotos del propio test, cero fallos de
entorno). Resumen:

| Archivo | Tests en rojo | Motivo |
| --- | --- | --- |
| `bff.test.ts` | 10 | inventario con 6 rutas; `parseTerritoryLevel`/`parseCommunityIneCode`/`parseProvinceIneCode`/`parseOptionalCommunityParam` ausentes; `territory/route.ts` y `_lib/territory.ts` ausentes; 4 tests de `handleGetElectionTerritory` |
| `gold_contract.test.ts` | 3 | `GOLD_SQL` aún con 5 claves; `SQL_COMMUNITY_RESULTS`/`SQL_COMMUNITY_SEATS` ausentes |
| `structure.test.ts` | 4 | inventario de 6 rutas; página sin servicios/`TerritoryBreakdown`; componente y `lib/territory.ts` ausentes |
| `territory.test.ts` | 4 | `web/lib/territory.ts` ausente |

Mensajes representativos (salida literal):

```text
✖ BFF inventory: exactly the six approved Route Handlers under app/api/gold
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  -   'app/api/gold/elections/[id]/territory/route.ts'

✖ parseTerritoryLevel accepts community/province and rejects the rest
  AssertionError [ERR_ASSERTION]: falta la exportación parseTerritoryLevel
  + actual - expected
  + 'undefined'
  - 'function'

✖ territory Route Handler declares GET, force-dynamic, awaits params and no-store
  AssertionError [ERR_ASSERTION]: falta app/api/gold/elections/[id]/territory/route.ts

✖ handleGetElectionTerritory returns 200 for level=community
  AssertionError [ERR_ASSERTION]: falta app/api/_lib/territory.ts

✖ every GOLD_SQL entry is a single read-only SELECT over contract views
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  -   'community_results'
  -   'community_seats'

✖ community results query filters by $1 and level = 'community'
  AssertionError [ERR_ASSERTION]: falta la exportación SQL_COMMUNITY_RESULTS

✖ election detail page: loads the community breakdown and mounts TerritoryBreakdown
  AssertionError [ERR_ASSERTION]: consulta getCommunityResults

✖ territory-breakdown: Server Component table with scoped headers and ?ccaa links
  AssertionError [ERR_ASSERTION]: falta components/territory-breakdown.tsx

✖ lib/territory.ts and lib/dto.ts stay outside the BFF and the client
  AssertionError [ERR_ASSERTION]: falta lib/territory.ts

✖ groupCommunityStandings sorts communities by INE code and merges their seats
  AssertionError [ERR_ASSERTION]: falta web/lib/territory.ts
```

Salida completa guardada durante la ejecución en
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-red.txt`.

### Fallos esperados para el implementer (T2)

Debe crear/ampliar hasta que la suite quede verde:

1. `web/lib/dto.ts`: `SeatChartMode`, `TerritoryLevel`, `CommunityResult`,
   `CommunitySeat`, `ProvinceResult`, `ProvinceSeat`, `TerritoryAreaDto`,
   `ElectionTerritoryResponse` (firmas en `design.md`).
2. `web/lib/territory.ts`: `groupCommunityStandings`, `buildCommunityHref`,
   `getLeadingStanding` (T1; `groupProvinceStandings`/`findSelectedArea` son T4).
3. `web/app/api/_lib/params.ts`: `parseTerritoryLevel`,
   `parseCommunityIneCode`, `parseProvinceIneCode`,
   `parseOptionalCommunityParam`.
4. `web/app/api/_lib/gold.ts`: `SQL_COMMUNITY_RESULTS`, `SQL_COMMUNITY_SEATS` y
   `getCommunityResults`/`getCommunitySeats` registradas en `GOLD_SQL`.
5. `web/app/api/_lib/territory.ts`: `handleGetElectionTerritory` (camino
   `community` + validación base).
6. `web/app/api/gold/elections/[id]/territory/route.ts`.
7. `web/components/territory-breakdown.tsx` (tabla CCAA, `scope="col"`,
   `?ccaa=`, votos/`%`/escaños, estado vacío).
8. `web/app/elecciones/[id]/page.tsx`: consultar `getCommunityResults`/
   `getCommunitySeats` y montar `<TerritoryBreakdown>` sin romper la ficha
   nacional.

## Inventario de propiedad — baselines y estado final

No existen fixtures, snapshots ni assets bajo `web/tests/`; el inventario son
los `.test.ts`. SHA-256 calculado con `shasum -a 256` sobre los bytes reales.

### Baseline ANTES de editar (2026-12-04, HEAD `38d717a`)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 23209 | `205799b7d566cdbc108fc88592d0cc7d74927eae1223374c066dde2132b584ab` |
| `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 5662 | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 45779 | `3ed70a3244ff06aca3d08ddf76f208471f092a945fcd21558281841fd02e8cc1` |
| `web/tests/territory.test.ts` | — | no existía (`??`) |

Nota: el baseline de `hemicycle.test.ts` ya era el final de la feature 23
(17836 bytes); no se toca en T1.

### Estado FINAL de este ciclo (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| modificar | `web/tests/bff.test.ts` | 37137 | `19c18bad1ec6214a306b81b0a8082ef38ff8dd3a88710e791bcae28f5f60b036` |
| sin cambios | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| modificar | `web/tests/gold_contract.test.ts` | 7824 | `06c77c89ddedce607f285a68bafd5f465a1547a88a27f0ca323cc58ee75abfd3` |
| sin cambios | `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| sin cambios | `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modificar | `web/tests/structure.test.ts` | 49864 | `ecf156ce8a7872a34f3ba5cc1dfab36b4b85efd721d0a5ff8894088fb1662813` |
| **alta** | `web/tests/territory.test.ts` | 7970 | `9330b1d7ac85809edbfe1bb8b77bb298c5903ed22cf16f5466ef748a7be6d54a` |

- **Altas:** `web/tests/territory.test.ts`. **Bajas:** ninguna. No se crearon
  fixtures/snapshots/assets.
- Los seis archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de este ciclo debe refrescar la tabla final y el
  RED antes de reanudar la implementación.

## Corrección tras implementación (GREEN) — 2026-12-04

**Motivo:** `cd web && pnpm lint` fallaba con un defecto de propiedad del
test-generator en `web/tests/bff.test.ts:899`:

```text
899:3  error  Do not assign to the variable `module`.  @next/next/no-assign-module-variable
   const module = await import("../app/api/_lib/territory.ts");
```

**Fichero y cambio:** `web/tests/bff.test.ts`, helper `loadTerritoryHandler()`
líneas 896–904. Se renombró la variable local `module` a `territoryModule`
(declaración e import dinámico) y su uso en `requiredFunction(...)`. Sin cambios
de aserciones, fixtures ni comportamiento del test; no se tocó producción ni
otro test. El parámetro `module` de `requiredFunction(module: object, ...)`
(línea 31) se mantiene: no participa de la regla.

**Resultado real (exit 0):**

```text
$ cd web && pnpm test
ℹ tests 121
ℹ pass 121
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 213.511458
$ echo $?
0
```

```text
$ cd web && pnpm lint

> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint

$ echo $?
0
```

**SHA-256 final de `web/tests/bff.test.ts`:** `19c18bad1ec6214a306b81b0a8082ef38ff8dd3a88710e791bcae28f5f60b036`
(37137 bytes); la tabla «Estado FINAL» ya refleja este valor. El resto del
contrato y `specs/024_web_election_territory/tests.md` se mantienen: el spec de
trazabilidad no menciona `loadTerritoryHandler` (solo rutas de test), así que no
requiere cambios. `territory.test.ts` conserva su SHA
`9330b1d7ac85809edbfe1bb8b77bb298c5903ed22cf16f5466ef748a7be6d54a`.

## Cobertura y límites

- **Cubierto en T1:** agrupación/ordenación por CCAA y fusión de escaños; regla
  `< 25`/`>= 25`/`0` en el nivel community; orden de candidaturas; enlace
  `?ccaa=`; contrato SQL de las dos consultas comunitarias; validadores INE y de
  nivel; inventario de 6 Route Handlers; handler `level=community`
  (`200`/`400`/`404`/`500` + `no-store`, sin BD en `400`/`404`); estructura y
  frontera BFF de la página y el componente territorial.
- **No cubierto (T3/T4):** provincias, `?ccaa=` leído en la página, avisos de
  `?ccaa` inválido/ausente, `findSelectedArea`, `groupProvinceStandings`,
  consultas `SQL_PROVINCE_*`, half-donut provincial y render real de `.tsx`
  (se valida con `pnpm build` + smoke HTTP en T7).
- **No cubierto (T5/T6):** documentación (`docs.test.ts`).

---

# Test contract — T3 (RED), 2026-12-04

> **T1/T2 ya cerró en GREEN** (121/121 tests, `pnpm lint` exit 0). Esta sección
> **extiende** el contrato anterior; no lo sustituye.

- **Feature:** `id 24` `web_election_territory` (`in_progress`), rama
  `feature/web-election-territory`, HEAD `38d717a` (sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  (`R1–R18`, `T1–T7`), sin puerta abierta.
- **Alcance de este ciclo:** **solo T3** (selección `?ccaa=`, desglose
  provincial `level='province'`, gráficos por provincia según regla `< 25` y
  servicio BFF provincial). Fuera de alcance: T5/T6 (`docs.test.ts`,
  `docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`) y el smoke/build de T7.
- **Trazabilidad:** `specs/024_web_election_territory/tests.md` (filas T3 y
  R4–R17 de este ciclo).
- **Archivos tocados por el `test-generator`:** `web/tests/territory.test.ts`,
  `web/tests/gold_contract.test.ts`, `web/tests/bff.test.ts`,
  `web/tests/structure.test.ts`, `web/tests/gold_live.test.ts`,
  `specs/024_web_election_territory/tests.md` y este contrato. **No** se tocó
  producción, `package.json`, `pnpm-lock.yaml`, requirements/design/tasks ni
  `feature_list.json`. Sin dependencias nuevas.

## Contrato T3 por archivo

### `web/tests/territory.test.ts` (ampliado)

Helpers nuevos: tipos locales `ProvinceResult`/`ProvinceSeat`, fixtures
`provinceResult()`, `provinceSeat()`, `PROVINCE_RESULTS` y `PROVINCE_SEATS`
(Barcelona `08` 32, Madrid `28` 37, Sevilla `41` 12, Ceuta `51` 1, Melilla
`52` 0, desordenadas; Madrid incluye empate de votos/nombre entre candidaturas
sin escaño).

Tests añadidos:

1. `groupProvinceStandings sorts provinces by INE code and merges their seats`
   (R5, R17): áreas ordenadas `province_ine_code ASC` (`08`,`28`,`41`,`51`,`52`),
   `level: "province"`, `code`/`name`/`provinceName`, `communityIneCode`,
   `totalSeats` `[32,37,12,1,0]` y fusión por `partyId`.
2. `groupProvinceStandings applies the seat mode and orders candidatures`
   (R5, R8, R9, R10, R17): Barcelona `32`/Madrid `37` → `circles` (umbral
   `17`/`19`), Sevilla `12`/Ceuta `1` → `half-donut` (`7`/`1`), Melilla `0` →
   `empty` (`null`); orden `seats DESC, votes DESC, partyName ASC` y fila sin
   escaños conservada con `0`.
3. `findSelectedArea returns the area with the given INE code or null` (R4, R5):
   busca por `code` en áreas provinciales y comunitarias; `null`/código ausente
   → `null`.

### `web/tests/gold_contract.test.ts` (ampliado)

- `every GOLD_SQL entry is a single read-only SELECT over contract views`:
  inventario pasa de **7 a 11** claves (añade `province_results_by_community`,
  `province_seats_by_community`, `province_results_by_code`,
  `province_seats_by_code`) y exige que cada clave sea igual a su constante
  exportada. **Es el único test T1/T2 modificado y queda en RED hasta T4.**
- `province results by community query filters by $1, level and community code`
  (R4, R11, R17): `gold.result_by_area`, `election_id = $1`,
  `level = 'province'`, `community_ine_code = $2`, columnas
  `community_*`/`province_*`/`party_*`/`votes`/`pct` y
  `ORDER BY province_ine_code ASC, votes DESC, party_id ASC`.
- `province seats by community query joins results and filters by community`
  (R4, R11, R17): `gold.election_seat JOIN gold.result_by_area`
  (`level = 'province'`), `election_id = $1`, `method = $2`,
  `community_ine_code = $3`, sin `SUM(...)`, orden
  `province_ine_code ASC, seats DESC, party_id ASC`.
- `province results by code query filters by $1, level and province code`
  (R13, R11, R17): `province_ine_code = $2`, mismas columnas, orden
  `votes DESC, party_id ASC`.
- `province seats by code query filters election_seat by province code`
  (R13, R11, R17): `gold.election_seat`, `election_id = $1`, `method = $2`,
  `province_ine_code = $3`, orden `seats DESC, party_id ASC`.

### `web/tests/bff.test.ts` (ampliado)

- `territoryReader()` gana datos y métodos provinciales inyectados
  (`getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`,
  `getProvinceResultsByCode`, `getProvinceSeatsByCode`) con fixtures
  `PROVINCE_RESULTS`, `PROVINCE_SEATS` (Andalucía `04`/`41`),
  `PROVINCE_RESULTS_BY_CODE` y `PROVINCE_SEATS_BY_CODE` (Madrid `28`, 37).
- Tests añadidos:
  1. `handleGetElectionTerritory returns 200 for level=province&community=01`
     (R4, R5, R8, R9, R13): `level: "province"`, `communityIneCode: "01"`,
     áreas `["04","41"]`, escaños `[6,12]`, half-donut, llama
     `province-results-by-community:2023:01` y
     `province-seats-by-community:2023:01:dhondt`, nunca `community-*`.
  2. `handleGetElectionTerritory returns 200 for level=province&province=28`
     (R5, R8, R9, R13): una sola área Madrid `28`, `communityIneCode: null`,
     `totalSeats: 37`, umbral `19`, `circles`, llama los servicios `ByCode`.
  3. `handleGetElectionTerritory returns 200 for level=community&community=01`
     (R13): filtra las áreas a solo `["01"]`, mantiene `totalSeats: 6`, llama
     los servicios comunitarios y nunca los provinciales.
  4. `handleGetElectionTerritory rejects incoherent filters with 400 before
     reading` (R14): `level=community&province=28`,
     `level=province` sin filtro, `level=province&community=01&province=28` →
     `invalid_territory_filter`; `province=99`/`BAD!` → `invalid_province_code`;
     cero llamadas al lector.
  5. `territory Route Handler answers 400 and no-store for invalid input`
     (R14): invocación directa a `territory/route.ts` con `id` inválido,
     `method`, `level` ausente, `community=99`, `province=99`, filtro
     incoherente y ambos filtros → `400` + `no-store` sin BD.
  6. `provincial gold services reject invalid codes and methods with RangeError`
     (R14): `getProvinceResultsByCommunity/ByCode` rechazan códigos `99`/`BAD!`
     y `getProvinceSeatsByCommunity/ByCode` rechazan `method` `BAD!` con
     `RangeError` antes de `queryRows()`.

### `web/tests/structure.test.ts` (ampliado)

1. `election detail page: validates ?ccaa and only loads provinces for a present
   community` (R4–R7, R17): `app/elecciones/[id]/page.tsx` tipa
   `searchParams: Promise<{ ccaa?: ... }>`, hace `await …searchParams`, usa
   `parseOptionalCommunityParam`, exige `status === "valid"`, consulta
   `getProvinceResultsByCommunity`/`getProvinceSeatsByCommunity` y comprueba la
   existencia de la CCAA (`findSelectedArea`/`.find`/`.some`); conserva una
   única `<Card>` y la frontera BFF.
2. `territory-breakdown: reuses SeatHemicycle and NationalResultsTable per area`
   (R5, R8–R10, R12): importa y monta ambos componentes, recorre las provincias
   con `.map(`, incluye «Todas las comunidades» con
   `buildCommunityHref(electionId)` (o `/elecciones/${electionId}`), avisa ante
   `?ccaa` inválido/sin resultados y declara `scope="col"` en todas las
   cabeceras.
3. `seat-hemicycle: optional title/emptyMessage and single-party-safe
   paddingAngle` (R8–R10): props opcionales `title` (defecto `"Hemiciclo"`) y
   `emptyMessage` (defecto `"Todavía no hay escaños..."`), renderizados, y
   `paddingAngle={donutData.length > 1 ? 2 : 0}`.
4. `national-results-table: accepts an optional emptyMessage` (R5, R10):
   `emptyMessage?: string` con defecto
   `"Sin resultados nacionales para esta elección."` y renderizado.

### `web/tests/gold_live.test.ts` (ampliado)

1. `live: 19 communities sum 350 Congress seats and province breakdowns resolve`
   (R4, R5, R8, R9, R11, R17): **`t.skip` sin `DATABASE_URL` o Postgres
   indisponible**; con BD exige los seis servicios, que las 19 CCAA sumen `350`
   escaños, que Andalucía `"01"` devuelva sus 8 provincias y `61` escaños y que
   Madrid `"28"` devuelva resultados y `37` escaños por código.

## RED real de T3

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 139
ℹ suites 0
ℹ pass 122
ℹ fail 17
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 234.87275
```

Los 17 fallos son `AssertionError` por comportamiento/módulo/función/prop
ausente (cero errores de sintaxis, cero imports rotos del propio test, cero
fallos de entorno). Los 120 tests de T1/T2 ajenos al inventario SQL siguen
pasando; el inventario `every GOLD_SQL entry…` se amplió a 11 claves en este
ciclo y por eso aparece en rojo. Los tests nuevos que ya pasan son los dos de
validación `400` (`rejects incoherent filters`, `Route Handler answers 400`).

| Archivo | Tests en rojo | Motivo |
| --- | --- | --- |
| `web/tests/territory.test.ts` | 3 | `groupProvinceStandings`/`findSelectedArea` ausentes |
| `web/tests/gold_contract.test.ts` | 5 | inventario 11 claves; 4 constantes `SQL_PROVINCE_*` ausentes |
| `web/tests/bff.test.ts` | 4 | caminos provinciales devuelven `500`; servicios provinciales ausentes |
| `web/tests/structure.test.ts` | 4 | `searchParams`/provincias en la página; reutilización y props opcionales ausentes |
| `web/tests/gold_live.test.ts` | 1 | servicios provinciales ausentes |

Mensajes representativos (salida literal):

```text
✖ handleGetElectionTerritory returns 200 for level=province&community=01
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  500 !== 200

✖ provincial gold services reject invalid codes and methods with RangeError
  AssertionError [ERR_ASSERTION]: falta la exportación getProvinceResultsByCommunity
  + 'undefined'
  - 'function'

✖ every GOLD_SQL entry is a single read-only SELECT over contract views
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal

✖ live: 19 communities sum 350 Congress seats and province breakdowns resolve
  AssertionError [ERR_ASSERTION]: falta getProvinceResultsByCommunity

✖ election detail page: validates ?ccaa and only loads provinces for a present community
  AssertionError [ERR_ASSERTION]: acepta searchParams asíncronos con ccaa (Next 16)

✖ territory-breakdown: reuses SeatHemicycle and NationalResultsTable per area
  AssertionError [ERR_ASSERTION]: importa SeatHemicycle

✖ seat-hemicycle: optional title/emptyMessage and single-party-safe paddingAngle
  AssertionError [ERR_ASSERTION]: acepta title opcional

✖ national-results-table: accepts an optional emptyMessage
  AssertionError [ERR_ASSERTION]: acepta emptyMessage opcional

✖ groupProvinceStandings sorts provinces by INE code and merges their seats
  AssertionError [ERR_ASSERTION]: territory.ts debe exportar groupProvinceStandings
```

Salida completa: `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t3-red.txt`.

### Fallos esperados para el implementer (T4)

1. `web/lib/territory.ts`: `groupProvinceStandings` (orden por
   `provinceIneCode ASC`, fusión de escaños, modos `<25`/`>=25`/`0`, orden de
   candidaturas) y `findSelectedArea`.
2. `web/app/api/_lib/gold.ts`: constantes
   `SQL_PROVINCE_RESULTS_BY_COMMUNITY`, `SQL_PROVINCE_SEATS_BY_COMMUNITY`,
   `SQL_PROVINCE_RESULTS_BY_CODE`, `SQL_PROVINCE_SEATS_BY_CODE` registradas en
   `GOLD_SQL` (11 entradas) y servicios `getProvinceResultsByCommunity`,
   `getProvinceSeatsByCommunity`, `getProvinceResultsByCode`,
   `getProvinceSeatsByCode` con validación defensiva `RangeError`.
3. `web/app/api/_lib/territory.ts`: caminos `level=province`
   (`community`/`province`) y filtro opcional `level=community&community=…`.
4. `web/app/elecciones/[id]/page.tsx`: `searchParams`, validación
   `parseOptionalCommunityParam`, consulta provincial condicionada.
5. `web/components/territory-breakdown.tsx`: reutilización de
   `SeatHemicycle`/`NationalResultsTable`, enlace de limpieza y avisos.
6. `web/components/seat-hemicycle.tsx`: `title`/`emptyMessage` y
   `paddingAngle` seguro.
7. `web/components/national-results-table.tsx`: `emptyMessage` opcional.

## Inventario de propiedad T3

Sin fixtures, snapshots ni assets: el inventario son los `.test.ts`. SHA-256 con
`shasum -a 256`.

### Baseline ANTES de editar T3 (2026-12-04)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 37137 | `19c18bad1ec6214a306b81b0a8082ef38ff8dd3a88710e791bcae28f5f60b036` |
| `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 7824 | `06c77c89ddedce607f285a68bafd5f465a1547a88a27f0ca323cc58ee75abfd3` |
| `web/tests/gold_live.test.ts` | 6762 | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 49864 | `ecf156ce8a7872a34f3ba5cc1dfab36b4b85efd721d0a5ff8894088fb1662813` |
| `web/tests/territory.test.ts` | 7970 | `9330b1d7ac85809edbfe1bb8b77bb298c5903ed22cf16f5466ef748a7be6d54a` |

### Estado FINAL de T3 (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| modificar | `web/tests/bff.test.ts` | 48697 | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` |
| sin cambios | `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| modificar | `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| modificar | `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| sin cambios | `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modificar | `web/tests/structure.test.ts` | 55419 | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` |
| modificar | `web/tests/territory.test.ts` | 16352 | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` |

- **Altas:** ninguna. **Bajas:** ninguna. Sin fixtures/snapshots/assets.
- Los cuatro archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de T3 refresca esta tabla y el RED antes de
  reanudar la implementación.

---

# Test contract — T5 (RED), 2026-12-04

> **T1–T4 ya cerraron en GREEN** (139/139 tests, `pnpm lint` exit 0). Esta
> sección **extiende** el contrato anterior; no lo sustituye.

- **Feature:** `id 24` `web_election_territory` (`in_progress`), rama
  `feature/web-election-territory`, HEAD `38d717a` (sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  (`R1–R18`, `T1–T7`), sin puerta abierta.
- **Alcance de este ciclo:** **solo T5** (RED de la documentación y del
  contrato `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md`, R18). Fuera de
  alcance: implementar la documentación (T6), build y smoke HTTP (T7).
- **Trazabilidad:** `specs/024_web_election_territory/tests.md` (fila `R18`/`T5`).
- **Archivos tocados por el `test-generator`:** `web/tests/docs.test.ts`,
  `specs/024_web_election_territory/tests.md` y este contrato. **No** se tocó
  `docs/db/gold.md`, `web/AGENTS.md`, `web/README.md` (T6), producción,
  `package.json`, `pnpm-lock.yaml`, requirements/design/tasks ni
  `feature_list.json`. Sin dependencias nuevas.

## Contrato T5 por archivo

### `web/tests/docs.test.ts` (ampliado)

Se conservan los 7 tests existentes sin cambios. Se añaden 3 tests herméticos
(solo `readFileSync` de los documentos, sin red ni BD), usando los helpers ya
existentes `read`, `assertContains` y `section`.

1. `docs/db/gold.md adds the CCAA and province breakdown rows` (R18):
   - `section(gold, "## Contrato gold ↔ front")` y sus filas `|`.
   - **Conserva** las 13 filas previas (prefijo exacto `| <etiqueta>`):
     `Elecciones — índice`, `Elecciones — ficha`, `Resultados — portada`,
     `Resultados — nacional`, `Resultados — mapa de CCAA`, `Resultados —
     provincia`, `Resultados — municipio`, `Resultados — escaños nacionales`,
     `Resultados — escaños por provincia`, `Resultados — mesas del municipio`,
     `Resultados — detalle de mesa`, `Sondeos — tendencia`, `Sondeos — tabla`.
   - **Fila CCAA:** una fila que contiene `desglose por CCAA`,
     `/elecciones/[id]`, `result_by_area`, `election_seat` y
     `level = 'community'`.
   - **Fila provincial:** una fila que contiene `desglose provincial`,
     `/elecciones/[id]?ccaa=`, `result_by_area`, `election_seat` y
     `level = 'province'`.
   - El contrato menciona `/api/gold/elections/[id]/territory`,
     `community_ine_code`, `election_seat` y `result_by_area` (agregación de
     `election_seat` vía `result_by_area` y endpoint BFF).
2. `web/AGENTS.md documents the territorial breakdown, BFF and services`
   (R18): contiene `?ccaa`, `/api/gold/elections/[id]/territory`,
   `_lib/territory.ts`, `lib/territory.ts`,
   `components/territory-breakdown.tsx`, los servicios
   `getCommunityResults`, `getCommunitySeats`,
   `getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`,
   `getProvinceResultsByCode`, `getProvinceSeatsByCode` y los validadores
   `parseTerritoryLevel`, `parseCommunityIneCode`, `parseProvinceIneCode`.
3. `web/README.md mentions ?ccaa and the territory endpoint` (R18): contiene
   `?ccaa` y `/api/gold/elections/[id]/territory`.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los 3 tests nuevos son herméticos: solo leen ficheros con
`node:fs`. `gold_live.test.ts` se ejecutó contra PostgreSQL local (0 skips).

## RED real de T5

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 142
ℹ pass 139
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Los 139 tests de T1–T4 siguen verdes. Los 3 fallos son `AssertionError` por
documentación ausente (cero errores de sintaxis, cero imports rotos del propio
test, cero fallos de entorno):

```text
✖ docs/db/gold.md adds the CCAA and province breakdown rows (4.691833ms)
  AssertionError [ERR_ASSERTION]: docs/db/gold.md debe añadir la fila de desglose por CCAA (/elecciones/[id]) con result_by_area + election_seat y level = 'community'

✖ web/AGENTS.md documents the territorial breakdown, BFF and services (1.404167ms)
  AssertionError [ERR_ASSERTION]: web/AGENTS.md debe mencionar ?ccaa

✖ web/README.md mentions ?ccaa and the territory endpoint (0.48875ms)
  AssertionError [ERR_ASSERTION]: web/README.md debe mencionar ?ccaa
```

Salida completa: `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t5-red.txt`.
`cd web && pnpm lint` — **exit 0** (los tests nuevos no rompen ESLint).

### Fallos esperados para el implementer (T6)

1. `docs/db/gold.md`: en `## Contrato gold ↔ front`, añadir (sin borrar las 13
   filas existentes) la fila de desglose por CCAA (`/elecciones/[id]`,
   `result_by_area` + `election_seat`, `level = 'community'`, escaños agregados
   vía `join gold.result_by_area`, BFF
   `GET /api/gold/elections/[id]/territory?level=community`) y la fila de
   desglose provincial (`/elecciones/[id]?ccaa=…`, `level = 'province'`,
   `community_ine_code`/`province_ine_code`, BFF
   `GET /api/gold/elections/[id]/territory?level=province&community=…|province=…`).
   Aclarar en `## Semántica` (bullet **Escaños**) que el total de una CCAA se
   obtiene sumando `gold.election_seat.seats` sobre sus provincias vía
   `gold.result_by_area` (`level = 'province'`).
2. `web/AGENTS.md`: documentar `?ccaa`, el endpoint
   `/api/gold/elections/[id]/territory`, `app/api/_lib/territory.ts`,
   `lib/territory.ts`, `components/territory-breakdown.tsx`, los seis servicios
   territoriales de `gold.ts` y los validadores `parseTerritoryLevel`,
   `parseCommunityIneCode`, `parseProvinceIneCode`.
3. `web/README.md`: mencionar `?ccaa=<codigo_ine>` y
   `/api/gold/elections/[id]/territory` (además de actualizar estructura/endpoints
   si procede).
4. Sin tocar `models.py`, migraciones Alembic ni `docs/db/schema.drawio`.

## Inventario de propiedad T5

Sin fixtures, snapshots ni assets: el inventario son los `.test.ts`. SHA-256 con
`shasum -a 256` sobre los bytes reales.

### Baseline ANTES de editar T5 (2026-12-04)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 48697 | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` |
| `web/tests/docs.test.ts` | 5451 | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 55419 | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` |
| `web/tests/territory.test.ts` | 16352 | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` |

### Estado FINAL de T5 (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| sin cambios | `web/tests/bff.test.ts` | 48697 | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` |
| modificar | `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| sin cambios | `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| sin cambios | `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| sin cambios | `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| sin cambios | `web/tests/structure.test.ts` | 55419 | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` |
| sin cambios | `web/tests/territory.test.ts` | 16352 | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` |

- **Altas:** ninguna. **Bajas:** ninguna. Sin fixtures/snapshots/assets.
- Los ocho archivos sin cambios conservan exactamente el SHA baseline.

### Documentos objetivo de T6 — baseline intacto en este ciclo

El `test-generator` **no** los modifica; el implementer debe cambiarlos hasta
poner verdes los tests. SHA-256 actual (baseline):

| Path | Bytes | SHA-256 actual (debe cambiar en T6) |
| --- | --- | --- |
| `docs/db/gold.md` | 9637 | `aec66ef0a4bf6a384db56eee859cc5bda577d0a65532eee49fc057a9049932a0` |
| `web/AGENTS.md` | 8392 | `15079308b20e65338714ddee58f856f59b3d20135fd06d156341008411e8532c` |
| `web/README.md` | 3752 | `355b1250c11413b7e3729419c9bb9643c0becc21bf9fe94944f2711c20abc325` |

Cualquier corrección futura de T5 debe refrescar la tabla final y el RED antes
de reanudar la implementación.

---

# Test contract — T1 de la ENMIENDA (RED), 2026-12-04

> **T1–T5 previos ya cerraron en GREEN** (142/142 tests, `pnpm lint` exit 0).
> Esta sección **extiende** el contrato anterior; no lo sustituye. Cubre el
> ciclo **T1-enmienda** aprobado por el usuario el 2026-12-04.

- **Feature:** `id 24` `web_election_territory` (epic `web-sections`), estado
  `in_progress` en `feature_list.json`.
- **Rama / checkout:** `feature/web-election-territory` en
  `/Users/javier/Developer/1poller` (HEAD `38d717a`, sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  enmendados el 2026-12-04 (`R1–R18`, `T1–T7`). No hay puerta abierta.
- **Alcance de este ciclo:** **solo T1-enmienda** (a)–(d) de `tasks.md`:
  hemiciclo/donut, lógica territorial + resúmenes, BFF `seatChartMode` y
  contrato estructural de los componentes compartidos + página nacional.
  **Fuera de alcance:** las páginas `/ccaa/[code]` y `/provincia/[code]`
  (T3-enmienda), la documentación (T5-enmienda) y el build/smoke (T7).
- **Archivos tocados por el `test-generator`:** `web/tests/hemicycle.test.ts`,
  `web/tests/territory.test.ts`, `web/tests/bff.test.ts`,
  `web/tests/structure.test.ts`, `specs/024_web_election_territory/tests.md` y
  este contrato. **No** se tocó producción, `docs/`, `package.json`,
  `pnpm-lock.yaml`, requirements/design/tasks ni `feature_list.json`. Sin
  dependencias nuevas. No se crearon fixtures, snapshots ni assets.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los tests nuevos son **herméticos** (lectores inyectados,
`readFileSync`/`existsSync`); `gold_live.test.ts` conserva su comportamiento
live (0 skips en este checkout).

## Contrato T1-enmienda por archivo

### (a) `web/tests/hemicycle.test.ts` (ampliado, tests existentes intactos)

Se conservan los 16 tests del hemiciclo de círculos (umbral `25`, viewBox,
`computeMajorityGuide`, `buildHemicycleDots`, fusión, barras `0–50%`, turnout).
Se añaden 4 tests:

1. `DONUT_VIEWBOX is the frozen 200x200 majority-guide geometry` (R9, R17):
   `{size:200,cx:100,cy:100,guideInnerRadius:48,guideOuterRadius:84,labelRadius:91}`
   y `Object.isFrozen`.
2. `selectTerritorySeatChartMode is donut above zero and empty at zero`
   (R9, R10): `0 → "empty"`; `1/12/31/37/61 → "donut"`.
3. `computeDonutMajorityAngle follows the approved 360-degree formula`
   (R9): `null` con `0`; `pi/2 - (floor(total/2)+1)/total * 2*pi` (±1e-9) para
   `1/2/4/12/31/37/61`; finito.
4. `computeDonutMajorityGuide keeps finite coordinates inside 0..200` (R9, R17):
   `null` con `0`; `angle` coincide con `computeDonutMajorityAngle`; `x1,y1`
   sobre `guideInnerRadius`, `x2,y2` sobre `guideOuterRadius`, `labelX,labelY`
   sobre `labelRadius` (`r·cos/sin` con `cy - r·sin`); las 6 coordenadas finitas
   y dentro de `0..200` para `1/2/4/12/31/37/61`.

### (b) `web/tests/territory.test.ts` (ampliado y corregido)

- `Area.seatChartMode` acepta `"empty" | "half-donut" | "donut" | "circles"`.
- `groupCommunityStandings applies the donut seat mode and orders candidatures`
  (R9): `6 → "donut"` (umbral `4`), `30 → "donut"` (`16`), `0 → "empty"`
  (`null`); orden `seats DESC, votes DESC, partyName ASC` intacto.
- `groupProvinceStandings applies the donut seat mode and orders candidatures`
  (R9, R10): Barcelona `32`, Madrid `37`, Sevilla `12`, Ceuta `1` → `"donut"`;
  Melilla `0` → `"empty"`.
- `buildCommunityHref builds the independent community route` (R2, R5):
  `/elecciones/24/ccaa/01`, `/elecciones/24/ccaa/19`,
  `/elecciones/2023/ccaa/07`.
- `buildProvinceHref builds the independent province route` (R5, R6):
  `/elecciones/24/provincia/05`, `/elecciones/24/provincia/52`,
  `/elecciones/2023/provincia/28`.
- `formatElectionBreadcrumbLabel prefers the name and falls back to type + year`
  (R5, R6): nombre propio → tal cual; `null` + congreso 2023 →
  `"Congreso 2023"`; `null` + ISO `2019-11-10` → `"Congreso 2019"`.
- `buildCommunitySummaryMetrics exposes only real gold data` (R5, R9, R10):
  etiquetas exactas `Escaños`, `Mayoría absoluta`, `Provincias`,
  `Candidaturas`, `Primera fuerza`, `Código INE`; sin `Participación`,
  `Abstención`, `Censo`, `Votos en blanco`, `Votos nulos`; escaños `6`, umbral
  `4`, provincias `8`, candidaturas `3` (detalle con `3` y «escaño»), primera
  fuerza `Partido A` con votos `formatInteger(200)` y código `01`.
- `buildProvinceSummaryMetrics exposes only real gold data` (R6, R9, R10):
  etiquetas exactas `Escaños`, `Mayoría absoluta`, `Comunidad autónoma`,
  `Candidaturas`, `Primera fuerza`, `Código INE`; Madrid `37`, umbral `19`,
  `Comunidad de Madrid`, `4` candidaturas (`2` con escaño), `Partido A` con
  votos `formatInteger(2000)` y código `28`. Sin métricas inventadas.
- Se conservan los tests de orden/fusión comunitaria y provincial y
  `findSelectedArea`.

### (c) `web/tests/bff.test.ts` (corregido; matriz intacta)

- `handleGetElectionTerritory returns 200 for level=community`: áreas `01`/`02`
  con `seatChartMode: "donut"` (antes `half-donut`/`circles`).
- `handleGetElectionTerritory returns 200 for level=province&community=01`:
  `["donut", "donut"]` (antes `["half-donut","half-donut"]`).
- `handleGetElectionTerritory returns 200 for level=province&province=28`:
  Madrid `37` → `"donut"` (antes `circles`).
- **Nuevo** `handleGetElectionTerritory reports seatChartMode empty for a 0-seat
  scope`: comunidad `03` sin escaños → `totalSeats: 0`, `majorityThreshold:
  null`, `seatChartMode: "empty"` y la candidatura conserva su fila con `0`.
- **Retirado** `parseOptionalCommunityParam classifies the optional ?ccaa
  parameter`: el helper desaparece con `?ccaa=` (no se duplica ni se sustituye).
- Se conservan sin cambios: matriz `200`/`400`/`404`/`500` + `no-store`,
  inventario de **6** Route Handlers, validador de nivel/códigos INE, filtros
  incoherentes, servicio provincial y 500 enmascarado sin credenciales.

### (d) `web/tests/structure.test.ts` (migrado a los componentes compartidos)

Tests nuevos (9):

1. `election detail page: national scope with the linked CCAA list only`
   (R1, R2, R3, R8): servicios `getElectionById`/`getNationalResults`/
   `getNationalSeats`/`getCommunityResults`/`getCommunitySeats`,
   `parseElectionId` + `notFound()`, `await params`, 8 campos de participación,
   `formatDate`/`electionName`, `ElectionScopeView` con
   `seatChartVariant="circles"`, `TerritoryList`, `groupCommunityStandings`,
   `buildCommunityHref` y `hrefForArea`; **sin** `searchParams`, `?ccaa=`,
   `parseOptionalCommunityParam`, `getProvince*ByCommunity` ni componentes
   retirados; frontera BFF.
2. `seat-chart: circles variant keeps the hemicycle and donut draws the
   360-degree ring` (R8, R9, R10): `"use client"`, `variant`, `circles|donut`,
   `buildHemicycleDots`, `<circle>`, `computeMajorityGuide`,
   `computeDonutMajorityGuide`, `<line>` con `strokeDasharray`, badge
   «Mayoría absoluta», contador «escaños», `ChartContainer`/`PieChart`,
   `startAngle={90}`, `endAngle={-270}`, `viewBox="0 0 200 200"`, estado
   `empty`, **sin `176` hardcodeado**.
3. `results-table: shadcn Table, scoped headers, em-dash fallback and empty
   state` (R5, R14): Table shadcn, `—`, color de partido, `scope="col"` en
   todas las cabeceras y estado vacío; Server Component.
4. `results-table: mini bars use the adaptive 0-50% scale` (R14):
   `computeVoteBarDomainMax(standings)`, `computeVoteBarWidthPct(..., domainMax)`
   y `width` derivada; sin `pct` crudo.
5. `scope-summary-card: single card with the compact 2-column dl` (R5, R12):
   exactamente una `<Card>`, `<dl>` con `grid-cols-2`, `<dt>`/`<dd>`, `metrics`
   y `tabular-nums`.
6. `election detail: keeps the eight national turnout metrics` (R1):
   las 8 etiquetas nacionales, sin duplicar `Censo`/`Votantes`, pasa
   `summaryMetrics` y usa `tabular-nums`.
7. `election-scope-view: 12-column row with the seat chart and summary card`
   (R5, R12): compone `ScopeHeader`+`SeatChart`+`ScopeSummaryCard`+
   `ResultsTable`, `lg:grid-cols-12`, `lg:col-span-8`/`lg:col-span-4`,
   `seatChartVariant`, `summaryMetrics`, `resultsTitle`, `{children}` y `<h2>`.
8. `election-scope-view: results table spans the full width below the grid`
   (R5): `ResultsTable` después de `SeatChart`, sin `col-span` parcial.
9. `scope-header: h1 from title, breadcrumb nav and no badge above the h1`
   (R5, R9): `<h1>{title}</h1>`, `<nav aria-label="Ruta de navegación">`,
   `<ol>`, `aria-current="page"`, `breadcrumbs`, `backHref`/`backLabel`,
   `{subtitle}`, `badges`, `tabular-nums`; **sin badge sobre el h1**.
10. `territory-list: Server Component table with linked rows, scoped headers
    and empty state` (R2, R3, R5, R6, R12): Table shadcn, `scope="col"`,
    `hrefForArea`, `<Link>` con `after:absolute after:inset-0`, `<ArrowRight>`
    `aria-hidden`, `getLeadingStanding`, votos/`%`/escaños, `emptyMessage`.
11. `legacy components are gone: seat-hemicycle, national-results-table and
    territory-breakdown` (R17): los tres `.tsx` ya no existen.
12. `home page: mounts the shared ResultsTable` (R2, R5): `app/page.tsx`
    importa y monta `ResultsTable`, no `NationalResultsTable`.

Tests migrados/reescritos en el mismo archivo (sin debilitar invariantes):

- `BFF boundary: detail page, shared components and 404 stay outside the data
  layer` cubre ahora los 6 componentes nuevos (existencia + sin SQL/`pg`/
  `NEXT_PUBLIC_DATABASE_URL`/`"use server"`).
- `mobile tables…` y `tables: every table header declares scope='col'` apuntan
  a `results-table.tsx`/`territory-list.tsx`.
- `seat-chart: the circles majority guide paints above the seat dots` y
  `seat-chart: the circles guide sits outside the dots and labels its
  threshold` conservan la guía después del `layout.dots.map`, el umbral
  calculado y la ausencia de `176`.
- `results-table: seatless candidatures fold into 'Otras candidaturas'` y
  `results tables keep every candidature and the detail page has no bar chart`.
- `seat-chart: optional title/emptyMessage and single-party-safe paddingAngle`
  y `results-table: accepts an optional emptyMessage`.
- Se retiran las aserciones de `?ccaa=`, `searchParams`, `TerritoryBreakdown`,
  `SeatHemicycle` y `NationalResultsTable` que describían el diseño anterior.

## Tests de ciclos previos eliminados/obsoletos

**5 tests eliminados** (no tienen equivalente 1:1; su cobertura pasa a otro
test o a T3-enmienda):

| Archivo | Test eliminado | Motivo |
| --- | --- | --- |
| `bff.test.ts` | `parseOptionalCommunityParam classifies the optional ?ccaa parameter` | el helper se retira con `?ccaa=` |
| `structure.test.ts` | `election detail page: loads the community breakdown and mounts TerritoryBreakdown` | sustituido por el test ampliado de la página nacional (`ElectionScopeView` + `TerritoryList`) |
| `structure.test.ts` | `territory-breakdown: Server Component table with scoped headers and ?ccaa links` | sustituido por `territory-list: …` (sin `?ccaa`) |
| `structure.test.ts` | `election detail page: validates ?ccaa and only loads provinces for a present community` | `?ccaa=` eliminado; la selección pasa a páginas independientes (T3-enmienda) |
| `structure.test.ts` | `territory-breakdown: reuses SeatHemicycle and NationalResultsTable per area` | componentes retirados; el detalle provincial pasa a T3-enmienda |

**18 tests reescritos** en el sitio (mismo nombre o renombrados, invariantes
conservadas): 3 en `bff.test.ts` (`seatChartMode`), 2 en `territory.test.ts`
(modos comunitario/provincial), 1 `buildCommunityHref`, y 12 en
`structure.test.ts` (página de detalle, `seat-hemicycle`→`seat-chart` ×4,
`national-results-table`→`results-table` ×4, grid/tabla de la ficha,
`scope-summary-card` ×2). El resto de la suite (tokens, shell, formato,
logging, SQL, docs, live) queda intacto.

## RED real de T1-enmienda

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 150
ℹ suites 0
ℹ pass 115
ℹ fail 35
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 236.607458
```

Los **35 fallos** son `AssertionError` por comportamiento/módulo/función/prop
ausente (cero `SyntaxError`, `TypeError`, `ReferenceError` o fallos de
entorno). `cd web && pnpm lint` — **exit 0**. Los 115 tests verdes son los
ciclos previos intactos y los guardas que ya cumplía el código anterior
(p. ej. `handleGetElectionTerritory reports seatChartMode empty …`, que ya
pasaba porque `0` mapeaba a `"empty"`).

| Archivo | Tests en rojo | Motivo |
| --- | --- | --- |
| `web/tests/hemicycle.test.ts` | 4 | `DONUT_VIEWBOX`, `selectTerritorySeatChartMode`, `computeDonutMajorityAngle`, `computeDonutMajorityGuide` ausentes |
| `web/tests/territory.test.ts` | 7 | modos `donut` aún `half-donut`/`circles` (2); `buildCommunityHref` con `?ccaa=`; `buildProvinceHref`, `formatElectionBreadcrumbLabel`, `buildCommunitySummaryMetrics` y `buildProvinceSummaryMetrics` ausentes |
| `web/tests/bff.test.ts` | 3 | respuestas `200` aún con `half-donut`/`circles` en lugar de `donut` |
| `web/tests/structure.test.ts` | 21 | componentes nuevos ausentes, página nacional aún con `searchParams`/`?ccaa=`/`TerritoryBreakdown`, componentes retirados aún presentes |

Mensajes representativos (salida literal):

```text
✖ DONUT_VIEWBOX is the frozen 200x200 majority-guide geometry
  AssertionError [ERR_ASSERTION]: exporta DONUT_VIEWBOX

✖ selectTerritorySeatChartMode is donut above zero and empty at zero
  AssertionError [ERR_ASSERTION]: exporta selectTerritorySeatChartMode

✖ buildProvinceHref builds the independent province route
  AssertionError [ERR_ASSERTION]: territory.ts debe exportar buildProvinceHref

✖ buildCommunitySummaryMetrics exposes only real gold data
  AssertionError [ERR_ASSERTION]: territory.ts debe exportar buildCommunitySummaryMetrics

✖ groupProvinceStandings applies the donut seat mode and orders candidatures
  AssertionError [ERR_ASSERTION]: 32 escaños -> donut
  'circles' !== 'donut'

✖ election detail page: national scope with the linked CCAA list only
  AssertionError [ERR_ASSERTION]: importa ElectionScopeView

✖ territory-list: Server Component table with linked rows, scoped headers and empty state
  AssertionError [ERR_ASSERTION]: falta components/territory-list.tsx

✖ scope-header: h1 from title, breadcrumb nav and no badge above the h1
  AssertionError [ERR_ASSERTION]: falta components/scope-header.tsx

✖ seat-chart: circles variant keeps the hemicycle and donut draws the 360-degree ring
  AssertionError [ERR_ASSERTION]: falta components/seat-chart.tsx

✖ results-table: shadcn Table, scoped headers, em-dash fallback and empty state
  AssertionError [ERR_ASSERTION]: falta components/results-table.tsx

✖ legacy components are gone: seat-hemicycle, national-results-table and territory-breakdown
  AssertionError [ERR_ASSERTION]: components/seat-hemicycle.tsx debe eliminarse
```

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t1-amendment-red.txt`.

### Fallos esperados para el implementer (T2)

1. `web/lib/dto.ts`: ampliar `SeatChartMode` a
   `"empty" | "half-donut" | "donut" | "circles"`.
2. `web/lib/hemicycle.ts`: `DONUT_VIEWBOX`,
   `selectTerritorySeatChartMode`, `computeDonutMajorityAngle` y
   `computeDonutMajorityGuide` (firmas de `design.md`).
3. `web/lib/territory.ts`: usar `selectTerritorySeatChartMode` en ambos
   `group*Standings`; `buildCommunityHref(electionId, code)` →
   `/elecciones/<id>/ccaa/<code>`; `buildProvinceHref`; `ScopeSummaryMetric`,
   `formatElectionBreadcrumbLabel`, `buildCommunitySummaryMetrics` y
   `buildProvinceSummaryMetrics`.
4. `web/app/api/_lib/params.ts`: retirar
   `OptionalCommunityParam`/`parseOptionalCommunityParam`.
5. Crear `components/scope-header.tsx`, `scope-summary-card.tsx`,
   `seat-chart.tsx`, `results-table.tsx`, `election-scope-view.tsx` y
   `territory-list.tsx` con los contratos de `design.md`.
6. Eliminar `components/seat-hemicycle.tsx`,
   `components/national-results-table.tsx` y
   `components/territory-breakdown.tsx`.
7. `app/page.tsx`: usar `ResultsTable`.
8. `app/elecciones/[id]/page.tsx`: `ElectionScopeView`
   (`seatChartVariant="circles"`) + `TerritoryList` enlazado a
   `/ccaa/<code>`, sin `searchParams`, `?ccaa=` ni consultas provinciales.

## Inventario de propiedad T1-enmienda

Sin fixtures, snapshots ni assets: el inventario son los `.test.ts`. SHA-256
con `shasum -a 256` sobre los bytes reales. **Altas:** ninguna. **Bajas:**
ninguna a nivel de fichero; `territory.test.ts` ya existía.

### Baseline ANTES de editar T1-enmienda (2026-12-04, cierre de T5)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 48697 | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` |
| `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| `web/tests/hemicycle.test.ts` | 17836 | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 55419 | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` |
| `web/tests/territory.test.ts` | 16352 | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` |

### Estado FINAL de T1-enmienda (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| modificar | `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| sin cambios | `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| sin cambios | `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| sin cambios | `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| modificar | `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modificar | `web/tests/structure.test.ts` | 56819 | `3878b3204178e5208173c3de4afdb7ccaafd1a54f22b8a7010a943678a312d93` |
| modificar | `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

- Los cinco archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de este ciclo debe refrescar esta tabla y el RED
  antes de reanudar la implementación.

## Corrección tras implementación (T1-enmienda GREEN) — 2026-12-04

**Motivo:** `cd web && pnpm exec tsc --noEmit` fallaba con un defecto de tipado
del `test-generator` en `web/tests/hemicycle.test.ts:625`:

```text
tests/hemicycle.test.ts(625,11): error TS7022: 'angle' implicitly has type 'any' because it does not have a type annotation and is referenced directly or indirectly in its own initializer.
```

**Fichero y cambio:** `web/tests/hemicycle.test.ts`, test
`computeDonutMajorityGuide keeps finite coordinates inside 0..200`, una sola
línea. Se añadió la anotación explícita
`const angle: number | null | undefined = computeDonutMajorityAngle?.(total);`
(tipo real del retorno `(totalSeats: number) => number | null` más `undefined`
del encadenamiento opcional). Misma expresión, mismas aserciones y mismo
comportamiento; no se tocó producción, otros tests, docs, specs ni
`feature_list.json`.

**Resultado real (los tres en verde):**

```text
$ cd web && pnpm test
ℹ tests 150
ℹ suites 0
ℹ pass 150
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 281.314
$ echo $?
0
```

```text
$ cd web && pnpm lint

> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint

$ echo $?
0
```

```text
$ cd web && pnpm exec tsc --noEmit
$ echo $?
0
```

**SHA-256 final de `web/tests/hemicycle.test.ts`:** `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a`
(23737 bytes); la tabla «Estado FINAL de T1-enmienda» ya refleja este valor. El
resto del contrato y `specs/024_web_election_territory/tests.md` se mantienen:
ningún test ni trazabilidad `R<n>` cambia, solo la anotación de tipo.

---

# Test contract — T3 de la ENMIENDA (RED), 2026-12-04

> **T1/T2-enmienda ya cerraron en GREEN** (150/150 tests, `pnpm lint` y
> `tsc --noEmit` limpios). Esta sección **extiende** el contrato anterior; no lo
> sustituye.

- **Feature:** `id 24` `web_election_territory` (`in_progress`), rama
  `feature/web-election-territory`, HEAD `38d717a` (sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  enmendados el 2026-12-04 (`R1–R18`, `T1–T7`). No hay puerta abierta.
- **Alcance de este ciclo:** **solo T3-enmienda** (a) y (b): contrato
  estructural de las dos páginas independientes
  `app/elecciones/[id]/ccaa/[code]/page.tsx` y
  `app/elecciones/[id]/provincia/[code]/page.tsx`. **Fuera de alcance:** T4
  (implementación), T5-enmienda (documentación), T7 (build/smoke) y cualquier
  test de lógica pura ya cubierto por T1/T2 (`territory.test.ts`,
  `hemicycle.test.ts`, `bff.test.ts`).
- **Trazabilidad:** `specs/024_web_election_territory/tests.md` (filas R4, R5,
  R6, R7, R9, R10, R12, R17 y T3-enmienda).
- **Archivos tocados por el `test-generator`:** `web/tests/structure.test.ts`,
  `specs/024_web_election_territory/tests.md` y este contrato. **No** se tocó
  producción, `docs/`, `package.json`, `pnpm-lock.yaml`,
  requirements/design/tasks ni `feature_list.json`. Sin dependencias nuevas.
  Sin fixtures, snapshots ni assets.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los dos tests nuevos son **herméticos** (`existsSync` +
`readFileSync` de los `.tsx`); `gold_live.test.ts` conserva su comportamiento
live (0 skips en este checkout).

## Contrato T3-enmienda por archivo

### `web/tests/structure.test.ts` (ampliado)

Se conservan intactos los tests de T1/T2-enmienda (150). Cambios:

1. **Nuevo** `community page: force-dynamic Server Component with INE
   validation, 404 and donut fiche` (R4, R5, R7, R9, R10, R17). Sobre
   `app/elecciones/[id]/ccaa/[code]/page.tsx`:
   - existe; `export const dynamic = "force-dynamic"`; sin `"use client"`, sin
     `<main>`, sin `"use server"`; `await …params`.
   - importa `notFound` de `next/navigation`; usa `parseElectionId` y
     `parseCommunityIneCode` (y **no** `parseProvinceIneCode`).
   - orden: ambos `parse*` y el primer `notFound(` quedan **antes** de
     `getElectionById` (404 sin BD); el último `notFound(` queda **después** de
     `getCommunityResults` (404 si la CCAA no tiene filas).
   - consulta `getElectionById`, `getCommunityResults`, `getCommunitySeats`,
     `getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`.
   - monta `ElectionScopeView` con `seatChartVariant="donut"`; importa y monta
     `TerritoryList`; título «Provincias de …»; `buildProvinceHref` +
     `hrefForArea`.
   - `lib/territory.ts` con `groupCommunityStandings|findSelectedArea`,
     `groupProvinceStandings`, `buildCommunitySummaryMetrics`, `summaryMetrics`;
     `breadcrumbs` con `/elecciones` y `/elecciones/${electionId}`;
     `formatElectionBreadcrumbLabel`.
   - sin `?ccaa=` ni componentes retirados.

2. **Nuevo** `province page: force-dynamic Server Component with INE
   validation, 404, breadcrumbs and donut` (R6, R7, R9, R10, R17). Sobre
   `app/elecciones/[id]/provincia/[code]/page.tsx`:
   - existe; `force-dynamic`; sin `"use client"`, sin `<main>`, sin
     `"use server"`; `await …params`.
   - `notFound` de `next/navigation`; `parseElectionId` y
     `parseProvinceIneCode` (y **no** `parseCommunityIneCode`).
   - orden: `parse*` y primer `notFound(` **antes** de `getElectionById`;
     último `notFound(` **después** de `getProvinceResultsByCode(`.
   - consulta `getElectionById`, `getProvinceResultsByCode`,
     `getProvinceSeatsByCode`; **no** `getProvince*ByCommunity`.
   - monta `ElectionScopeView` con `seatChartVariant="donut"`.
   - `groupProvinceStandings` + `findSelectedArea|.find(`; `communityIneCode`;
     `buildProvinceSummaryMetrics`, `summaryMetrics`; `buildCommunityHref`;
     `breadcrumbs` con `/elecciones` y `/elecciones/${electionId}`;
     `formatElectionBreadcrumbLabel`; `backHref`/`backLabel` con «Volver a».
   - sin `?ccaa=` ni componentes retirados.

3. **Modificado** `BFF boundary: detail page, shared components and 404 stay
   outside the data layer` (R12): la lista de ficheros añade las dos páginas
   nuevas. Comprueba existencia y ausencia de SQL/`pg`/
   `NEXT_PUBLIC_DATABASE_URL`/`"use server"`. No se duplican esas aserciones
   dentro de los dos tests de página.

## RED real de T3-enmienda

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 152
ℹ suites 0
ℹ pass 149
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 248.820208
```

Los **3 fallos** son `AssertionError` por las dos rutas nuevas ausentes (cero
`SyntaxError`, `TypeError`, `ReferenceError` ni fallos de entorno). Los 149
tests verdes confirman que T1/T2-enmienda (150) siguen intactos salvo el test
de frontera BFF, que este ciclo amplía y por eso aparece en rojo:

| Test | Motivo literal |
| --- | --- |
| `BFF boundary: detail page, shared components and 404 stay outside the data layer` | `falta app/elecciones/[id]/ccaa/[code]/page.tsx` |
| `community page: force-dynamic Server Component with INE validation, 404 and donut fiche` | `falta app/elecciones/[id]/ccaa/[code]/page.tsx` |
| `province page: force-dynamic Server Component with INE validation, 404, breadcrumbs and donut` | `falta app/elecciones/[id]/provincia/[code]/page.tsx` |

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t3-amendment-red.txt`.
`cd web && pnpm lint` — **exit 0**.

### Fallos esperados para el implementer (T4)

1. Crear `web/app/elecciones/[id]/ccaa/[code]/page.tsx` (Server Component
   `force-dynamic`, `await params`, `parseElectionId` +
   `parseCommunityIneCode` → `notFound()` antes de BD, lectura de elección +
   comunidad + provincias, `ElectionScopeView` donut con breadcrumbs y
   `buildCommunitySummaryMetrics`, `TerritoryList` «Provincias de …» con
   `buildProvinceHref`).
2. Crear `web/app/elecciones/[id]/provincia/[code]/page.tsx` (Server Component
   `force-dynamic`, `await params`, `parseElectionId` + `parseProvinceIneCode`
   → `notFound()` antes de BD, lectura por código, `ElectionScopeView` donut con
   breadcrumb completo y `buildCommunityHref`, `backHref` a la CCAA,
   `buildProvinceSummaryMetrics`).

## Inventario de propiedad T3-enmienda

Sin fixtures, snapshots ni assets: el inventario es la suite `web/tests/*.test.ts`.
SHA-256 con `shasum -a 256` sobre los bytes reales. **Altas:** ninguna. **Bajas:**
ninguna.

### Baseline ANTES de editar T3-enmienda (2026-12-04, cierre T1/T2-enmienda)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 56819 | `3878b3204178e5208173c3de4afdb7ccaafd1a54f22b8a7010a943678a312d93` |
| `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

### Estado FINAL de T3-enmienda (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| sin cambios | `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| sin cambios | `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| sin cambios | `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| sin cambios | `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| sin cambios | `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modificar | `web/tests/structure.test.ts` | 65692 | `bc38fc1536cf5a9db7f819d70e9a9a154f7f54e87ca1ded841adb2388a2ffc97` |
| sin cambios | `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

- Los ocho archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de este ciclo debe refrescar esta tabla, el RED y
  `specs/024_web_election_territory/tests.md` antes de reanudar la
  implementación.

---

# Test contract — T5 de la ENMIENDA (RED), 2026-12-04

> **T1–T4-enmienda ya cerraron en GREEN** (152/152 tests, `pnpm lint` y
> `pnpm exec tsc --noEmit` limpios). Esta sección **extiende** el contrato
> anterior; no lo sustituye.

- **Feature:** `id 24` `web_election_territory` (epic `web-sections`), estado
  `in_progress` en `feature_list.json`.
- **Rama / checkout:** `feature/web-election-territory` en
  `/Users/javier/Developer/1poller` (HEAD `38d717a`, sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  enmendados el 2026-12-04 (`R18` y `T5`); sin puerta abierta.
- **Alcance de este ciclo:** **solo T5-enmienda** (RED de R18): reescribir en
  `web/tests/docs.test.ts` los tres tests de documentación para el diseño
  enmendado (`docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`). **Fuera de
  alcance:** editar esos tres documentos (T6), producción y build/smoke (T7).
- **Archivos tocados por el `test-generator`:** `web/tests/docs.test.ts`,
  `specs/024_web_election_territory/tests.md` y este contrato. **No** se tocó
  `docs/db/gold.md`, `web/AGENTS.md`, `web/README.md` (T6), producción,
  `package.json`, `pnpm-lock.yaml`, requirements/design/tasks ni
  `feature_list.json`. Sin dependencias nuevas ni fixtures/snapshots/assets.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los tres tests son **herméticos** (`readFileSync` de los
documentos, sin red ni BD); `gold_live.test.ts` conserva su comportamiento live
(0 skips en este checkout).

## Contrato T5-enmienda por archivo

### `web/tests/docs.test.ts` (tres tests reescritos, sin duplicar)

Se conservan intactos los 7 tests previos del archivo (scaffold/BFF de
`web/AGENTS.md`, convenciones, arquitectura/entorno, quickstart, Stitch/charts,
contrato `gold` de `/elecciones`, dependencias de gráficos y rutas del README).
Se **sustituyen** los tres tests del diseño antiguo con `?ccaa=` (no se
duplican). Helpers existentes reutilizados: `read`, `assertContains`, `section`.

1. `docs/db/gold.md maps the CCAA and province routes without ?ccaa` (R18):
   - `section(gold, "## Contrato gold ↔ front")` y sus filas `|`.
   - **Conserva** las 13 filas previas (prefijo exacto `| <etiqueta>`):
     `Elecciones — índice`, `Elecciones — ficha`, `Resultados — portada`,
     `Resultados — nacional`, `Resultados — mapa de CCAA`, `Resultados —
     provincia`, `Resultados — municipio`, `Resultados — escaños nacionales`,
     `Resultados — escaños por provincia`, `Resultados — mesas del municipio`,
     `Resultados — detalle de mesa`, `Sondeos — tendencia`, `Sondeos — tabla`.
   - **Fila CCAA:** contiene `desglose por CCAA`, `/elecciones/[id]`,
     `/elecciones/[id]/ccaa/[code]`, `result_by_area`, `election_seat`,
     `community_ine_code` y `level = 'community'`.
   - **Fila provincial:** contiene `desglose provincial`,
     `/elecciones/[id]/ccaa/[code]`, `/elecciones/[id]/provincia/[code]`,
     `result_by_area`, `election_seat`, `province_ine_code` y
     `level = 'province'`.
   - El contrato menciona `/api/gold/elections/[id]/territory`,
     `community_ine_code`, `election_seat` y `result_by_area`.
   - **Negativo:** el documento completo no contiene `?ccaa`.
2. `web/AGENTS.md documents the territory pages, shared components and BFF`
   (R18): contiene las rutas `/elecciones/[id]/ccaa/[code]` y
   `/elecciones/[id]/provincia/[code]`, `/api/gold/elections/[id]/territory`,
   `_lib/territory.ts`, `lib/territory.ts`, los 6 componentes compartidos
   (`components/election-scope-view.tsx`, `components/scope-header.tsx`,
   `components/scope-summary-card.tsx`, `components/seat-chart.tsx`,
   `components/results-table.tsx`, `components/territory-list.tsx`), los
   servicios `getCommunityResults`, `getCommunitySeats`,
   `getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`,
   `getProvinceResultsByCode`, `getProvinceSeatsByCode`, los validadores
   `parseTerritoryLevel`, `parseCommunityIneCode`, `parseProvinceIneCode`, y
   menciona breadcrumbs (`/breadcrumb/i`) y donut (`/donut/i`).
   **Negativo:** sin `?ccaa` ni `territory-breakdown`/`seat-hemicycle`/
   `national-results-table`.
3. `web/README.md lists the territory routes and endpoint without ?ccaa` (R18):
   contiene `/elecciones/[id]/ccaa/[code]`,
   `/elecciones/[id]/provincia/[code]` y
   `/api/gold/elections/[id]/territory`. **Negativo:** sin `?ccaa` ni
   `territory-breakdown`/`seat-hemicycle`/`national-results-table`.

## RED real de T5-enmienda

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 152
ℹ suites 0
ℹ pass 149
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 306.502959
```

Los **3 fallos** son `AssertionError` por la documentación aún en el diseño
antiguo (cero `SyntaxError`, `TypeError`, `ReferenceError` ni fallos de
entorno). Los 149 tests previos de T1–T4-enmienda siguen verdes.

| Archivo | Test | Motivo literal |
| --- | --- | --- |
| `web/tests/docs.test.ts` | `docs/db/gold.md maps the CCAA and province routes without ?ccaa` | `docs/db/gold.md debe mapear el desglose por CCAA (/elecciones/[id] y /elecciones/[id]/ccaa/[code]) con result_by_area + election_seat agregado por CCAA y level = 'community'` |
| `web/tests/docs.test.ts` | `web/AGENTS.md documents the territory pages, shared components and BFF` | `web/AGENTS.md debe mencionar /elecciones/[id]/ccaa/[code]` |
| `web/tests/docs.test.ts` | `web/README.md lists the territory routes and endpoint without ?ccaa` | `web/README.md debe mencionar /elecciones/[id]/ccaa/[code]` |

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t5-amendment-red.txt`.
`cd web && pnpm lint` — **exit 0**; `cd web && pnpm exec tsc --noEmit` — **exit 0**.

### Fallos esperados para el implementer (T6)

1. `docs/db/gold.md`: en `## Contrato gold ↔ front` sustituir/reescribir las
   dos filas de desglose para que la de CCAA cubra `/elecciones/[id]` y
   `/elecciones/[id]/ccaa/[code]` (niveles `community` con escaños agregados
   `election_seat` vía `result_by_area`) y la provincial cubra
   `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]`
   (`level = 'province'`, `province_ine_code`), citando
   `GET /api/gold/elections/[id]/territory`; conservar las 13 filas previas y
   retirar toda mención a `?ccaa`.
2. `web/AGENTS.md`: documentar las dos rutas nuevas, los breadcrumbs, el donut
   completo en CCAA/provincia, el endpoint territorial, `_lib/territory.ts`,
   `lib/territory.ts`, los 6 componentes compartidos, los 6 servicios y los 3
   validadores; retirar `?ccaa` y los componentes `territory-breakdown`,
   `seat-hemicycle` y `national-results-table`.
3. `web/README.md`: listar las dos rutas nuevas y el endpoint territorial;
   retirar `?ccaa` y los componentes retirados.
4. Sin tocar `models.py`, migraciones Alembic ni `docs/db/schema.drawio`.

## Inventario de propiedad T5-enmienda

Sin fixtures, snapshots ni assets: el inventario son los `web/tests/*.test.ts`.
SHA-256 con `shasum -a 256` sobre los bytes reales. **Altas:** ninguna.
**Bajas:** ninguna.

### Baseline ANTES de editar T5-enmienda (2026-12-04, cierre T3-enmienda)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| `web/tests/docs.test.ts` | 8693 | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 65692 | `bc38fc1536cf5a9db7f819d70e9a9a154f7f54e87ca1ded841adb2388a2ffc97` |
| `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

### Estado FINAL de T5-enmienda (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| sin cambios | `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| modificar | `web/tests/docs.test.ts` | 10610 | `6c3b91695f4ed9369f3c0000fee65109608c20c26cb37afb77864b3e47d50a5d` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| sin cambios | `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| sin cambios | `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| sin cambios | `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| sin cambios | `web/tests/structure.test.ts` | 65692 | `bc38fc1536cf5a9db7f819d70e9a9a154f7f54e87ca1ded841adb2388a2ffc97` |
| sin cambios | `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

- Los ocho archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de este ciclo debe refrescar esta tabla, el RED y
  `specs/024_web_election_territory/tests.md` antes de reanudar la
  implementación.

### Documentos objetivo de T6 — baseline intacto en este ciclo

El `test-generator` **no** los modifica; el implementer debe cambiarlos hasta
poner verdes los tests. SHA-256 actual (baseline):

| Path | Bytes | SHA-256 actual (debe cambiar en T6 salvo que ya cumpla) |
| --- | --- | --- |
| `docs/db/gold.md` | 10853 | `62025e349cca7afb312f9b47be7fabc2f7325a994d80fd147953a68f6999ec94` |
| `web/AGENTS.md` | 9867 | `eb7a52c3b1843ae0e8713a01d1412bfa11176e2ea0825e40e7efd1caecc393d6` |
| `web/README.md` | 4183 | `9a0523b4cc338cbfced5784239f411660c4a2873eb4d61f6422dd005f152d91b` |

Nota: `docs/db/gold.md` ya cambió respecto al baseline histórico de T5
(`aec66ef0…`) al adaptarse parte del contrato en ciclos previos; sigue en rojo
porque la fila de desglose provincial todavía cita `?ccaa=` y la de CCAA no
incluye la ruta `/ccaa/[code]`.

---

# Test contract — T5 de la ENMIENDA (métricas), RED, 2026-12-04

> **T1–T4-enmienda ya cerraron en GREEN**. En este checkout la suite parte de
> **152 tests / 149 pass / 3 fail**, donde los 3 fallos son los ya conocidos de
> `docs.test.ts` (R18) pendientes de **T8**; no los introduce este ciclo y el
> `test-generator` no los toca. Esta sección **extiende** el contrato anterior;
> no lo sustituye.

- **Feature:** `id 24` `web_election_territory` (epic `web-sections`), estado
  `in_progress` en `feature_list.json`.
- **Rama / checkout:** `feature/web-election-territory` en
  `/Users/javier/Developer/1poller` (HEAD `38d717a`, sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  enmendados el 2026-12-04 (`R1–R18`, `T1–T9`); sin puerta abierta.
- **Alcance de este ciclo:** **solo T5** (a)–(f) de `tasks.md`: 8 métricas
  compartidas desde `gold.station_turnout`, servicios de turnout y donut limpio
  sin línea divisoria. **Fuera de alcance:** implementación (T6), documentación
  (T7/T8) y build/smoke (T9).
- **Archivos tocados por el `test-generator`:** `web/tests/gold_contract.test.ts`,
  `web/tests/territory.test.ts`, `web/tests/bff.test.ts`,
  `web/tests/structure.test.ts`, `web/tests/hemicycle.test.ts`,
  `web/tests/gold_live.test.ts`, `specs/024_web_election_territory/tests.md` y
  este contrato. **No** se tocó producción, `docs/`, `package.json`,
  `pnpm-lock.yaml`, requirements/design/tasks ni `feature_list.json`. Sin
  dependencias nuevas. Sin fixtures, snapshots ni assets.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los tests nuevos son **herméticos** salvo el live de
`gold_live.test.ts`, que usa `t.skip` si falta `DATABASE_URL` o Postgres. En
este checkout `.env.local` existe y el live se ejecuta.

## Contrato T5-enmienda por archivo

### (a) `web/tests/gold_contract.test.ts`

- `every GOLD_SQL entry is a single read-only SELECT over contract views`:
  inventario exacto de **13** claves; añade `community_turnout` y
  `province_turnout` y exige que cada una sea igual a `SQL_COMMUNITY_TURNOUT` /
  `SQL_PROVINCE_TURNOUT`.
- `community turnout query aggregates station_turnout by community` (R4, R5,
  R11, R17): únic `SELECT` de solo lectura sobre `gold.station_turnout`,
  `SUM(census|null_votes|blank_votes|candidature_votes|valid_votes|voters)`,
  `ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2)`,
  `WHERE election_id = $1 AND community_ine_code = $2` y
  `GROUP BY community_ine_code`.
- `province turnout query aggregates station_turnout by province` (R4, R5, R11,
  R17): mismo contrato con `province_ine_code = $2` y
  `GROUP BY province_ine_code`.

### (b) `web/tests/territory.test.ts`

- **Retirados** los dos tests de `buildCommunitySummaryMetrics` y
  `buildProvinceSummaryMetrics` (y su lista `FORBIDDEN_SUMMARY_LABELS`), sin
  duplicarlos.
- **Nuevos** (R4, R5, R6, R10, R17):
  1. `buildTurnoutSummaryMetrics formats the eight shared metrics in es-ES`:
     `deepEqual` de las 8 entradas exactas (`Censo`/`Votantes`/`Participación`/
     `Abstención`/`Votos válidos`/`Votos a candidaturas`/`Votos en blanco`/
     `Votos nulos`), valores `formatInteger`/`formatPercent` en `es-ES` y sus
     `detail` (`electores`, `sobre el censo`, `N electores`, `contabilizados`,
     `válidos`, `no válidos`).
  2. `buildTurnoutSummaryMetrics shows em dashes for a null turnout percentage`:
     `turnoutPct: null` → `Participación` y `Abstención` `"—"` con los contadores
     enteros reales.
  3. `buildTurnoutSummaryMetrics keeps the eight labels with em dashes when
     empty`: `null` → las 8 etiquetas, todos los `value` `"—"`, ningún detalle
     con dígitos ni `"0 electores"`.

### (c) `web/tests/hemicycle.test.ts`

- **Retirados** los 4 tests de los helpers huérfanos (`DONUT_VIEWBOX`,
  `computeDonutMajorityAngle`, `computeDonutMajorityGuide` y sus tipos/fixtures).
- **Conservado** `selectTerritorySeatChartMode is donut above zero and empty at
  zero` (`0` → `"empty"`; `1/12/31/37/61` → `"donut"`), con import directo.
- Se conservan `computeMajorityThreshold` y `computeMajorityGuide` del
  hemiciclo nacional y el resto de tests de geometría.

### (d) `web/tests/bff.test.ts`

- **Nuevo** `turnout gold services reject invalid INE codes with RangeError`
  (R4, R6, R14, R17): `getCommunityTurnout` rechaza `"00"`, `"20"`, `"abc"` y
  `getProvinceTurnout` rechaza `"00"`, `"53"`, `"abc"` con `RangeError` antes de
  `queryRows()` (sin BD). Matriz `200`/`400`/`404`/`500`, inventario, parsers y
  errores provinciales intactos.

### (e) `web/tests/structure.test.ts`

- `election detail page: national scope with the linked CCAA list only`: exige
  `buildTurnoutSummaryMetrics`, prohíbe el array inline
  (`label: "Censo"|"Votantes"|…`) y los builders retirados.
- `election detail: reuses buildTurnoutSummaryMetrics for the eight metrics`
  (antes «keeps the eight national turnout metrics»): el helper compartido y
  ningún `label: "<métrica>"` inline; conserva `summaryMetrics` y `tabular-nums`.
- `seat-chart: circles keeps the majority guide and the donut stays clean`
  (sustituye al test de la guía radial): exige `selectTerritorySeatChartMode`,
  ausencia de `computeDonutMajorityGuide`/`DONUT_VIEWBOX` y del overlay
  `viewBox="0 0 200 200"`, **una sola `<line>`** (la del hemiciclo, después de
  `layout.dots.map` y junto a `majorityGuide`), badge «Mayoría absoluta»,
  `startAngle={90}`, `endAngle={-270}`, `ChartContainer`/`PieChart`, estado
  `empty` y ausencia de `176` hardcodeado.
- `lib/hemicycle.ts drops the orphan donut guide helpers` (R9, R17): el módulo
  ya no contiene `DONUT_VIEWBOX`, `DonutMajorityGuide`,
  `computeDonutMajorityAngle` ni `computeDonutMajorityGuide`, y conserva
  `selectTerritorySeatChartMode`, `computeMajorityThreshold` y
  `computeMajorityGuide`.
- `community page: …`: añade `getCommunityTurnout` a los servicios, exige
  `buildTurnoutSummaryMetrics`, el badge `Participación` y la ausencia de los
  builders retirados.
- `province page: …`: añade `getProvinceTurnout`, exige
  `buildTurnoutSummaryMetrics`, el badge `Participación` y la ausencia de los
  builders retirados.
- Se conservan la frontera BFF, los seis componentes compartidos, breadcrumbs,
  validación `404` y los tests de la variante `circles`.

### (f) `web/tests/gold_live.test.ts`

- **Nuevo** `live: community and province turnout are finite and coherent`
  (R4, R6, R11, R17): `t.skip` sin `DATABASE_URL`; con BD exige
  `getCommunityTurnout(congress, "01")` y `getProvinceTurnout(congress, "28")`
  con 6 contadores finitos, `census > 0`, `voters <= census`, `turnoutPct`
  `0..100` y `null` para la elección inexistente `999999999`.

## RED real de T5-enmienda (métricas)

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 155
ℹ suites 0
ℹ pass 138
ℹ fail 17
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 280.266125
```

**14 fallos son de este ciclo** y **3 son el RED preexistente de documentación**
(R18, pendiente de T8). Cero `SyntaxError`, `TypeError`, `ReferenceError` o
fallos de entorno/BD; todos son `AssertionError` por comportamiento pendiente.

| Archivo | Tests en rojo | Motivo |
| --- | --- | --- |
| `web/tests/gold_contract.test.ts` | 3 | inventario de 13 claves; `SQL_COMMUNITY_TURNOUT` y `SQL_PROVINCE_TURNOUT` ausentes |
| `web/tests/territory.test.ts` | 3 | `buildTurnoutSummaryMetrics` ausente (3 casos) |
| `web/tests/bff.test.ts` | 1 | `getCommunityTurnout`/`getProvinceTurnout` ausentes |
| `web/tests/structure.test.ts` | 5 | página nacional sin helper; `seat-chart` con la línea divisoria; `lib/hemicycle.ts` con los helpers huérfanos; páginas CCAA/provincia sin turnout |
| `web/tests/gold_live.test.ts` | 1 | servicios de turnout ausentes |
| `web/tests/docs.test.ts` | 3 | RED preexistente de T8 (documentación aún con `?ccaa=`) |

Mensajes representativos (salida literal):

```text
✖ turnout gold services reject invalid INE codes with RangeError
  AssertionError [ERR_ASSERTION]: falta la exportación getCommunityTurnout

✖ every GOLD_SQL entry is a single read-only SELECT over contract views
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  -   'community_turnout'
  -   'province_turnout'

✖ community turnout query aggregates station_turnout by community
  AssertionError [ERR_ASSERTION]: falta la exportación SQL_COMMUNITY_TURNOUT

✖ province turnout query aggregates station_turnout by province
  AssertionError [ERR_ASSERTION]: falta la exportación SQL_PROVINCE_TURNOUT

✖ live: community and province turnout are finite and coherent
  AssertionError [ERR_ASSERTION]: falta getCommunityTurnout

✖ election detail page: national scope with the linked CCAA list only
  AssertionError [ERR_ASSERTION]: reutiliza el helper compartido de las 8 métricas

✖ election detail: reuses buildTurnoutSummaryMetrics for the eight metrics
  AssertionError [ERR_ASSERTION]: usa el helper compartido de las 8 métricas

✖ seat-chart: circles keeps the majority guide and the donut stays clean
  AssertionError [ERR_ASSERTION]: el donut resuelve el modo con selectTerritorySeatChartMode

✖ lib/hemicycle.ts drops the orphan donut guide helpers
  AssertionError [ERR_ASSERTION]: retira DONUT_VIEWBOX

✖ community page: force-dynamic Server Component with INE validation, 404 and donut fiche
  AssertionError [ERR_ASSERTION]: consulta getCommunityTurnout

✖ province page: force-dynamic Server Component with INE validation, 404, breadcrumbs and donut
  AssertionError [ERR_ASSERTION]: consulta getProvinceTurnout

✖ buildTurnoutSummaryMetrics formats the eight shared metrics in es-ES
  AssertionError [ERR_ASSERTION]: territory.ts debe exportar buildTurnoutSummaryMetrics
```

Salida completa: `/tmp/t5-metrics-red-final.txt` (capturada durante la
ejecución).
`cd web && pnpm lint` — **exit 0**; `cd web && pnpm exec tsc --noEmit` —
**exit 0**.

### Fallos esperados para el implementer (T6)

1. `web/lib/dto.ts`: `AreaTurnout` (`census`, `nullVotes`, `blankVotes`,
   `candidatureVotes`, `validVotes`, `voters`, `turnoutPct`).
2. `web/app/api/_lib/gold.ts`: `SQL_COMMUNITY_TURNOUT` y
   `SQL_PROVINCE_TURNOUT` (SQL exacto de `design.md`) registradas en `GOLD_SQL`
   (13 entradas), `mapTurnoutRow` y `getCommunityTurnout`/`getProvinceTurnout`
   con validación defensiva `RangeError` y `null` sin filas.
3. `web/lib/territory.ts`: sustituir `buildCommunitySummaryMetrics` y
   `buildProvinceSummaryMetrics` por `buildTurnoutSummaryMetrics` (8 métricas,
   `"—"` si `null`).
4. `web/lib/hemicycle.ts`: retirar `DONUT_VIEWBOX`, `DonutMajorityGuide`,
   `computeDonutMajorityAngle` y `computeDonutMajorityGuide`.
5. `web/components/seat-chart.tsx`: en `variant="donut"` retirar el overlay SVG,
   la `<line>` y la etiqueta radial; resolver el modo con
   `selectTerritorySeatChartMode(layout.totalSeats)` para `0` → `"empty"`;
   conservar badge, contador, leyenda, `startAngle={90}`, `endAngle={-270}` y la
   guía `<line>`/`computeMajorityGuide` solo en `circles`.
6. `web/app/elecciones/[id]/page.tsx`: usar `buildTurnoutSummaryMetrics(election)`.
7. `web/app/elecciones/[id]/ccaa/[code]/page.tsx`: cargar
   `getCommunityTurnout(electionId, communityCode)` en paralelo, pasar el helper
   y el badge `Participación` con fallback `"—"`.
8. `web/app/elecciones/[id]/provincia/[code]/page.tsx`: cargar
   `getProvinceTurnout(electionId, provinceCode)` en paralelo, pasar el helper y
   el badge `Participación`.

## Inventario de propiedad T5-enmienda (métricas)

Sin fixtures, snapshots ni assets: el inventario son los `web/tests/*.test.ts`.
SHA-256 con `shasum -a 256` sobre los bytes reales. **Altas:** ninguna.
**Bajas:** ninguna a nivel de fichero.

### Baseline ANTES de editar T5-métricas (2026-12-04, cierre T5-docs)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 49120 | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` |
| `web/tests/docs.test.ts` | 10610 | `6c3b91695f4ed9369f3c0000fee65109608c20c26cb37afb77864b3e47d50a5d` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 12431 | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` |
| `web/tests/gold_live.test.ts` | 10401 | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` |
| `web/tests/hemicycle.test.ts` | 23737 | `98f937ac9768804df4281e7375dc2b1712d864cbbbc0de37c83f7ddc1b34084a` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 65692 | `bc38fc1536cf5a9db7f819d70e9a9a154f7f54e87ca1ded841adb2388a2ffc97` |
| `web/tests/territory.test.ts` | 22443 | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` |

### Estado FINAL de T5-métricas (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| modificar | `web/tests/bff.test.ts` | 50043 | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` |
| sin cambios | `web/tests/docs.test.ts` | 10610 | `6c3b91695f4ed9369f3c0000fee65109608c20c26cb37afb77864b3e47d50a5d` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| modificar | `web/tests/gold_contract.test.ts` | 14999 | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` |
| modificar | `web/tests/gold_live.test.ts` | 13520 | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` |
| modificar | `web/tests/hemicycle.test.ts` | 18819 | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| modificar | `web/tests/structure.test.ts` | 67982 | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` |
| modificar | `web/tests/territory.test.ts` | 22818 | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

- **Altas:** ninguna. **Bajas:** ninguna. Sin fixtures/snapshots/assets.
- `docs.test.ts`, `format.test.ts` y `logging.test.ts` conservan exactamente el
  SHA baseline.
- **Tests retirados sin equivalente 1:1:** `buildCommunitySummaryMetrics
  exposes only real gold data`, `buildProvinceSummaryMetrics exposes only real
  gold data` (sustituidos por los 3 de `buildTurnoutSummaryMetrics`) y los 3 de
  geometría huérfana del donut (`DONUT_VIEWBOX…`, `computeDonutMajorityAngle…`,
  `computeDonutMajorityGuide…`).
- **Tests renombrados:** `seat-chart: circles variant keeps the hemicycle and
  donut draws the 360-degree ring` → `seat-chart: circles keeps the majority
  guide and the donut stays clean`; `election detail: keeps the eight national
  turnout metrics` → `election detail: reuses buildTurnoutSummaryMetrics for the
  eight metrics`.
- Cualquier corrección futura de este ciclo debe refrescar esta tabla, el RED y
  `specs/024_web_election_territory/tests.md` antes de reanudar la
  implementación.

---

# Test contract — T7 de la ENMIENDA (RED), 2026-12-04

> **T1–T6-enmienda ya cerraron en GREEN** (155 tests, 152 pass; los 3 fallos
> preexistentes son los de `docs.test.ts`/R18 que este ciclo amplía). Esta
> sección **extiende** el contrato anterior; no lo sustituye.

- **Feature:** `id 24` `web_election_territory` (epic `web-sections`), estado
  `in_progress` en `feature_list.json`.
- **Rama / checkout:** `feature/web-election-territory` en
  `/Users/javier/Developer/1poller` (HEAD `38d717a`, sin commits nuevos).
- **Spec aprobado:** `specs/024_web_election_territory/{requirements,design,tasks}.md`
  enmendados el 2026-12-04 (`R18` y `T7`); sin puerta abierta.
- **Alcance de este ciclo:** **solo T7-enmienda** (RED de R18): ampliar en
  `web/tests/docs.test.ts` los tres tests de documentación existentes para el
  diseño enmendado (rutas, 6 componentes compartidos, endpoint BFF,
  `station_turnout`, servicios de turnout, `buildTurnoutSummaryMetrics` con 8
  métricas y donut limpio sin guía). **Fuera de alcance:** editar
  `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md` (T8), producción y
  build/smoke (T9).
- **Archivos tocados por el `test-generator`:** `web/tests/docs.test.ts`,
  `specs/024_web_election_territory/tests.md` y este contrato. **No** se tocó
  `docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`, producción,
  `package.json`, `pnpm-lock.yaml`, requirements/design/tasks ni
  `feature_list.json`. Sin dependencias nuevas ni fixtures/snapshots/assets.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Los tres tests son **herméticos** (`readFileSync` de los
documentos, sin red ni BD); `gold_live.test.ts` conserva su comportamiento live
(0 skips en este checkout). `cd web && pnpm lint` — **exit 0**.

## Contrato T7 por archivo

### `web/tests/docs.test.ts` (tres tests ampliados, sin duplicar)

Se conservan intactos los 7 tests previos del archivo (scaffold/BFF de
`web/AGENTS.md`, convenciones, arquitectura/entorno, quickstart, Stitch/charts,
contrato `gold` de `/elecciones`, dependencias de gráficos y rutas del README).
Se **amplían** los tres tests de R18 ya existentes (mismos nombres, sin tests
nuevos ni duplicados). Helpers existentes reutilizados: `read`,
`assertContains`, `section`.

1. `docs/db/gold.md maps the CCAA and province routes without ?ccaa` (R18):
   - Conserva las 13 filas previas (prefijo exacto `| <etiqueta>`) y la
     ausencia de `?ccaa` en todo el documento.
   - **Fila CCAA** (`desglose por CCAA`): exige `/elecciones/[id]`,
     `/elecciones/[id]/ccaa/[code]`, `result_by_area`, `election_seat`,
     **`station_turnout`**, `community_ine_code` y `level = 'community'`.
   - **Fila provincial** (`desglose provincial`): exige
     `/elecciones/[id]/ccaa/[code]`, `/elecciones/[id]/provincia/[code]`,
     `result_by_area`, `election_seat`, **`station_turnout`**,
     `province_ine_code` y `level = 'province'`.
   - El contrato menciona `/api/gold/elections/[id]/territory`,
     `community_ine_code`, `election_seat`, `result_by_area` y
     **`station_turnout`** (agregación del turnout por ámbito).
2. `web/AGENTS.md documents the territory pages, shared components and BFF`
   (R18): contiene las rutas `/elecciones/[id]/ccaa/[code]` y
   `/elecciones/[id]/provincia/[code]`, `/api/gold/elections/[id]/territory`,
   `_lib/territory.ts`, `lib/territory.ts`, los 6 componentes compartidos
   (`components/election-scope-view.tsx`, `components/scope-header.tsx`,
   `components/scope-summary-card.tsx`, `components/seat-chart.tsx`,
   `components/results-table.tsx`, `components/territory-list.tsx`), los seis
   servicios de resultados/escaños, **`getCommunityTurnout`**,
   **`getProvinceTurnout`**, **`buildTurnoutSummaryMetrics`**,
   **`station_turnout`**, y los validadores `parseTerritoryLevel`,
   `parseCommunityIneCode`, `parseProvinceIneCode`.
   - Exige `/breadcrumb/i`, `/donut/i`, **`/sin línea divisoria|sin guía/i`** y
     **`/8 métricas|ocho métricas/i`**.
   - **Negativo:** sin `?ccaa` ni `territory-breakdown`/`seat-hemicycle`/
     `national-results-table`/`DONUT_VIEWBOX`/`computeDonutMajorityAngle`/
     `computeDonutMajorityGuide`.
3. `web/README.md lists the territory routes and endpoint without ?ccaa`
   (R18): contiene `/elecciones/[id]`, `/elecciones/[id]/ccaa/[code]`,
   `/elecciones/[id]/provincia/[code]`,
   `/api/gold/elections/[id]/territory` y **`station_turnout`**; exige
   `/turnout|participación/i`. **Negativo:** sin `?ccaa` ni los componentes y
   helpers retirados.

## RED real de T7-enmienda

Comando: `cd web && pnpm test` — **exit code 1**.

```text
ℹ tests 155
ℹ pass 152
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Los **3 fallos** son `AssertionError` por la documentación aún en el diseño
antiguo (cero `SyntaxError`, `TypeError`, `ReferenceError` ni fallos de
entorno/BD). Los 152 tests previos de T1–T6-enmienda siguen verdes.

| Archivo | Test | Motivo literal |
| --- | --- | --- |
| `web/tests/docs.test.ts` | `docs/db/gold.md maps the CCAA and province routes without ?ccaa` | `docs/db/gold.md debe mapear el desglose por CCAA (/elecciones/[id] y /elecciones/[id]/ccaa/[code]) con result_by_area + election_seat + station_turnout, agregado por CCAA y level = 'community'` |
| `web/tests/docs.test.ts` | `web/AGENTS.md documents the territory pages, shared components and BFF` | `web/AGENTS.md debe mencionar /elecciones/[id]/ccaa/[code]` |
| `web/tests/docs.test.ts` | `web/README.md lists the territory routes and endpoint without ?ccaa` | `web/README.md debe mencionar /elecciones/[id]/ccaa/[code]` |

Salida completa:
`/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/territory-t7-red.txt`.
`cd web && pnpm lint` — **exit 0**.

### Fallos esperados para el implementer (T8)

1. `docs/db/gold.md`: en `## Contrato gold ↔ front`, añadir `station_turnout` a
   las filas de desglose por CCAA y provincial (turnout agregado por
   `community_ine_code`/`province_ine_code`), conservar las 13 filas previas y
   retirar `?ccaa`.
2. `web/AGENTS.md`: documentar las rutas, los 6 componentes compartidos,
   `getCommunityTurnout`/`getProvinceTurnout`, `buildTurnoutSummaryMetrics`
   (8 métricas), `station_turnout`, donut limpio sin línea divisoria y retirar
   `?ccaa`/componentes/helpers retirados.
3. `web/README.md`: listar `/elecciones/[id]`, las dos rutas territoriales y el
   endpoint, documentar `station_turnout`/turnout y retirar `?ccaa`.
4. Sin tocar `models.py`, migraciones Alembic ni `docs/db/schema.drawio`.

## Inventario de propiedad T7

Sin fixtures, snapshots ni assets: el inventario son los `web/tests/*.test.ts`.
SHA-256 con `shasum -a 256` sobre los bytes reales. **Altas:** ninguna.
**Bajas:** ninguna.

### Baseline ANTES de editar T7 (2026-12-04, cierre T6)

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 50043 | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` |
| `web/tests/docs.test.ts` | 10610 | `6c3b91695f4ed9369f3c0000fee65109608c20c26cb37afb77864b3e47d50a5d` |
| `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | 14999 | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` |
| `web/tests/gold_live.test.ts` | 13520 | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` |
| `web/tests/hemicycle.test.ts` | 18819 | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/structure.test.ts` | 67982 | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` |
| `web/tests/territory.test.ts` | 22818 | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

### Estado FINAL de T7 (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| sin cambios | `web/tests/bff.test.ts` | 50043 | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` |
| modificar | `web/tests/docs.test.ts` | 11543 | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` |
| sin cambios | `web/tests/format.test.ts` | 2372 | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| sin cambios | `web/tests/gold_contract.test.ts` | 14999 | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` |
| sin cambios | `web/tests/gold_live.test.ts` | 13520 | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` |
| sin cambios | `web/tests/hemicycle.test.ts` | 18819 | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| sin cambios | `web/tests/structure.test.ts` | 67982 | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` |
| sin cambios | `web/tests/territory.test.ts` | 22818 | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

- Los ocho archivos sin cambios conservan exactamente el SHA baseline.
- Cualquier corrección futura de este ciclo debe refrescar esta tabla, el RED y
  `specs/024_web_election_territory/tests.md` antes de reanudar la
  implementación.

### Documentos objetivo de T8 — baseline intacto en este ciclo

El `test-generator` **no** los modifica; el implementer debe cambiarlos hasta
poner verdes los tests. SHA-256 actual (baseline):

| Path | Bytes | SHA-256 actual (debe cambiar en T8) |
| --- | --- | --- |
| `docs/db/gold.md` | 10853 | `62025e349cca7afb312f9b47be7fabc2f7325a994d80fd147953a68f6999ec94` |
| `web/AGENTS.md` | 9867 | `eb7a52c3b1843ae0e8713a01d1412bfa11176e2ea0825e40e7efd1caecc393d6` |
| `web/README.md` | 4183 | `9a0523b4cc338cbfced5784239f411660c4a2873eb4d61f6422dd005f152d91b` |

