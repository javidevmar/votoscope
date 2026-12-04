# Tasks — `web_election_territory`

> Enmienda 2026-12-04 (1): páginas independientes (`/elecciones/[id]/ccaa/[code]`
> y `/elecciones/[id]/provincia/[code]`), componentes compartidos de la ficha y
> donut completo con guía de mayoría en CCAA y provincia (T1–T4 ya cerrados).
>
> Enmienda 2026-12-04 (2): (a) la tarjeta resumen de CCAA y provincia muestra
> las mismas 8 métricas de participación y votos que la ficha nacional
> agregadas desde `gold.station_turnout` mediante el helper compartido
> `buildTurnoutSummaryMetrics`; y (b) el donut de CCAA y provincia (`SeatChart`
> `variant="donut"`) elimina la línea divisoria radial de mayoría y su etiqueta
> (conservando el badge «Mayoría absoluta: N» y la guía en el hemiciclo
> nacional) y retira los helpers huérfanos `DONUT_VIEWBOX`/`computeDonutMajority*`
> (ciclo T5/T6; documentación en T7/T8 y puerta final en T9).

Checklist de la feature `id 24` de [`feature_list.json`](../../feature_list.json)
(epic `web-sections`). Cada slice vertical sigue el ciclo estricto
`test-generator` RED (tests + `specs/024_web_election_territory/tests.md` +
contrato persistente `progress/tests_web_election_territory.md`) → `leader`
(handoff completo sin resumir) → `implementer` mínimo a GREEN. El `implementer`
nunca crea, edita ni borra tests ni el contrato de handoff; `leader` marca las
tareas RED del `test-generator` desde la evidencia del handoff y el
`implementer` marca solo sus tareas de implementación GREEN.

- [x] T1 — **Walking skeleton de la enmienda: componentes compartidos, donut
      completo con guía de mayoría y nacional solo con listado de CCAA (RED)**:
      `test-generator` actualiza la suite hermética sobre la base existente:
      (a) `web/tests/hemicycle.test.ts` añade cobertura de
      `DONUT_VIEWBOX`, `selectTerritorySeatChartMode` (`0` → `"empty"`,
      `1`/`12`/`31`/`37`/`61` → `"donut"`), `computeDonutMajorityAngle` y
      `computeDonutMajorityGuide` (los helpers de línea divisoria del donut se
      retiran en T5/T6 por la enmienda 2);
      (b) `web/tests/territory.test.ts` actualiza `groupCommunityStandings` y
      `groupProvinceStandings` (`seatChartMode: "donut"` / `"empty"`),
      `buildCommunityHref`, `buildProvinceHref` y `formatElectionBreadcrumbLabel`;
      (c) `web/tests/bff.test.ts` actualiza `seatChartMode` (`"donut"`/`"empty"`)
      en `handleGetElectionTerritory`, retira `parseOptionalCommunityParam` y
      conserva `200`/`400`/`404`/`500` + `no-store` y los 6 Route Handlers;
      (d) `web/tests/structure.test.ts` verifica los componentes compartidos
      (`scope-header`, `scope-summary-card`, `seat-chart`, `results-table`,
      `election-scope-view`, `territory-list`), portada con `ResultsTable`,
      ficha nacional solo con listado de CCAA enlazado y frontera BFF limpia.
      Actualiza `tests.md` y `progress/tests_web_election_territory.md`.
      Verificación: `cd web && pnpm test` falla en RED. Covers: R1, R2, R3, R8,
      R9, R10, R11, R12, R13, R14, R15, R16, R17.

- [x] T2 — **Walking skeleton de la enmienda: componentes compartidos, donut
      completo con guía de mayoría y nacional solo con listado de CCAA
      (GREEN)**: tras el handoff completo de `leader`, `implementer` reproduce
      RED e implementa el mínimo a GREEN (`SeatChartMode` `"donut"`, helpers
      donut en `lib/hemicycle.ts`, adaptación de `lib/territory.ts`, retirada de
      `parseOptionalCommunityParam`, los seis componentes compartidos, retirada
      de `seat-hemicycle`/`national-results-table`/`territory-breakdown`,
      portada y ficha nacional).
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R1, R2,
      R3, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17.

