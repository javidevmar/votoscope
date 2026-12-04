# Implementación — feature 24 `web_election_territory` (T2 GREEN, primer slice)

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory` (sin operaciones git en esta sesión).
- **Contrato de test:** `progress/tests_web_election_territory.md` (leído completo).
- **Alcance:** solo T2 (walking skeleton CCAA + BFF base + frontera). Nada
  provincial (T4) ni documentación (T6).

## SHA-256 de los tests (baseline del contrato ↔ final)

Calculados con `shasum -a 256` en `web/tests/` antes y después de implementar.
Idénticos al contrato; ningún test/fixture fue tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `8d17c83a498155cddfbada6a43293e3aa607a94281724364374927edf8fb2cf9` | ✅ |
| `gold_contract.test.ts` | `06c77c89ddedce607f285a68bafd5f465a1547a88a27f0ca323cc58ee75abfd3` | ✅ |
| `structure.test.ts` | `ecf156ce8a7872a34f3ba5cc1dfab36b4b85efd721d0a5ff8894088fb1662813` | ✅ |
| `territory.test.ts` | `9330b1d7ac85809edbfe1bb8b77bb298c5903ed22cf16f5466ef748a7be6d54a` | ✅ |

## RED reproducido (antes de tocar producción)

```text
cd web && pnpm test
ℹ tests 121
ℹ pass 100
ℹ fail 21
ℹ skipped 0
exit 1
```

Fallos = comportamiento/módulo ausente, exactamente como el contrato
(`territory.test.ts` 4, `bff.test.ts` 10, `gold_contract.test.ts` 3,
`structure.test.ts` 4).

## GREEN

```text
cd web && pnpm test
ℹ tests 121
ℹ pass 121
ℹ fail 0
ℹ skipped 0
exit 0
```

```text
cd web && pnpm exec tsc --noEmit
exit 0
```

## `pnpm lint` — BLOQUEADO por defecto en test ajeno (T2 no cerrable aún)

```text
cd web && pnpm lint
web/tests/bff.test.ts
  899:3  error  Do not assign to the variable `module`.
         @next/next/no-assign-module-variable
exit 1
```

El único error está en `web/tests/bff.test.ts:899` (código propiedad del
`test-generator`, no del implementer):

```ts
const module = await import("../app/api/_lib/territory.ts");
```

El implementer **no puede editar tests**. Corrección necesaria (test-generator):
renombrar la variable local, p. ej. `territoryModule`. Con eso `pnpm lint`
debería quedar verde; no hay errores de lint en producción.

**Resultado de este ciclo: `tests_requested`.** La suite hermetica está en
GREEN y `tsc` limpio; falta que el `test-generator` corrija el único defecto de
lint del test para poder declarar T2 cerrada (`pnpm test && pnpm lint`).

## Ficheros de producción tocados

| Acción | Ruta |
| --- | --- |
| modificar | `web/lib/dto.ts` (`SeatChartMode`, `TerritoryLevel`, `CommunityResult`, `CommunitySeat`, `ProvinceResult`, `ProvinceSeat`, `TerritoryAreaDto`, `ElectionTerritoryResponse`) |
| modificar | `web/lib/hemicycle.ts` (importa y re-exporta `SeatChartMode` desde `dto.ts`) |
| crear | `web/lib/territory.ts` (`groupCommunityStandings`, `buildCommunityHref`, `getLeadingStanding`) |
| modificar | `web/app/api/_lib/params.ts` (`TERRITORY_LEVELS`, `parseTerritoryLevel`, `parseCommunityIneCode`, `parseProvinceIneCode`, `parseOptionalCommunityParam`, `readTerritoryRouteParams`) |
| modificar | `web/app/api/_lib/gold.ts` (`SQL_COMMUNITY_RESULTS`, `SQL_COMMUNITY_SEATS` en `GOLD_SQL`, `getCommunityResults`, `getCommunitySeats`) |
| crear | `web/app/api/_lib/territory.ts` (`handleGetElectionTerritory`, `200/400/404/500`, `no-store`, logging fijo sin credenciales) |
| crear | `web/app/api/gold/elections/[id]/territory/route.ts` (`GET`, `force-dynamic`, `await params`, sin SQL ni `pg`) |
| crear | `web/components/territory-breakdown.tsx` (Server Component, `Table`, `scope="col"`, enlaces `?ccaa=`, votos/%/escaños, estado vacío) |
| modificar | `web/app/elecciones/[id]/page.tsx` (consulta `getCommunityResults`/`getCommunitySeats` y monta `<TerritoryBreakdown>`, ficha nacional intacta) |

No se tocaron tests, fixtures, `package.json`, dependencias, requirements ni
design.

## Trazabilidad R ↔ test (slice T2)

| R | Test |
| --- | --- |
| R1 | `structure.test.ts` «election detail page: loads the community breakdown…»; `bff.test.ts` «…returns 200 for level=community» (usa `getCommunityResults` + `getCommunitySeats`) |
| R2 | `territory.test.ts` (grouping/orden/fusión, `buildCommunityHref`, `getLeadingStanding`); `gold_contract.test.ts` «community results…»; `structure.test.ts` «territory-breakdown…» |
| R3 | `structure.test.ts` «territory-breakdown…» (estado vacío) |
| R11 | `gold_contract.test.ts` «every GOLD_SQL entry…» (7 claves) + ambas consultas comunitarias |
| R12 | `structure.test.ts` «lib/territory.ts and lib/dto.ts…» y «BFF boundary» |
| R13 | `bff.test.ts` `parseTerritoryLevel`, route handler `no-store`, «returns 200 for level=community» |
| R14 | `bff.test.ts` validadores INE + «rejects invalid input with 400 before reading» |
| R15 | `bff.test.ts` «answers 404 without reading results or seats» |
| R16 | `bff.test.ts` «masks failures as 500 and logs without credentials» |
| R17 | Toda la suite hermética (`pnpm test`, 121/121) |

## Desviaciones / límites conscientes

- `handleGetElectionTerritory` solo resuelve `level=community`; el camino
  `level=province` queda deliberadamente fuera de T2 (se implementa en T4) y hoy
  cae en el `500 { error: "internal" }` enmascarado. Los tests provinciales aún
  no existen en este slice.
- `groupProvinceStandings`, `findSelectedArea`, `SQL_PROVINCE_*`, los servicios
  provinciales, `?ccaa` en la página y la documentación no se tocan (T3/T4/T5/T6).
- No se ejecutó `git` ni ninguna operación de estado.

---

# Implementación — T4 (GREEN), desglose provincial y `?ccaa=`

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory` (sin operaciones git en esta sesión).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T3 (RED)» leída completa; SHA-256 de los tests verificados
  contra la tabla «Estado FINAL de T3».
- **Alcance:** solo T4 (implementación GREEN de la selección `?ccaa=`, el
  desglose provincial y los gráficos `< 25`). No se tocó documentación (T6) ni
  build/smoke (T7), ni tests/fixtures/`package.json`/dependencias.

## RED reproducido (antes de tocar producción)

```text
cd web && pnpm test
ℹ tests 139
ℹ pass 122
ℹ fail 17
ℹ skipped 0
ℹ todo 0
exit 1
```

Los 17 fallos son `AssertionError` por comportamiento/módulo/función/prop
ausente, exactamente el reparto del contrato T3 (`territory` 3,
`gold_contract` 5, `bff` 4, `structure` 4, `gold_live` 1).

## GREEN

```text
cd web && pnpm test
ℹ tests 139
ℹ pass 139
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

```text
cd web && pnpm exec tsc --noEmit
exit 0
```

## SHA-256 de los tests (baseline T3 ↔ final T4)

Calculados con `shasum -a 256` en `web/tests/` antes y después de implementar.
Idénticos al contrato T3; ningún test/fixture fue tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` | ✅ |
| `gold_contract.test.ts` | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` | ✅ |
| `gold_live.test.ts` | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` | ✅ |
| `structure.test.ts` | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` | ✅ |
| `territory.test.ts` | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` | ✅ |

## Ficheros de producción tocados

| Acción | Ruta |
| --- | --- |
| modificar | `web/lib/territory.ts` (`groupProvinceStandings`, `findSelectedArea`) |
| modificar | `web/app/api/_lib/gold.ts` (`SQL_PROVINCE_RESULTS_BY_COMMUNITY`, `SQL_PROVINCE_SEATS_BY_COMMUNITY`, `SQL_PROVINCE_RESULTS_BY_CODE`, `SQL_PROVINCE_SEATS_BY_CODE` en `GOLD_SQL` → 11 entradas; `getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`, `getProvinceResultsByCode`, `getProvinceSeatsByCode` con `RangeError` defensivo) |
| modificar | `web/app/api/_lib/territory.ts` (`TerritoryReader` ampliado; caminos `level=province` con `community`/`province` y filtro opcional en `level=community`) |
| modificar | `web/app/api/gold/elections/[id]/territory/route.ts` (inyecta los cuatro servicios provinciales) |
| modificar | `web/app/elecciones/[id]/page.tsx` (`searchParams` async, `parseOptionalCommunityParam`, consulta provincial solo si la CCAA existe, ficha nacional y 404 intactos) |
| modificar | `web/components/territory-breakdown.tsx` (bloque de CCAA seleccionada + provincias con `SeatHemicycle`/`NationalResultsTable`, breadcrumb/limpieza y avisos) |
| modificar | `web/components/seat-hemicycle.tsx` (`title`/`emptyMessage` opcionales y `paddingAngle={donutData.length > 1 ? 2 : 0}`) |
| modificar | `web/components/national-results-table.tsx` (`emptyMessage` opcional) |

No se tocaron tests, fixtures, `package.json`, dependencias, requirements ni
design.

## Trazabilidad R ↔ test (slice T4)

| R | Test |
| --- | --- |
| R4 | `territory.test.ts` «findSelectedArea…»; `bff.test.ts` «…level=province&community=01»; `structure.test.ts` «validates ?ccaa and only loads provinces…» |
| R5 | `territory.test.ts` (`groupProvinceStandings` ×2, `findSelectedArea`); `bff.test.ts` los dos caminos `level=province`; `structure.test.ts` «territory-breakdown: reuses…» |
| R6 | `structure.test.ts` «validates ?ccaa…» (`parseOptionalCommunityParam` + aviso); `bff.test.ts` `parseOptionalCommunityParam` |
| R7 | `structure.test.ts` «validates ?ccaa…» (`findSelectedArea`/`.find`/`.some`); `territory.test.ts` «findSelectedArea… null» |
| R8 | `territory.test.ts` «groupProvinceStandings applies…» (Barcelona 32/Madrid 37 → circles); `structure.test.ts` «seat-hemicycle…» |
| R9 | `territory.test.ts` (Sevilla 12/Ceuta 1 → half-donut); `structure.test.ts` «seat-hemicycle…» |
| R10 | `territory.test.ts` (Melilla 0 → empty); `structure.test.ts` «seat-hemicycle…» y «national-results-table… emptyMessage» |
| R11 | `gold_contract.test.ts` «every GOLD_SQL entry…» (11 claves) + 4 consultas provinciales |
| R12 | `structure.test.ts` «territory-breakdown: reuses…» (Server Component, sin SQL/`pg`/URL) y «lib/territory.ts and lib/dto.ts…» |
| R13 | `bff.test.ts` los tres `200` (`community`, `province&community`, `province&province`) y el Route Handler `400` |
| R14 | `bff.test.ts` «rejects incoherent filters…», «Route Handler answers 400…» y «provincial gold services reject… RangeError» |
| R15 | `bff.test.ts` «answers 404 without reading results or seats» |
| R16 | `bff.test.ts` «masks failures as 500 and logs without credentials» |
| R17 | Toda la suite hermética (`pnpm test`, 139/139) y `gold_live.test.ts` (skip sin BD) |

## Desviaciones / límites conscientes

- No se ejecutó `./init.sh`, `pnpm build` ni el smoke HTTP: pertenecen a la
  puerta final T7 por indicación del `leader`.
- No se ejecutó `git` ni ninguna operación de estado.

---

# Implementación — T7 (puerta final), build, smoke HTTP y trazabilidad

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory`, HEAD `38d717a` sin cambios durante
  T7 (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, secciones
  «Estado FINAL de T3» y «Estado FINAL de T5»; SHA-256 verificados al final.
- **Alcance:** solo T7 (puerta final, build, smoke y trazabilidad). Sin cambios
  de producción, tests, specs, `package.json` ni dependencias salvo el `[x]` de
  T7 en `tasks.md`.

## Puerta local — comandos y resultados

```text
cd web && pnpm test
ℹ tests 142
ℹ suites 0
ℹ pass 142
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

```text
cd web && pnpm exec tsc --noEmit
exit 0
```

```text
cd web && pnpm build
▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Compiled successfully in 666ms
✓ Generating static pages using 7 workers (2/2) in 62ms
Route (app)
├ ƒ /
├ ○ /_not-found
├ ƒ /api/gold/elections
├ ƒ /api/gold/elections/[id]
├ ƒ /api/gold/elections/[id]/series
├ ƒ /api/gold/elections/[id]/territory
├ ƒ /api/gold/latest-election
├ ƒ /api/gold/national-results
├ ƒ /elecciones
└ ƒ /elecciones/[id]
exit 0
```

`pnpm build` termina en verde; todas las rutas son dinámicas (`ƒ`) salvo
`/_not-found`, por lo que el build no consulta PostgreSQL.

```text
./init.sh
[OK]    check 'ruff check' passed
[OK]    check 'ruff format' passed
[OK]    check 'pytest' passed
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
exit 0
```

## Smoke HTTP real

Postgres local (docker `1poller-db-1`, host `5434`) ya cargado; `DATABASE_URL`
del rol `votoscope_web` en `web/.env.local`. `GET /api/gold/elections` devuelve
las generales 2023 como `electionId: 13`. En el checkout ya había un
`next dev` vivo en `http://localhost:3000` (PID 72932); al intentar levantar uno
propio en `:3124` Next respondió `⨯ Another next dev server is already running.`
y no arrancó. El smoke se ejecutó contra el servidor existente `:3000`,
verificando que sirve el código actual (HTML con desglose territorial, BFF
territorial y los marcadores esperados más abajo). Al terminar no quedó ningún
proceso propio vivo (`lsof` sobre `:3124` sin listener).

Comandos usados: `curl -s -D <headers> -o <html> "<url>"` y comprobaciones
`grep`/Python sobre el HTML servido.

| URL | Status | Comprobación |
| --- | --- | --- |
| `/elecciones/13` | `200` | 19 enlaces distintos `?ccaa=NN` (01–19); tabla con votos (`1.596.044`), `%` (`36,41 %`) y escaños (`25 / 61`); hemiciclo nacional `350` en círculos |
| `/elecciones/13?ccaa=01` | `200` | Andalucía `61` en **círculos** (`aria-label="Hemiciclo con 61 escaños"`); sus 8 provincias en **half-donut** (`max-w-[360px]`): Almería 6, Cádiz 9, Córdoba 6, Granada 7, Huelva 5, Jaén 5, Málaga 11, Sevilla 12; breadcrumb «Todas las comunidades» |
| `/elecciones/13?ccaa=12` | `200` | Galicia `23` en **half-donut** (`<span>23</span><span>escaños</span>` + `max-w-[360px]`); sus 4 provincias en half-donut: Coruña 8, Lugo 4, Ourense 4, Pontevedra 7 |
| `/elecciones/13?ccaa=09` | `200` | Cataluña `48` en **círculos**; Barcelona `32` en **círculos**; Girona 6, Lleida 4, Tarragona 6 en **half-donut** |
| `/elecciones/13?ccaa=BAD%21` | `200` | Aviso servido: «El código de comunidad indicado en `?ccaa` no es válido.» + enlace a `/elecciones/13`; sin error, sin bloque provincial |
| `GET /api/gold/elections/13/territory?level=community` | `200` | `Cache-Control: no-store`; `{"electionId":13,"level":"community","method":"dhondt",…}` |
| `GET /api/gold/elections/13/territory?level=province&community=01` | `200` | `Cache-Control: no-store`; áreas provinciales de Andalucía (`"code":"04","name":"Almería"`) |
| `GET /api/gold/elections/13/territory?level=BAD` | `400` | `Cache-Control: no-store`; `{"error":"invalid_level"}` |
| `GET /api/gold/elections/999999/territory?level=community` | `404` | `Cache-Control: no-store`; `{"error":"election_not_found"}` |