- [x] T3 — **Páginas independientes `/elecciones/[id]/ccaa/[code]` y
      `/elecciones/[id]/provincia/[code]` con breadcrumbs y 404 (RED)**:
      `test-generator` amplía `web/tests/structure.test.ts` verificando ambas
      páginas como Server Components `force-dynamic`, `await params`, validación
      de `id` y código INE + `notFound()` antes de BD, `ElectionScopeView` con
      `seatChartVariant="donut"`, breadcrumbs enlazados, `TerritoryList`
      «Provincias de …», enlace de vuelta a la CCAA y frontera BFF limpia.
      Actualiza `tests.md` y `progress/tests_web_election_territory.md`.
      Verificación: `cd web && pnpm test` falla en RED. Covers: R4, R5, R6, R7,
      R9, R10, R12, R17.

- [x] T4 — **Páginas independientes `/elecciones/[id]/ccaa/[code]` y
      `/elecciones/[id]/provincia/[code]` con breadcrumbs y 404 (GREEN)**: tras
      el handoff completo de `leader`, `implementer` reproduce RED y crea
      `web/app/elecciones/[id]/ccaa/[code]/page.tsx` y
      `web/app/elecciones/[id]/provincia/[code]/page.tsx`.
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R4, R5,
      R6, R7, R9, R10, R12, R17.

- [x] T5 — **Resumen de 8 métricas compartidas desde `gold.station_turnout` y
      donut limpio sin línea divisoria de mayoría (RED)**: `test-generator`
      amplía y actualiza la suite para la segunda enmienda:
      (a) `web/tests/gold_contract.test.ts` actualiza `GOLD_SQL` a 13 claves
      añadiendo `community_turnout` (`SQL_COMMUNITY_TURNOUT`) y
      `province_turnout` (`SQL_PROVINCE_TURNOUT`), verificando en ambas un
      único `SELECT` de solo lectura sobre `gold.station_turnout` con
      `SUM(census)`, `SUM(null_votes)`, `SUM(blank_votes)`,
      `SUM(candidature_votes)`, `SUM(valid_votes)`, `SUM(voters)`,
      `ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2)`, filtro por
      `election_id = $1` + `community_ine_code = $2` / `province_ine_code = $2`
      y `GROUP BY`;
      (b) `web/tests/territory.test.ts` añade cobertura hermética de
      `buildTurnoutSummaryMetrics` (las 8 métricas exactas `Censo`, `Votantes`,
      `Participación`, `Abstención`, `Votos válidos`, `Votos a candidaturas`,
      `Votos en blanco` y `Votos nulos` en `es-ES`, caso `turnoutPct === null`
      y caso vacío `null` → las 8 etiquetas con `"—"` sin inventar ceros ni
      `"0 electores"`) y retira los tests de las funciones sustituidas
      `buildCommunitySummaryMetrics` y `buildProvinceSummaryMetrics`;
      (c) `web/tests/hemicycle.test.ts` retira los tests de los helpers
      huérfanos eliminados (`DONUT_VIEWBOX`, `computeDonutMajorityAngle`,
      `computeDonutMajorityGuide`), conservando `selectTerritorySeatChartMode`,
      `computeMajorityThreshold` y `computeMajorityGuide` del hemiciclo
      nacional;
      (d) `web/tests/bff.test.ts` verifica la validación defensiva con
      `RangeError` antes de consultar BD en `getCommunityTurnout` (rechaza
      `"00"`, `"20"`, `"abc"`) y `getProvinceTurnout` (rechaza `"00"`, `"53"`,
      `"abc"`);
      (e) `web/tests/structure.test.ts` verifica que las tres páginas
      (`app/elecciones/[id]/page.tsx`, `app/elecciones/[id]/ccaa/[code]/page.tsx`
      y `app/elecciones/[id]/provincia/[code]/page.tsx`) reutilizan
      `buildTurnoutSummaryMetrics` (sin duplicar el array de 8 métricas ni
      usar `buildCommunitySummaryMetrics`/`buildProvinceSummaryMetrics`), que
      la página de CCAA llama a `getCommunityTurnout` y muestra el badge de
      participación, que la de provincia llama a `getProvinceTurnout` y muestra
      el badge de participación, que `components/seat-chart.tsx` no renderiza
      `<line>` ni `computeDonutMajorityGuide` en la rama `variant="donut"`
      (manteniendo el badge «Mayoría absoluta», `startAngle={90}`,
      `endAngle={-270}`, `selectTerritorySeatChartMode` para `0` → `"empty"` y
      conservando la guía `<line>`/`computeMajorityGuide` únicamente en la rama
      `circles`), que `lib/hemicycle.ts` no exporta `computeDonutMajorityGuide`/
      `computeDonutMajorityAngle`/`DONUT_VIEWBOX`, y que la frontera BFF sigue
      limpia;
      (f) `web/tests/gold_live.test.ts` añade comprobación live (con `t.skip`
      sin BD) de `getCommunityTurnout` y `getProvinceTurnout` devolviendo
      contadores finitos coherentes (`census > 0`, `voters <= census`,
      `turnoutPct` en `0..100`) para una elección al Congreso y `null` para
      una elección inexistente.
      Actualiza `specs/024_web_election_territory/tests.md` y
      `progress/tests_web_election_territory.md`, ejecuta RED y entrega a
      `leader`.
      Verificación: `cd web && pnpm test` falla en RED por las consultas de
      turnout, el helper compartido y la limpieza del donut pendientes.
      Covers: R4, R5, R6, R7, R8, R9, R10, R11, R12, R17.