**9/9 URLs OK** (5 páginas + 4 variantes BFF). Cómo se verificaron los modos de
gráfico en el HTML servido:

- **círculos:** `<svg role="img" aria-label="Hemiciclo con <N> escaños">` (rama
  `mode === "circles"` de `SeatHemicycle`).
- **half-donut:** contenedor `div.relative.mx-auto.max-w-[360px]` con
  `div[data-slot="chart"]`/`recharts-responsive-container` y el total en
  `<span class="text-3xl …">N</span><span>escaños</span>` (rama
  `mode === "half-donut"`).
- **vacío:** texto `Todavía no hay escaños calculados` (no aparece en las 19
  CCAA 2023).

Los totales por ámbito del HTML coinciden con el contrato: 01 → 61 (círculos) +
8 provincias < 25; 12 → 23 (half-donut) + 4 provincias; 09 → 48 y Barcelona 32
(círculos) + 3 provincias < 25.

## SHA-256 de los tests (intactos frente al contrato)

Calculados al final de T7 con `shasum -a 256` en `web/tests/`; idénticos a las
tablas «Estado FINAL de T3/T5» del contrato. El handoff no cambió (`HEAD`
`38d717a` antes y después).

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` | ✅ |
| `docs.test.ts` | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` | ✅ |
| `gold_live.test.ts` | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` | ✅ |
| `hemicycle.test.ts` | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` | ✅ |
| `territory.test.ts` | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` | ✅ |

## Trazabilidad final R1–R18 → test/smoke

| R | Test / verificación |
| --- | --- |
| R1 | `structure.test.ts` «election detail page: loads the community breakdown…»; `bff.test.ts` `level=community` 200; smoke `/elecciones/13` (19 CCAA) |
| R2 | `territory.test.ts` grouping/orden/enlaces; `structure.test.ts` tabla con `scope="col"`; `bff.test.ts` 200; smoke: 19 filas con votos/`%`/escaños y `?ccaa=` |
| R3 | `structure.test.ts` «territory-breakdown…» (estado vacío); `territory.test.ts` modo `empty` |
| R4 | `territory.test.ts` `findSelectedArea`; `bff.test.ts` `level=province&community=01`; `structure.test.ts` consulta condicionada; smoke `?ccaa=01` (8 provincias) |
| R5 | `territory.test.ts` `groupProvinceStandings`/`findSelectedArea`; `structure.test.ts` reutilización y enlace de limpieza; smoke `?ccaa=01/12/09` con provincias ordenadas |
| R6 | `bff.test.ts` `parseOptionalCommunityParam`; `structure.test.ts` aviso `?ccaa` inválido; smoke `?ccaa=BAD!` 200 + aviso |
| R7 | `structure.test.ts` aviso sin resultados; `territory.test.ts` `findSelectedArea … null` |
| R8 | `territory.test.ts` Barcelona 32/Madrid 37 → `circles`; `structure.test.ts` `SeatHemicycle`; smoke 01 (61), 09 (48 y Barcelona 32) en círculos |
| R9 | `territory.test.ts` Sevilla 12/Ceuta 1 → `half-donut`; smoke 12 (23) y 14 provincias < 25 en half-donut |
| R10 | `territory.test.ts` Melilla 0 → `empty`; `structure.test.ts` `emptyMessage`; `hemicycle.test.ts` |
| R11 | `gold_contract.test.ts` (11 claves, único `SELECT` solo `gold.*`) |
| R12 | `structure.test.ts` «lib/territory.ts and lib/dto.ts…» y «BFF boundary»; `docs.test.ts` |
| R13 | `bff.test.ts` tres caminos 200 + Route Handler; smoke BFF 200 + `no-store` |
| R14 | `bff.test.ts` validadores, filtros incoherentes y `RangeError`; smoke `level=BAD` → 400 + `no-store` |
| R15 | `bff.test.ts` 404 sin lectores; smoke `999999` → 404 + `no-store` |
| R16 | `bff.test.ts` «masks failures as 500…» |
| R17 | `pnpm test` 142/142 exit 0 (`./init.sh` verde) |
| R18 | `docs.test.ts` (3 tests) y documentos actualizados en T6 |

## Cierre

- `pnpm test`, `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh`: todos
  exit `0`.
- Tests, fixtures, contrato y specs intactos (solo `[x]` de T7 en `tasks.md`).
- Sin `git`, sin dependencias nuevas y sin procesos propios vivos.

---

# Implementación — T6 (GREEN), documentación y contrato (R18)

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory` (sin operaciones git en esta sesión).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T5 (RED)» leída completa; SHA-256 de los tests verificados
  contra las tablas «Estado FINAL de T5» y «Documentos objetivo de T6».
- **Alcance:** solo T6 (documentación R18). Sin cambios de producción, tests,
  `package.json`, requirements/design, `models.py`, migraciones ni
  `docs/db/schema.drawio`.

## RED reproducido (antes de editar los documentos)

```text
cd web && pnpm test
ℹ tests 142
ℹ pass 139
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 1
```

Los 3 fallos son los de documentación del contrato T5: `docs/db/gold.md adds
the CCAA and province breakdown rows`, `web/AGENTS.md documents the territorial
breakdown, BFF and services` y `web/README.md mentions ?ccaa and the territory
endpoint`. Los 139 tests de T1–T4 permanecen verdes.

## GREEN

```text
cd web && pnpm test
ℹ tests 142
ℹ suites 0
ℹ pass 142
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

## SHA-256 de los tests (sin cambios)

Calculados con `shasum -a 256` en `web/tests/` antes y después de implementar.
Los nueve son idénticos a las tablas «Estado FINAL de T5» del contrato; ningún
test/fixture/asset fue tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `724a7e0edc3d8355516b65d5d2bef3f070e7c78e19f7c083b96f43d77ba0d771` | ✅ |
| `docs.test.ts` | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` | ✅ |
| `gold_live.test.ts` | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` | ✅ |
| `hemicycle.test.ts` | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `a86211ffb58566daa31227a0f5f501a8c81b6691af422c3f64078f4a0f142266` | ✅ |
| `territory.test.ts` | `0efad41230515b2e7a7101be91049e7878294c30a6e82de8ded1e4ca48029d82` | ✅ |

## Documentos actualizados (SHA-256 antes → después)

| Path | SHA-256 baseline T5 | SHA-256 final T6 |
| --- | --- | --- |
| `docs/db/gold.md` | `aec66ef0a4bf6a384db56eee859cc5bda577d0a65532eee49fc057a9049932a0` | `62025e349cca7afb312f9b47be7fabc2f7325a994d80fd147953a68f6999ec94` |
| `web/AGENTS.md` | `15079308b20e65338714ddee58f856f59b3d20135fd06d156341008411e8532c` | `eb7a52c3b1843ae0e8713a01d1412bfa11176e2ea0825e40e7efd1caecc393d6` |
| `web/README.md` | `355b1250c11413b7e3729419c9bb9643c0becc21bf9fe94944f2711c20abc325` | `9a0523b4cc338cbfced5784239f411660c4a2873eb4d61f6422dd005f152d91b` |

## Ficheros tocados

| Acción | Ruta | Qué cambia |
| --- | --- | --- |
| modificar | `docs/db/gold.md` | Dos filas nuevas en `## Contrato gold ↔ front` (desglose por CCAA y provincial, con `result_by_area` + `election_seat`, `level`, `community_ine_code` y BFF `/api/gold/elections/[id]/territory`) sin borrar las 13 previas; aclaración del total por CCAA en el bullet **Escaños** de `## Semántica`. |
| modificar | `web/AGENTS.md` | Estado con feature 24; estructura de `app/`, `app/api/_lib/gold.ts` (11 constantes y 11 servicios), `params.ts` (validadores territoriales), `_lib/territory.ts`, `territory/route.ts`, `components/territory-breakdown.tsx`, `lib/dto.ts`, `lib/territory.ts` y `tests/territory.test.ts`; selección `?ccaa`. |
| modificar | `web/README.md` | Estructura (territory, dto/territory, componente) y descripción de `?ccaa=<codigo_ine>` + endpoint `/api/gold/elections/[id]/territory` en rutas/BFF. |