- [x] T6 — **Resumen de 8 métricas compartidas desde `gold.station_turnout` y
      donut limpio sin línea divisoria de mayoría (GREEN)**: tras el handoff
      completo de `leader`, `implementer` reproduce RED e implementa el mínimo
      a GREEN: añade `AreaTurnout` en `web/lib/dto.ts`, `SQL_COMMUNITY_TURNOUT`,
      `SQL_PROVINCE_TURNOUT` (en `GOLD_SQL`), `mapTurnoutRow`,
      `getCommunityTurnout` y `getProvinceTurnout` en
      `web/app/api/_lib/gold.ts`, sustituye `buildCommunitySummaryMetrics` y
      `buildProvinceSummaryMetrics` por `buildTurnoutSummaryMetrics` en
      `web/lib/territory.ts`, retira `DONUT_VIEWBOX`/`DonutMajorityGuide`/
      `computeDonutMajorityAngle`/`computeDonutMajorityGuide` de
      `web/lib/hemicycle.ts`, retira la línea divisoria y su `<svg>` overlay de
      la rama `variant="donut"` en `web/components/seat-chart.tsx` (usando
      `selectTerritorySeatChartMode` para respetar el estado vacío con `0`
      escaños y conservando el badge «Mayoría absoluta» y la guía nacional), y
      actualiza `web/app/elecciones/[id]/page.tsx`,
      `web/app/elecciones/[id]/ccaa/[code]/page.tsx` y
      `web/app/elecciones/[id]/provincia/[code]/page.tsx` para usar
      `buildTurnoutSummaryMetrics` y cargar el turnout territorial en paralelo
      (incluyendo el badge `Participación` en cabecera con fallback `"—"`).
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R4, R5,
      R6, R7, R8, R9, R10, R11, R12, R17.