No se tocaron `models.py`, migraciones Alembic, `docs/db/schema.drawio`, tests,
`package.json`, dependencias, requirements/design ni `git`.

## Trazabilidad R ↔ test (slice T6)

| R | Test |
| --- | --- |
| R18 | `docs.test.ts` «docs/db/gold.md adds the CCAA and province breakdown rows»; «web/AGENTS.md documents the territorial breakdown, BFF and services»; «web/README.md mentions ?ccaa and the territory endpoint» |

## Límites conscientes

- `pnpm build`, smoke HTTP y `./init.sh` pertenecen a la puerta final T7.
- No se ejecutó `git` ni ninguna operación de estado.

---

# Implementación — T2 de la ENMIENDA (GREEN), componentes compartidos, donut y nacional

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory`, HEAD `38d717a` sin cambios durante
  todo el ciclo (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T1 de la ENMIENDA (RED)» leída completa; SHA-256 verificados
  contra la tabla «Estado FINAL de T1-enmienda».
- **Alcance:** solo T2-enmienda: `lib/dto.ts`, `lib/hemicycle.ts`,
  `lib/territory.ts`, retirada de `parseOptionalCommunityParam`, los seis
  componentes compartidos, borrado de los tres componentes sustituidos,
  `app/page.tsx` y ficha nacional. **No** se tocaron `/ccaa/[code]` ni
  `/provincia/[code]` (T4), documentación (T6) ni smoke (T7), ni tests,
  fixtures, `package.json`, dependencias, requirements/design.

## RED reproducido (antes de tocar producción)

```text
cd web && pnpm test
ℹ tests 150
ℹ pass 115
ℹ fail 35
ℹ skipped 0
exit 1
```

Los 35 fallos son `AssertionError` por módulo/función/prop/componente ausente,
exactamente el reparto del contrato: `hemicycle` 4, `territory` 7, `bff` 3,
`structure` 21.

## GREEN

```text
cd web && pnpm test
ℹ tests 150
ℹ pass 150
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

```text
cd web && pnpm exec tsc --noEmit
tests/hemicycle.test.ts(625,11): error TS7022: 'angle' implicitly has type 'any'
because it does not have a type annotation and is referenced directly or
indirectly in its own initializer.
exit 2
```

**Defecto de tipado del test (propiedad del `test-generator`, no del
implementer):** el error está en la sección T1-enmienda de
`web/tests/hemicycle.test.ts`. No depende de producción: se reproduce idéntico
contra un módulo stub con las mismas firmas (y no aparece si la llamada deja de
ser opcional o si el inicializador de `guide` no comparte el `total` del bucle).
Mínimo arreglo en el test (sin cambiar aserciones): anotar la variable, p. ej.
`const angle: number | null | undefined = computeDonutMajorityAngle?.(total);`.
Los tests no se tocaron. `pnpm test` (150/150) y `pnpm lint` están en verde, que
es la verificación literal de T2 en `tasks.md`; el `tsc` solicitado queda
pendiente de esa corrección del generator.

## SHA-256 de los tests (baseline del contrato ↔ final)

Calculados con `shasum -a 256` en `web/tests/` antes y después de implementar.
Idénticos a la tabla «Estado FINAL de T1-enmienda»; ningún test/fixture/asset
fue tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `dba67220fd69f97abadb9638a6b2dbf97620743d53bb4a9aefa1b9c3f9c9ad69` | ✅ |
| `docs.test.ts` | `08139468d3bd68925f27ba8d30bd0ae72a5452d399022738d8126ba346ddfe8a` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `83dc9b78ce520f4a462d9e510de0a0257ae0b55a04c4dde5b70e4bae3f9e1798` | ✅ |
| `gold_live.test.ts` | `fbf517f74cc5d2b96b73a7ca4d9c4c2c99935beae0d951424459b7bf0ef5cd32` | ✅ |
| `hemicycle.test.ts` | `a0bf47f1dd4de66214b25345f6204900c5db754c1737b6c68f5f110511477c5c` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `3878b3204178e5208173c3de4afdb7ccaafd1a54f22b8a7010a943678a312d93` | ✅ |
| `territory.test.ts` | `ab00c64839d0bf23be1d18a141ef35699b2c1abe4c5625d0cc9d4ef72476f9e7` | ✅ |

## Ficheros de producción tocados

| Acción | Ruta |
| --- | --- |
| modificar | `web/lib/dto.ts` (`SeatChartMode` → `"empty" \| "half-donut" \| "donut" \| "circles"`) |
| modificar | `web/lib/hemicycle.ts` (`DONUT_VIEWBOX`, `DonutMajorityGuide`, `selectTerritorySeatChartMode`, `computeDonutMajorityAngle`, `computeDonutMajorityGuide`; `selectSeatChartMode` intacto) |
| modificar | `web/lib/territory.ts` (modo `selectTerritorySeatChartMode`, `buildCommunityHref` → `/ccaa/`, `buildProvinceHref`, `formatElectionBreadcrumbLabel`, `ScopeSummaryMetric`, `buildCommunitySummaryMetrics`, `buildProvinceSummaryMetrics`) |
| modificar | `web/app/api/_lib/params.ts` (retirados `OptionalCommunityParam` y `parseOptionalCommunityParam`) |
| crear | `web/components/scope-header.tsx` |
| crear | `web/components/scope-summary-card.tsx` |
| crear | `web/components/seat-chart.tsx` (`"use client"`, `circles`/`donut`, `startAngle={90}`, `endAngle={-270}`, guía `<line>` con `computeDonutMajorityGuide`, sin `176`) |
| crear | `web/components/results-table.tsx` (tabla shadcn, `scope="col"`, escala 0–50 %, `<details>` «Otras candidaturas») |
| crear | `web/components/election-scope-view.tsx` (`lg:grid-cols-12`, 8/4, tabla a ancho completo, `{children}`) |
| crear | `web/components/territory-list.tsx` (tabla enlazada con `after:absolute after:inset-0`, `ArrowRight`, estado vacío) |
| eliminar | `web/components/seat-hemicycle.tsx`, `web/components/national-results-table.tsx`, `web/components/territory-breakdown.tsx` |
| modificar | `web/app/page.tsx` (`ResultsTable`) |
| modificar | `web/app/elecciones/[id]/page.tsx` (`ElectionScopeView` `seatChartVariant="circles"` + `TerritoryList` con `buildCommunityHref`; sin `searchParams`, `?ccaa=` ni consultas provinciales) |

No se tocaron tests, fixtures, `package.json`, dependencias, requirements ni
design.

## Trazabilidad R ↔ test (slice T2-enmienda)

| R | Test |
| --- | --- |
| R1 | `structure.test.ts` «election detail page: national scope…» y «keeps the eight national turnout metrics» |
| R2 | `territory.test.ts` «buildCommunityHref builds the independent community route»; `structure.test.ts` «election detail page…» y «territory-list…» |
| R3 | `structure.test.ts` «territory-list…» (estado vacío) |
| R5 | `territory.test.ts` (`buildProvinceHref`, `formatElectionBreadcrumbLabel`, `buildProvinceSummaryMetrics`); `structure.test.ts` «scope-header…» y «election-scope-view…» |
| R8 | `structure.test.ts` «seat-chart: circles variant…», `hemicycle.test.ts` `buildHemicycleDots`/viewBox |
| R9 | `hemicycle.test.ts` (`DONUT_VIEWBOX`, `selectTerritorySeatChartMode`, `computeDonutMajorityAngle`, `computeDonutMajorityGuide`); `territory.test.ts` modos `donut`; `structure.test.ts` «seat-chart…» |
| R10 | `territory.test.ts` modo `empty`; `structure.test.ts` `emptyMessage` |
| R11 | `gold_contract.test.ts` (11 claves, sin cambios en producción SQL) |
| R12 | `structure.test.ts` «BFF boundary…», «lib/territory.ts and lib/dto.ts…», «scope-summary-card…» |
| R13 | `bff.test.ts` tres caminos 200 con `seatChartMode` `"donut"` |
| R14 | `bff.test.ts` matriz 400/validadores y «results-table: mini bars…» |
| R15 | `bff.test.ts` «answers 404…» |
| R16 | `bff.test.ts` «masks failures as 500…» |
| R17 | Toda la suite hermética (`pnpm test`, 150/150) |
| R18 | `docs.test.ts` (se actualiza en T6) |

## Ficheros de progreso

| Acción | Ruta |
| --- | --- |
| modificar | `specs/024_web_election_territory/tasks.md` (solo `[x]` de T2) |
| modificar | `progress/current.md` (bitácora y plan del ciclo) |

## Límites conscientes

- `tsc --noEmit` falla solo por el defecto de tipado TS7022 en
  `web/tests/hemicycle.test.ts:625`; mínimo arreglo indicado arriba para el
  `test-generator`. No se editó ningún test.
- `./init.sh` en verde (`web tests` y `web lint` OK; exit 0). No se ejecutó
  `pnpm build` ni el smoke HTTP (T7), ni `git`.

---

# Implementación — T4 de la ENMIENDA (GREEN), páginas `/ccaa/[code]` y `/provincia/[code]`

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory`, HEAD `38d717a` sin cambios durante
  el ciclo (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T3 de la ENMIENDA (RED)» leída completa; SHA-256 de
  `structure.test.ts` verificado contra la tabla «Estado FINAL de T3-enmienda».
- **Alcance:** solo T4-enmienda: las dos páginas independientes de CCAA y
  provincia. No se tocaron documentación (T6/T5-enmienda), build/smoke (T7),
  tests, fixtures, `package.json` ni dependencias.

## RED reproducido (antes de tocar producción)

```text
cd web && pnpm test
ℹ tests 152
ℹ pass 149
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 1
```

Los 3 fallos coinciden exactamente con el contrato (dos páginas ausentes):
`BFF boundary…` (`falta app/elecciones/[id]/ccaa/[code]/page.tsx`),
`community page…` y `province page…`.

## GREEN

```text
cd web && pnpm test
ℹ tests 152
ℹ pass 152
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

```text
cd web && pnpm exec tsc --noEmit
exit 0
```

## SHA-256 de los tests (baseline del contrato ↔ final)

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `structure.test.ts` | `bc38fc1536cf5a9db7f819d70e9a9a154f7f54e87ca1ded841adb2388a2ffc97` | ✅ |

Intacto antes y después de implementar (mismo SHA del contrato); no se tocó
ningún test/fixture. `HEAD` `38d717a` antes y después.

## Ficheros de producción creados

| Acción | Ruta | Qué hace |
| --- | --- | --- |
| crear | `web/app/elecciones/[id]/ccaa/[code]/page.tsx` | Server Component `force-dynamic`; `await params`; `parseElectionId` + `parseCommunityIneCode` → `notFound()` antes de BD; consulta `getElectionById`, `getCommunityResults`, `getCommunitySeats`, `getProvinceResultsByCommunity`, `getProvinceSeatsByCommunity`; `notFound()` si la CCAA no tiene filas; `ElectionScopeView` (`seatChartVariant="donut"`, breadcrumbs `Elecciones → elección → CCAA`, `buildCommunitySummaryMetrics`) y `TerritoryList` «Provincias de …» con `buildProvinceHref`. |
| crear | `web/app/elecciones/[id]/provincia/[code]/page.tsx` | Server Component `force-dynamic`; `await params`; `parseElectionId` + `parseProvinceIneCode` → `notFound()` antes de BD; consulta `getElectionById`, `getProvinceResultsByCode`, `getProvinceSeatsByCode`; `notFound()` si la provincia no tiene filas; `ElectionScopeView` donut con breadcrumb completo (`buildCommunityHref`), `backHref`/`backLabel` («Volver a …») y `buildProvinceSummaryMetrics`. |

Ambas páginas importan los servicios con `import * as gold` para respetar el
orden validación-antes-de-BD que fija el test; reutilizan `ElectionScopeView`,
`ScopeHeader`, `ScopeSummaryCard`, `SeatChart`, `ResultsTable`, `TerritoryList`,
`lib/territory.ts`, `lib/format.ts` y los DTOs sin duplicar marcado. Sin
dependencias nuevas ni SQL/`pg` fuera de `app/api/`.

## Trazabilidad R ↔ test (slice T4-enmienda)

| R | Test |
| --- | --- |
| R4 | `structure.test.ts` «community page…» (consulta los cinco servicios); `territory.test.ts` `findSelectedArea` |
| R5 | `structure.test.ts` «community page…» (`buildProvinceHref`, `buildCommunitySummaryMetrics`, `TerritoryList` «Provincias de …»); `territory.test.ts` `groupProvinceStandings`/`buildCommunityHref` |
| R6 | `structure.test.ts` «province page…» (`parseProvinceIneCode`, breadcrumb con `buildCommunityHref`, `backHref`/`backLabel` «Volver a»); `territory.test.ts` `buildProvinceSummaryMetrics` |
| R7 | `structure.test.ts` las dos páginas (primer `notFound()` antes de `getElectionById`, último tras los resultados); `territory.test.ts` `findSelectedArea` `null` |
| R9 | `structure.test.ts` ambas páginas con `seatChartVariant="donut"`; `hemicycle.test.ts` geometría donut; `territory.test.ts` modos `donut` |
| R10 | `territory.test.ts` modo `empty` en áreas sin escaños; `structure.test.ts` `emptyMessage` |
| R12 | `structure.test.ts` «BFF boundary…» incluye las dos páginas nuevas (sin SQL/`pg`/`NEXT_PUBLIC_DATABASE_URL`/`"use server"`) |
| R17 | Suite hermética completa (`pnpm test`, 152/152) |

## Ficheros de progreso

| Acción | Ruta |
| --- | --- |
| modificar | `specs/024_web_election_territory/tasks.md` (solo `[x]` de T4) |
| modificar | `progress/current.md` (plan y bitácora del ciclo) |

## Límites conscientes

- `pnpm build`, smoke HTTP y `./init.sh` pertenecen a la puerta final T7 por
  indicación del `leader`.
- No se ejecutó `git` ni ninguna operación de estado.



---