- [x] T7 — **Documentación y contrato `docs/db/gold.md` para las nuevas rutas,
      componentes y turnout territorial (RED)**: `test-generator` actualiza
      `web/tests/docs.test.ts` comprobando:
      (a) `docs/db/gold.md` documenta en `## Contrato gold ↔ front` las rutas
      `/elecciones/[id]`, `/elecciones/[id]/ccaa/[code]` y
      `/elecciones/[id]/provincia/[code]` con `result_by_area`,
      `election_seat` y `station_turnout`, junto a
      `/api/gold/elections/[id]/territory`, conserva las filas previas y retira
      `?ccaa=`;
      (b) `web/AGENTS.md` documenta las nuevas rutas, los componentes
      compartidos (`scope-header`, `scope-summary-card`, `seat-chart`,
      `results-table`, `election-scope-view`, `territory-list`), los servicios
      `getCommunityTurnout`/`getProvinceTurnout`, `buildTurnoutSummaryMetrics`
      y el donut completo limpio (sin línea divisoria de mayoría) en
      CCAA/provincia, sin referencias a `?ccaa=` ni a
      los componentes retirados;
      (c) `web/README.md` refleja `/elecciones/[id]/ccaa/[code]`,
      `/elecciones/[id]/provincia/[code]` y `/api/gold/elections/[id]/territory`
      sin `?ccaa=`.
      Actualiza `specs/024_web_election_territory/tests.md` y
      `progress/tests_web_election_territory.md`, ejecuta RED y entrega a
      `leader`.
      Verificación: `cd web && pnpm test` falla en RED en `docs.test.ts`.
      Covers: R18.

- [x] T8 — **Documentación y contrato `docs/db/gold.md` para las nuevas rutas,
      componentes y turnout territorial (GREEN)**: tras el handoff completo de
      `leader`, `implementer` reproduce RED y actualiza `docs/db/gold.md`,
      `web/AGENTS.md` y `web/README.md` (sin modificar `models.py`, migraciones
      Alembic ni `docs/db/schema.drawio`).
      Verificación: `cd web && pnpm test && pnpm lint` en GREEN. Covers: R18.

- [x] T9 — **Puerta final, build, smoke HTTP y trazabilidad**: `implementer`
      ejecuta `cd web && pnpm test`, `cd web && pnpm lint`,
      `cd web && pnpm exec tsc --noEmit`, `cd web && pnpm build` (sin requerir
      BD), realiza el smoke HTTP con `pnpm dev` contra Postgres local
      comprobando `/elecciones/<id_2023>` (ficha nacional 350 círculos, 8
      métricas resumen + listado de 19 CCAA enlazado a `/ccaa/01`..`19` sin
      ficha incrustada), `/elecciones/<id_2023>/ccaa/07` (Castilla y León:
      breadcrumb con enlaces reales, donut completo limpio `31` escaños sin
      línea divisoria y con badge de mayoría `16`,
      las mismas 8 métricas de participación/votos desde `gold.station_turnout`,
      tabla y «Provincias de Castilla y León» enlazadas a `/provincia/05`..),
      `/elecciones/<id_2023>/provincia/05` (Ávila: breadcrumb completo + enlace
      de vuelta a `/ccaa/07`, donut completo limpio `3` escaños sin línea
      divisoria y con badge `2`, las
      mismas 8 métricas de participación/votos y tabla), HTTP `404` en
      `/ccaa/99`, `/ccaa/abc`, `/provincia/53`, `/provincia/abc` y
      `/elecciones/999999999/ccaa/07`, los casos `200` (`seatChartMode:
      "donut"`), `400` y `404` con `Cache-Control: no-store` de
      `GET /api/gold/elections/<id>/territory`, ejecuta `./init.sh` en verde y
      actualiza comandos, salidas, SHAs de tests intactos frente al contrato y
      trazabilidad `R1`–`R18` en `progress/impl_web_election_territory.md`.
      `leader` valida antes de lanzar a `reviewer`.
      Verificación: `./init.sh` sale con código `0` y `pnpm build` termina en
      verde. Covers: R1–R18.