# Implementación — T6 (GREEN), métricas compartidas de turnout y donut limpio

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory`, HEAD `38d717a` antes y después del
  ciclo (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección «Test
  contract — T5 de la ENMIENDA (métricas), RED, 2026-12-04» leída completa.
- **Alcance:** solo T6 (implementación): `AreaTurnout`, las 2 consultas/servicios
  de turnout, `buildTurnoutSummaryMetrics`, retirada de los helpers huérfanos del
  donut, limpieza de `SeatChart` `variant="donut"` y las tres páginas. **No** se
  tocó documentación (T8), build/smoke (T9), tests, `package.json`,
  requirements/design ni `git`.

## RED reproducido (antes de tocar producción)

```text
cd web && pnpm test
ℹ tests 155
ℹ pass 138
ℹ fail 17
ℹ skipped 0
ℹ todo 0
exit 1
```

14 fallos son de este ciclo (gold_contract 3, territory 3, bff 1, structure 5,
gold_live 1) y 3 son el RED preexistente de `docs.test.ts` (T8). Todos son
`AssertionError` por función/módulo/comportamiento ausente.

## GREEN

```text
cd web && pnpm test
ℹ tests 155
ℹ pass 152
ℹ fail 3
ℹ skipped 0
ℹ todo 0
exit 1
```

Los 3 fallos restantes son exactamente los tests de documentación de T8
(`docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`); los 152 restantes verdes
incluyen los 14 tests de este ciclo.

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0

cd web && pnpm exec tsc --noEmit
exit 0
```

## SHA-256 de los tests (idénticos al contrato)

Calculados con `shasum -a 256` antes y después de implementar; coinciden con la
tabla «Estado FINAL de T5-métricas». Ningún test/fixture/contrato fue tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` | ✅ |
| `docs.test.ts` | `6c3b91695f4ed9369f3c0000fee65109608c20c26cb37afb77864b3e47d50a5d` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` | ✅ |
| `gold_live.test.ts` | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` | ✅ |
| `hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` | ✅ |
| `territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | ✅ |

## Ficheros de producción tocados

| Acción | Ruta | Qué cambia |
| --- | --- | --- |
| modificar | `web/lib/dto.ts` | `AreaTurnout` (`census`, `nullVotes`, `blankVotes`, `candidatureVotes`, `validVotes`, `voters`, `turnoutPct`). |
| modificar | `web/app/api/_lib/gold.ts` | `SQL_COMMUNITY_TURNOUT`, `SQL_PROVINCE_TURNOUT` en `GOLD_SQL` (13 entradas), `mapTurnoutRow`, `getCommunityTurnout`/`getProvinceTurnout` con `RangeError` defensivo antes de `queryRows()` y `null` sin filas. |
| modificar | `web/lib/territory.ts` | Retirados `buildCommunitySummaryMetrics`/`buildProvinceSummaryMetrics` (y sus helpers privados); añadido `buildTurnoutSummaryMetrics` (8 métricas, `computeTurnoutBreakdown`, `"—"` con `null`). |
| modificar | `web/lib/hemicycle.ts` | Retirados `DONUT_VIEWBOX`, `DonutMajorityGuide`, `computeDonutMajorityAngle` y `computeDonutMajorityGuide`; conservados `selectTerritorySeatChartMode`, `computeMajorityThreshold`, `computeMajorityGuide` y `computeTurnoutBreakdown`. |
| modificar | `web/components/seat-chart.tsx` | `variant="donut"` resuelve el modo con `selectTerritorySeatChartMode(layout.totalSeats)` y elimina el overlay `<svg>`/`<line>`/etiqueta radial; conserva aros 360°, contador, leyenda y badge «Mayoría absoluta». La rama `circles` queda intacta. |
| modificar | `web/app/elecciones/[id]/page.tsx` | `summaryMetrics = buildTurnoutSummaryMetrics(election)`; fuera el array inline y `computeTurnoutBreakdown`. |
| modificar | `web/app/elecciones/[id]/ccaa/[code]/page.tsx` | `getCommunityTurnout` en el `Promise.all`, `buildTurnoutSummaryMetrics(communityTurnout)` y badge `Participación` con fallback `"—"`. |
| modificar | `web/app/elecciones/[id]/provincia/[code]/page.tsx` | `getProvinceTurnout` en el `Promise.all`, `buildTurnoutSummaryMetrics(provinceTurnout)` y badge `Participación` con fallback `"—"`. |

Sin dependencias nuevas, sin SQL/`pg` fuera de `app/api/`.

## Trazabilidad R ↔ test (slice T6)

| R | Test |
| --- | --- |
| R4 | `bff.test.ts` «turnout gold services reject invalid INE codes with RangeError»; `gold_contract.test.ts` «community turnout query aggregates station_turnout by community»; `structure.test.ts` «community page…» (`getCommunityTurnout`) |
| R5 | `territory.test.ts` «buildTurnoutSummaryMetrics formats the eight shared metrics in es-ES»; `structure.test.ts` «community page…» |
| R6 | `bff.test.ts` «turnout gold services…» (`getProvinceTurnout`); `gold_contract.test.ts` «province turnout query…»; `territory.test.ts` «…null turnout percentage»; `structure.test.ts` «province page…» |
| R7 | `structure.test.ts` «community page…» / «province page…» (validación y `notFound()` intactos); `bff.test.ts` matriz 400 |
| R8 | `structure.test.ts` «seat-chart: circles keeps the majority guide…» (rama `circles` con su `<line>`/`majorityGuide`) |
| R9 | `structure.test.ts` «seat-chart: circles keeps the majority guide and the donut stays clean» y «lib/hemicycle.ts drops the orphan donut guide helpers» |
| R10 | `territory.test.ts` «buildTurnoutSummaryMetrics keeps the eight labels with em dashes when empty»; `structure.test.ts` «seat-chart…» (estado `empty`) y modo `empty` en `territory.test.ts` |
| R11 | `gold_contract.test.ts` «every GOLD_SQL entry…» (13 claves) + las 2 consultas de turnout |
| R12 | `structure.test.ts` «BFF boundary…» y «lib/territory.ts and lib/dto.ts…» (sin SQL/`pg`/URL/`use server`) |
| R17 | Suite hermética completa (152/155; los 3 rojos son T8) y `gold_live.test.ts` «live: community and province turnout are finite and coherent» |

## Ficheros de progreso

| Acción | Ruta |
| --- | --- |
| modificar | `specs/024_web_election_territory/tasks.md` (solo `[x]` de T6) |
| modificar | `progress/current.md` (bitácora del ciclo) |

## Límites conscientes

- Quedan 3 tests rojos, todos de documentación (T8): no se tocaron `docs/` ni
  `web/AGENTS.md`/`web/README.md` por indicación del `leader`.
- `pnpm build`, smoke HTTP y `./init.sh` pertenecen a T9.
- No se ejecutó `git` ni ninguna operación de estado.

---

# Implementación — T8 de la ENMIENDA (GREEN), documentación y contrato (R18)

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory`, HEAD `38d717a` sin cambios durante el
  ciclo (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T7 de la ENMIENDA (RED)» leída completa; SHA-256 de
  `docs.test.ts` y de los tres documentos verificados contra las tablas
  «Estado FINAL de T7» y «Documentos objetivo de T8».
- **Alcance:** solo T8 (documentación R18). Sin cambios de producción, tests,
  `package.json`, requirements/design, `models.py`, migraciones Alembic ni
  `docs/db/schema.drawio`.

## RED reproducido (antes de editar los documentos)

```text
cd web && pnpm test
ℹ tests 155
ℹ pass 152
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 1
```

Los 3 fallos son `AssertionError` de documentación (diseño antiguo con `?ccaa`):
`docs/db/gold.md maps the CCAA and province routes without ?ccaa`,
`web/AGENTS.md documents the territory pages, shared components and BFF` y
`web/README.md lists the territory routes and endpoint without ?ccaa`. Los 152
tests de T1–T6-enmienda siguen verdes.

## GREEN

```text
cd web && pnpm test
ℹ tests 155
ℹ pass 155
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

## SHA-256 de los tests (intactos frente al contrato)

Calculados con `shasum -a 256` en `web/tests/` antes y después de implementar;
coinciden con la tabla «Estado FINAL de T7». Ningún test/fixture/contrato fue
tocado.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` | ✅ |
| `docs.test.ts` | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` | ✅ |
| `gold_live.test.ts` | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` | ✅ |
| `hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` | ✅ |
| `territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | ✅ |

`docs.test.ts` conserva exactamente el SHA de la tabla final
(`37298dc0…`, 11543 bytes).

## Documentos actualizados (SHA-256 antes → después)

| Path | SHA-256 baseline T8 | SHA-256 final T8 | Bytes finales |
| --- | --- | --- | --- |
| `docs/db/gold.md` | `62025e349cca7afb312f9b47be7fabc2f7325a994d80fd147953a68f6999ec94` | `e5520ffc7f8fb84a746b8aa97959653e9f77792447f29151747d91e4d1b7a836` | 11601 |
| `web/AGENTS.md` | `eb7a52c3b1843ae0e8713a01d1412bfa11176e2ea0825e40e7efd1caecc393d6` | `7fca5f4186c894d0d70f2d146e01e8529047372c921fdd3e54d173138def04fa` | 10906 |
| `web/README.md` | `9a0523b4cc338cbfced5784239f411660c4a2873eb4d61f6422dd005f152d91b` | `68af4795794acb06e65dbd2688a0affba6771ce29e6b83d67ff71e76557b02c6` | 4676 |

## Ficheros tocados

| Acción | Ruta | Qué cambia |
| --- | --- | --- |
| modificar | `docs/db/gold.md` | `## Contrato gold ↔ front`: fila de desglose por CCAA (`/elecciones/[id]` + `/elecciones/[id]/ccaa/[code]`, `level = 'community'`, escaños agregados vía `result_by_area` y resumen desde `station_turnout`) y fila provincial (`/elecciones/[id]/ccaa/[code]` + `/elecciones/[id]/provincia/[code]`, `level = 'province'`, `province_ine_code`, `station_turnout`); conservadas las 13 filas previas y retirado `?ccaa`. `## Semántica`: aclaración de que el turnout de CCAA/provincia se agrega desde `gold.station_turnout`. |
| modificar | `web/AGENTS.md` | Estado, estructura de `app/` (tres fichas), `app/api/_lib/gold.ts` (13 SQL y servicios incluidos `getCommunityTurnout`/`getProvinceTurnout`), `params.ts`, `_lib/territory.ts`, los 6 componentes compartidos, `lib/dto.ts`, `lib/territory.ts` (`buildTurnoutSummaryMetrics` con las 8 métricas) y `tests/territory.test.ts`; breadcrumbs y donut completo `360°` sin línea divisoria; sin `?ccaa` ni componentes/helpers retirados. |
| modificar | `web/README.md` | Estructura (tres páginas, componentes compartidos, `territory.ts`), rutas territoriales independientes, endpoint `/api/gold/elections/[id]/territory` y turnout territorial desde `gold.station_turnout`; sin `?ccaa` ni componentes retirados. |

No se tocaron tests, `progress/tests_web_election_territory.md`, `package.json`,
dependencias, requirements/design, producción, `models.py`, migraciones Alembic,
`docs/db/schema.drawio` ni `git`.

## Trazabilidad R ↔ test (slice T8)

| R | Test |
| --- | --- |
| R18 | `docs.test.ts` «docs/db/gold.md maps the CCAA and province routes without ?ccaa»; «web/AGENTS.md documents the territory pages, shared components and BFF»; «web/README.md lists the territory routes and endpoint without ?ccaa» |

## Límites conscientes

- `pnpm build`, smoke HTTP y `./init.sh` pertenecen a la puerta final T9.
- No se ejecutó `git` ni ninguna operación de estado.

---

# Implementación — T9 (puerta final), build, smoke HTTP y trazabilidad

- **Feature:** `id 24` `web_election_territory`, estado `in_progress`.
- **Rama:** `feature/web-election-territory` (`.git/HEAD` →
  `refs/heads/feature/web-election-territory`), HEAD `38d717a` sin cambios
  durante el ciclo (sin operaciones `git`).
- **Contrato de test:** `progress/tests_web_election_territory.md`, sección
  «Test contract — T7 de la ENMIENDA (RED)» leída completa; SHA-256 verificados
  contra la tabla «Estado FINAL de T7».
- **Alcance:** solo T9 (puerta final, build, smoke HTTP y trazabilidad). Sin
  cambios de producción, tests, `package.json`, dependencias ni specs salvo el
  `[x]` de T9 en `tasks.md`.

## Puerta local — comandos y resultados

```text
$ cd web && pnpm test
ℹ tests 155
ℹ suites 0
ℹ pass 155
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
exit 0
```

```text
$ cd web && pnpm lint
> web@0.1.0 lint /Users/javier/Developer/1poller/web
> eslint
exit 0
```

```text
$ cd web && pnpm exec tsc --noEmit
(no output)
exit 0
```

```text
$ cd web && pnpm build
▲ Next.js 16.5.0 (Turbopack)
- Environments: .env.local
✓ Compiled successfully in 1098ms
  Running TypeScript ...
  Finished TypeScript in 1434ms ...
✓ Generating static pages using 7 workers (2/2) in 69ms
Route (app)
┌ ƒ /
├ ○ /_not-found
├ ƒ /api/gold/elections
├ ƒ /api/gold/elections/[id]
├ ƒ /api/gold/elections/[id]/series
├ ƒ /api/gold/elections/[id]/territory
├ ƒ /api/gold/latest-election
├ ƒ /api/gold/national-results
├ ƒ /elecciones
├ ƒ /elecciones/[id]
├ ƒ /elecciones/[id]/ccaa/[code]
└ ƒ /elecciones/[id]/provincia/[code]
exit 0
```

`pnpm build` termina en verde; las tres fichas y el BFF son dinámicos (`ƒ`), por
lo que el build no consulta PostgreSQL.

## Smoke HTTP real

Postgres local (docker `1poller-db-1`, host `5434`) ya cargado; `DATABASE_URL`
del rol `votoscope_web` en `web/.env.local`. `GET /api/gold/elections` devuelve
las generales 2023 como `electionId: 13`.

Al intentar levantar un `pnpm dev --port 3210` propio, Next respondió
`⨯ Another next dev server is already running.` (PID 72932 en `:3000`, mismo
`web/`) y el proceso de 3210 terminó sin dejar listener (`lsof -iTCP:3210` sin
resultado). El smoke se ejecutó contra ese servidor `:3000` del checkout (hot
reload, sirve el código actual); no quedó ningún proceso propio vivo.

Comandos: `curl -s -D <headers> -o <html> "<url>"` y comprobaciones
`grep`/Python sobre el HTML/JSON servido.

### Páginas

| URL | Status | Comprobación |
| --- | --- | --- |
| `/elecciones/13` | `200` | 19 enlaces distintos `/elecciones/13/ccaa/01`..`19`; `Hemiciclo con 350 escaños` (variante `circles`); las 8 métricas (`Censo`, `Votantes`, `Participación`, `Abstención`, `Votos válidos`, `Votos a candidaturas`, `Votos en blanco`, `Votos nulos`); **sin ficha incrustada**: 0 enlaces `/elecciones/13/provincia/` y sin texto `Provincias de` |
| `/elecciones/13/ccaa/07` | `200` | breadcrumb con `href="/elecciones"` + `href="/elecciones/13"` + `Castilla y León`; donut `31` escaños y badge `Mayoría absoluta: 16`; las 8 métricas; `Provincias de Castilla y León` con 9 enlaces `/elecciones/13/provincia/05,09,24,34,37,40,42,47,49` |
| `/elecciones/13/provincia/47` | `200` | breadcrumb con enlace real a `/elecciones/13/ccaa/07`; enlace «Volver a Castilla y León»; donut `5` escaños + badge `3`; las 8 métricas |
| `/elecciones/13/provincia/05` | `200` | Ávila: breadcrumb con enlace a `/elecciones/13/ccaa/07`; «Volver a Castilla y León»; donut `3` escaños + badge `2`; las 8 métricas |

### 404 (layout común, sin 500 ni stack)

| URL | Status | Comprobación |
| --- | --- | --- |
| `/elecciones/13/ccaa/99` | `404` | `Error 404`, `<h1>Página no encontrada</h1>`, layout común |
| `/elecciones/13/ccaa/00` | `404` | ídem |
| `/elecciones/13/ccaa/abc` | `404` | ídem |
| `/elecciones/13/provincia/53` | `404` | ídem |
| `/elecciones/13/provincia/abc` | `404` | ídem |
| `/elecciones/999999/ccaa/01` | `404` | ídem |
| `/elecciones/999999999/ccaa/07` | `404` | ídem |

Los HTML de 404 renderizan `web/app/not-found.tsx`; no hay
`Application error`/`Internal Server Error`/`500` (los marcadores
`__next_error__`/`digest` son del payload RSC de `notFound()`, no un stack).

### BFF `GET /api/gold/elections/<id>/territory`

| Petición | Status | Comprobación |
| --- | --- | --- |
| `?level=community` | `200` | `cache-control: no-store`; `electionId:13 level:"community"`; 19 áreas con `seatChartMode:"donut"` (`01` → 61 escaños / umbral 31, `02` → 13/7, …) |
| `?level=province&community=07` | `200` | `no-store`; `level:"province"`, `communityIneCode:"07"`; primera área `05` Ávila 3 escaños / umbral 2 / `donut` |
| `?level=BAD` | `400` | `no-store`; `{"error":"invalid_level"}` |
| `/elections/999999/territory?level=community` | `404` | `no-store`; `{"error":"election_not_found"}` |

Cabeceras literales (comunidad):

```text
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/json
```

### Donut limpio (sin línea de mayoría) en el HTML servido

- En `/elecciones/13/ccaa/07` y `/elecciones/13/provincia/05`: `0` elementos
  `<line>`, sin `viewBox="0 0 200 200"` (el overlay retirado) y sin
  `Mayoría`/`<line>` en el contenedor `data-slot="chart"`.
- El umbral solo aparece en el badge de cabecera: el texto
  `Mayoría absoluta: 16` (o `2`) queda dentro de `data-slot="card-header"`
  (índice anterior al `data-slot="chart"`), fuera del gráfico.
- Control diferencial en la ficha nacional: `/elecciones/13` contiene
  exactamente `1` elemento `<line>` (la guía `computeMajorityGuide` de la
  variante `circles`).
- Complementado por el test hermético `seat-chart: circles keeps the majority
  guide and the donut stays clean` (una única `<line>` en la rama `circles`,
  ausencia de overlay y de los helpers retirados en `donut`).

### Resumen del smoke

**15/15 URLs OK** (4 páginas `200`, 7 rutas `404` y 4 variantes BFF
`200/200/400/404`), con las 8 métricas y el donut/badge verificados en CCAA y
provincia.

## `./init.sh`

```text
$ ./init.sh
[OK]    check 'ruff check' passed
[OK]    check 'ruff format' passed
[OK]    check 'pytest' passed
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
exit 0
```

## SHA-256 de los tests (intactos frente al contrato)

Calculados al final de T9 con `shasum -a 256` en `web/tests/`; idénticos a la
tabla «Estado FINAL de T7» del contrato. El handoff no cambió durante el ciclo.

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `bff.test.ts` | `655ded3fe346aa511357db95887cb2f91b2c1cc8107a2e2fb943d4271e4ce3a3` | ✅ |
| `docs.test.ts` | `37298dc0c5f12368e2f92b11d2b84f29f74ae4b331e3280dc8542e22f21913aa` | ✅ |
| `format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `gold_contract.test.ts` | `9e11ad1c07bfda9279cf3e5315510b21dd82191d0e9b99ef9a899480ef4be6d2` | ✅ |
| `gold_live.test.ts` | `74b6fd5b39d17715f49877eacf052cfc5353e3df74b284e0365c242492af9ca2` | ✅ |
| `hemicycle.test.ts` | `2fd4bed05adcaee66da4d791ac74a22542981959f9e6242b724da7a71dbe2f9b` | ✅ |
| `logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |
| `structure.test.ts` | `a3a6784555c9f07df41dfc2ff40754a35883c45db06fcd2e26429e97f1f4c3cc` | ✅ |
| `territory.test.ts` | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` | ✅ |

## Trazabilidad final R1–R18 → test/smoke

| R | Test / verificación |
| --- | --- |
| R1 | `structure.test.ts` «election detail page: national scope with the linked CCAA list only»; `bff.test.ts` `level=community` 200; smoke `/elecciones/13` (350 círculos + 19 CCAA) |
| R2 | `territory.test.ts` grouping/orden/`buildCommunityHref`; `structure.test.ts` «territory-list…»; smoke: 19 filas enlazadas con votos/`%`/escaños y sin `/provincia/` |
| R3 | `structure.test.ts` «territory-list…» (estado vacío); `territory.test.ts` modo `empty` |
| R4 | `structure.test.ts` «community page…» (`getCommunityTurnout`); `bff.test.ts` «turnout gold services…»; `gold_contract.test.ts` «community turnout query…»; smoke `/ccaa/07` 200 |
| R5 | `territory.test.ts` `groupProvinceStandings`/`buildProvinceHref`/`buildTurnoutSummaryMetrics`; `structure.test.ts` «community page…» y «election-scope-view…»; smoke `/ccaa/07`: breadcrumb, donut 31, 8 métricas, 9 provincias |
| R6 | `territory.test.ts` `formatElectionBreadcrumbLabel`/`buildTurnoutSummaryMetrics`; `structure.test.ts` «province page…»; `bff.test.ts` `getProvinceTurnout`; smoke `/provincia/47` y `/05`: breadcrumb + «Volver a Castilla y León» + donut + 8 métricas |
| R7 | `structure.test.ts` «community page…»/«province page…» (primer `notFound()` antes de BD); smoke 7 rutas `404` con `not-found` común |
| R8 | `structure.test.ts` «seat-chart: circles keeps the majority guide and the donut stays clean»; `hemicycle.test.ts` hemiciclo; smoke `/elecciones/13` 350 círculos con 1 `<line>` |
| R9 | `hemicycle.test.ts` `selectTerritorySeatChartMode`; `territory.test.ts` modo `donut`; `structure.test.ts` donut limpio; smoke CCAA/provincia `0` `<line>`, badge presente |
| R10 | `territory.test.ts` modo `empty`; `structure.test.ts` `emptyMessage`; `hemicycle.test.ts` |
| R11 | `gold_contract.test.ts` «every GOLD_SQL entry…» (13 claves) + las 2 consultas de turnout; `gold_live.test.ts` turnout live |
| R12 | `structure.test.ts` «BFF boundary…» y «lib/territory.ts and lib/dto.ts…»; `docs.test.ts` |
| R13 | `bff.test.ts` tres caminos 200 con `seatChartMode: "donut"` + Route Handler; smoke BFF 200 + `no-store` |
| R14 | `bff.test.ts` parsers, filtros incoherentes y `RangeError`; smoke `level=BAD` → 400 + `no-store` |
| R15 | `bff.test.ts` «answers 404…»; smoke `999999` → 404 + `no-store` |
| R16 | `bff.test.ts` «masks failures as 500…» (500 + `no-store` sin credenciales) |
| R17 | `pnpm test` 155/155 exit 0 y `./init.sh` exit 0; smoke HTTP de las 3 rutas |
| R18 | `docs.test.ts` (3 tests) y documentos actualizados en T8 |

## Cierre

- `pnpm test` 155/155, `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh`:
  todos exit `0`.
- Smoke HTTP 15/15 (páginas 200, 404s y BFF) contra Postgres local.
- Tests/fixtures/contrato intactos (SHA-256 = contrato T7); solo `[x]` de T9 en
  `tasks.md`.
- Sin `git`, sin dependencias nuevas y sin procesos propios vivos.
