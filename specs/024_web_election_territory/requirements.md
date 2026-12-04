# Requisitos — `web_election_territory`

> Enmienda 2026-12-04 (1): las fichas de comunidad autónoma y provincia pasan
> de mostrarse incrustadas vía `?ccaa=` en `/elecciones/[id]` a páginas
> independientes con breadcrumbs (`/elecciones/[id]/ccaa/[code]` y
> `/elecciones/[id]/provincia/[code]`) que reutilizan la misma ficha visual que
> el ámbito nacional; nacional mantiene el hemiciclo de puntos (`350`) y CCAA y
> provincia usan **donut completo** (`360°`) con guía de mayoría.
>
> Enmienda 2026-12-04 (2): (a) la tarjeta resumen de las fichas de CCAA y
> provincia muestra **las mismas 8 métricas de participación y votos que la
> ficha nacional** (`Censo`, `Votantes`, `Participación`, `Abstención`,
> `Votos válidos`, `Votos a candidaturas`, `Votos en blanco`, `Votos nulos`),
> agregadas desde `gold.station_turnout` sin modificar el esquema de base de
> datos ni el ingestador; y (b) en el donut de CCAA y provincia (`SeatChart`
> `variant="donut"`) se elimina la línea divisoria radial de mayoría absoluta y
> su etiqueta numérica (manteniendo el badge «Mayoría absoluta: N» en la
> cabecera y la guía discontinua únicamente en el hemiciclo nacional).

Feature `id 24` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). Alcance: listado enlazado por comunidad autónoma en
`/elecciones/[id]` (`gold.result_by_area`, `level = 'community'`); páginas
independientes `/elecciones/[id]/ccaa/[code]` y
`/elecciones/[id]/provincia/[code]` con validación de `id` y código INE (`404`
si inválido o inexistente), breadcrumbs enlazados tipo Stitch y la misma ficha
visual reutilizada que el nacional mediante componentes compartidos (cabecera,
gráfico de escaños, tarjeta resumen con las mismas 8 métricas de participación
y votos agregadas desde `gold.station_turnout`, tabla de resultados y listado
de sub-ámbitos); gráfico de escaños con variante hemiciclo de círculos con
guía de mayoría en nacional y donut completo limpio (`360°`, sin línea
divisoria de mayoría) en CCAA y provincia; endpoint BFF
`GET /api/gold/elections/[id]/territory` con validación del nivel y de los
códigos INE (`01`–`19` CCAA y `01`–`52` provincia), respuestas
`200`/`400`/`404`/`500` con `Cache-Control: no-store` y cero SQL ni credenciales
fuera de `web/app/api/`; tests herméticos con `node --test`; y actualización
del contrato en `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md`.

Fuera de alcance: desglose por municipio o mesa (`level = 'municipality'`,
`result_by_station`), mapa geográfico SVG/coroplético, variaciones interanuales
(`Dif. 2019`), sección de encuestas `/sondeos` (feature 25 `web_polls`),
gráfico de tendencia `/sondeos/tendencia` (feature 26 `web_poll_trend`), nuevas
dependencias npm y cualquier cambio en el esquema de base de datos,
`models.py`, `gold.py`, migraciones Alembic o `docs/db/schema.drawio`.

## R1

WHEN el usuario solicita `/elecciones/[id]` para una elección existente, el
sistema MUST leer en el Server Component los resultados por comunidad autónoma
(`gold.result_by_area` con `level = 'community'`) y los escaños agregados por
comunidad autónoma desde `gold.election_seat` (`method = 'dhondt'`) mediante
los servicios BFF de `web/app/api/_lib/gold.ts`.

## R2

WHEN `gold.result_by_area` (`level = 'community'`) devuelve filas para la
elección, `/elecciones/[id]` MUST renderizar únicamente el listado enlazado por
comunidad autónoma ordenado por `community_ine_code` ascendente (sin incrustar
la ficha ni las provincias de ninguna comunidad), mostrando para cada comunidad
su nombre enlazado a `/elecciones/[id]/ccaa/<community_ine_code>`, los votos,
el porcentaje en formato `es-ES` (fallback `"—"`) y los escaños.

## R3

WHILE `gold.result_by_area` (`level = 'community'`) no devuelve filas para una
elección existente, la sección territorial de `/elecciones/[id]` MUST renderizar
un estado vacío informativo dentro de una tarjeta `shadcn/ui` sin lanzar error.

## R4

WHEN el usuario solicita `/elecciones/[id]/ccaa/[code]` con un `id` de elección
existente y un código INE de comunidad válido (`"01"` a `"19"`) presente en la
elección, el sistema MUST leer desde el servidor los resultados y escaños de
esa comunidad (`level = 'community'`), sus totales de participación agregados
desde `gold.station_turnout` (`getCommunityTurnout`) y los resultados y escaños
de todas sus provincias (`gold.result_by_area` con `level = 'province'` y
`community_ine_code = code`, más `gold.election_seat` con `method = 'dhondt'`)
mediante los servicios BFF de `web/app/api/_lib/gold.ts`.

## R5

WHEN `/elecciones/[id]/ccaa/[code]` renderiza una comunidad existente, el
sistema MUST mostrar la ficha compartida del ámbito con breadcrumb enlazado
(`Elecciones` → `/elecciones`, elección → `/elecciones/[id]`, comunidad actual),
gráfico de escaños, tarjeta resumen construida con el helper compartido de las
mismas 8 métricas que la ficha nacional (`Censo`, `Votantes`, `Participación`,
`Abstención`, `Votos válidos`, `Votos a candidaturas`, `Votos en blanco` y
`Votos nulos`, mostrando `"—"` si `gold.station_turnout` no devuelve filas),
tabla completa de candidaturas de la comunidad (votos, porcentaje y escaños
ordenados por `seats DESC, votes DESC, partyName ASC`) y debajo la sección
«Provincias de \<CCAA\>» con cada provincia ordenada por `province_ine_code`
ascendente y enlazada a `/elecciones/[id]/provincia/<province_ine_code>`.

## R6

WHEN el usuario solicita `/elecciones/[id]/provincia/[code]` con un `id` de
elección existente y un código INE de provincia válido (`"01"` a `"52"`)
presente en la elección, el sistema MUST leer desde el servidor los resultados
y escaños de esa provincia (`gold.result_by_area` con `level = 'province'` y
`province_ine_code = code`, más `gold.election_seat` con `method = 'dhondt'`) y
sus totales de participación agregados desde `gold.station_turnout`
(`getProvinceTurnout`), renderizando la ficha compartida con breadcrumb
enlazado (`Elecciones` → `/elecciones`, elección → `/elecciones/[id]`,
comunidad → `/elecciones/[id]/ccaa/<community_ine_code>`, provincia actual),
enlace de vuelta a `/elecciones/[id]/ccaa/<community_ine_code>`, gráfico de
escaños, tarjeta resumen construida con el mismo helper compartido de las 8
métricas que la ficha nacional (mostrando `"—"` si `gold.station_turnout` no
devuelve filas) y tabla completa de candidaturas.

## R7

IF se solicita `/elecciones/[id]/ccaa/[code]` o
`/elecciones/[id]/provincia/[code]` con un `id` inválido o inexistente, un
código INE sintácticamente inválido (fuera de `"01"`–`"19"` en CCAA o de
`"01"`–`"52"` en provincia) o un código válido ausente en los resultados de esa
elección, THEN el sistema MUST invocar `notFound()` de Next.js para responder
HTTP `404` renderizando `web/app/not-found.tsx` dentro del layout común, sin
consultar `gold.result_by_area`, `gold.election_seat` ni `gold.station_turnout`
cuando `id` o `code` sean sintácticamente inválidos.

## R8

WHEN se renderiza el gráfico de escaños en `/elecciones/[id]` (ámbito nacional)
con `totalSeats >= 25`, el sistema MUST renderizar `SeatChart` con
`variant="circles"` dibujando arcos concéntricos SVG de elementos `<circle>`
con guía discontinua de mayoría absoluta, contador central y leyenda de
partidos.

## R9

WHEN se renderiza el gráfico de escaños en `/elecciones/[id]/ccaa/[code]` o
`/elecciones/[id]/provincia/[code]` con `totalSeats > 0`, el sistema MUST
renderizar `SeatChart` con `variant="donut"` como un donut completo limpio de
`360°` (`startAngle={90}` y `endAngle={-270}`) en `ChartContainer` y `PieChart`
sin línea divisoria ni etiqueta radial de mayoría sobre el donut, mostrando el
umbral en el badge «Mayoría absoluta», el contador central y la leyenda de
partidos.

## R10

WHILE un ámbito (nacional, comunidad autónoma o provincia) suma `0` escaños en
`gold.election_seat`, `SeatChart` MUST renderizar un estado vacío informativo
sin errores ni divisiones por cero.

## R11

El sistema MUST concentrar todas las consultas SQL territoriales
(`SQL_COMMUNITY_RESULTS`, `SQL_COMMUNITY_SEATS`, `SQL_COMMUNITY_TURNOUT`,
`SQL_PROVINCE_RESULTS_BY_COMMUNITY`, `SQL_PROVINCE_SEATS_BY_COMMUNITY`,
`SQL_PROVINCE_RESULTS_BY_CODE`, `SQL_PROVINCE_SEATS_BY_CODE` y
`SQL_PROVINCE_TURNOUT`) exclusivamente en `web/app/api/_lib/gold.ts`
registradas en `GOLD_SQL` (13 entradas totales), cada una como una única
sentencia `SELECT` de solo lectura sobre relaciones `gold.*` declaradas en
`docs/db/gold.md` (`gold.result_by_area`, `gold.election_seat` y
`gold.station_turnout`), sin consultar `silver` ni `bronze`.

## R12

Las páginas, componentes y módulos fuera de `web/app/api/` MUST NOT importar
`pg`, contener sentencias SQL, referenciar `NEXT_PUBLIC_DATABASE_URL`, declarar
Server Actions (`"use server"`) ni importar módulos de `web/app/api/` desde
`web/lib/`.

## R13

WHEN se invoca `GET /api/gold/elections/[id]/territory` con un `id` existente,
un parámetro `method` válido (opcional, por defecto `"dhondt"`), un `level` en
`{"community", "province"}` y un filtro territorial válido (`level=community`
sin filtro o con `community`; `level=province` con exactamente uno entre
`community` o `province`), el sistema MUST responder HTTP `200` con cabecera
`Cache-Control: no-store` y payload JSON tipado
`{ electionId, level, method, communityIneCode, provinceIneCode, areas }` donde
cada área expone `totalSeats`, `majorityThreshold`, `seatChartMode` (`"donut"`
con escaños `> 0` o `"empty"` con `0`) y `results` ordenados por
`seats DESC, votes DESC, partyName ASC`.

## R14

IF `GET /api/gold/elections/[id]/territory` recibe un `id` rechazado por
`parseElectionId`, un `method` rechazado por `parseSeatMethod`, un `level`
rechazado por `parseTerritoryLevel`, un código `community` rechazado por
`parseCommunityIneCode`, un código `province` rechazado por
`parseProvinceIneCode` o una combinación de filtros incoherente, THEN el
sistema MUST responder HTTP `400` con cabecera `Cache-Control: no-store` y JSON
`{ error: "invalid_election_id" | "invalid_method" | "invalid_level" | "invalid_community_code" | "invalid_province_code" | "invalid_territory_filter" }`
sin consultar PostgreSQL.

## R15

IF `GET /api/gold/elections/[id]/territory` recibe un `id` entero positivo
válido ausente en `gold.election_summary`, THEN el sistema MUST responder HTTP
`404` con JSON `{ error: "election_not_found" }` y cabecera
`Cache-Control: no-store` sin consultar `gold.result_by_area` ni
`gold.election_seat`.

## R16

IF ocurre un error inesperado al atender
`GET /api/gold/elections/[id]/territory`, THEN el sistema MUST registrar el
fallo en el logger de servidor sin filtrar `DATABASE_URL` ni credenciales y
responder HTTP `500` con JSON `{ error: "internal" }` y cabecera
`Cache-Control: no-store`.

## R17

El sistema MUST proveer tests herméticos ejecutables con `pnpm test`
(`node --test`, sin PostgreSQL) que cubran la agrupación/ordenación territorial,
los enlaces de ruta (`/elecciones/[id]/ccaa/[code]` y
`/elecciones/[id]/provincia/[code]`), la selección de modo del gráfico
territorial (`selectTerritorySeatChartMode`) y ausencia de línea divisoria de
mayoría en la variante `donut` (conservándola en `circles`), el helper
compartido de las 8 métricas de participación/votos
(`buildTurnoutSummaryMetrics`, incluido el caso vacío sin filas de
`gold.station_turnout` con `"—"`), los validadores de nivel y códigos INE
(incluida la validación defensiva de `getCommunityTurnout` y
`getProvinceTurnout`), el contrato SQL de las 13 entradas de `GOLD_SQL`, el
endpoint `/api/gold/elections/[id]/territory` (`200`/`400`/`404`/`500` +
`no-store`), la reutilización de componentes compartidos entre nacional, CCAA y
provincia, los breadcrumbs, los `404` por código y la frontera BFF.

## R18

El sistema MUST actualizar en el mismo cambio `docs/db/gold.md` (contrato
`gold ↔ front` con las rutas `/elecciones/[id]`, `/elecciones/[id]/ccaa/[code]`
y `/elecciones/[id]/provincia/[code]`, la agregación de `gold.station_turnout`
para la tarjeta resumen territorial y el endpoint BFF
`/api/gold/elections/[id]/territory`), `web/AGENTS.md` y `web/README.md`, sin
modificar el esquema de base de datos, migraciones Alembic ni
`docs/db/schema.drawio`.

## Correspondencia `acceptance ↔ R<n>`

| # | Criterio en `feature_list.json` (id 24) | Requisitos |
| --- | --- | --- |
| 1 | «/elecciones/[id] añade el desglose por CCAA desde gold.result_by_area (level = 'community') con votos, % y escaños, enlazado a la página de cada comunidad» | R1, R2, R3 |
| 2 | «las fichas de CCAA (/elecciones/[id]/ccaa/[code]) y provincia (/elecciones/[id]/provincia/[code]) son páginas independientes con código INE validado (404 si inválido/inexistente), breadcrumbs enlazados y la misma ficha reutilizada con los mismos 8 datos de participación/votos que el nacional (agregados desde gold.station_turnout); la CCAA muestra debajo sus provincias (level = 'province') enlazadas y la provincia enlaza de vuelta a su CCAA» | R4, R5, R6, R7 |
| 3 | «los gráficos de escaños mantienen el hemiciclo de círculos con guía de mayoría en el nacional y usan donut completo (sin línea divisoria de mayoría) en CCAA y provincia» | R8, R9, R10 |
| 4 | «BFF: servicios con validación del nivel y de los códigos INE; sin SQL ni credenciales fuera del BFF» | R11, R12, R13, R14, R15, R16 |
| 5 | «tests herméticos y contrato de docs/db/gold.md actualizado» | R17, R18 |

## Nota de verificación

- **R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R12**: verificados
  herméticamente en `web/tests/structure.test.ts` (componentes compartidos
  `scope-header.tsx`, `scope-summary-card.tsx`, `seat-chart.tsx`,
  `results-table.tsx`, `election-scope-view.tsx` y `territory-list.tsx`; uso
  del helper compartido `buildTurnoutSummaryMetrics` en las tres páginas;
  `app/elecciones/[id]/page.tsx` sin `searchParams` ni ficha incrustada;
  `app/elecciones/[id]/ccaa/[code]/page.tsx` con `getCommunityTurnout` y
  `app/elecciones/[id]/provincia/[code]/page.tsx` con `getProvinceTurnout` como
  Server Components `force-dynamic` con `await params`, validación de `id` y
  `code` + `notFound()`, breadcrumbs enlazados, `variant="donut"` y enlace de
  vuelta a la CCAA; `scope="col"` en cabeceras de tabla y frontera BFF limpia).
  Dado que `node --test` no transforma JSX (`.tsx`), el render HTML real y los
  códigos HTTP `200`/`404` se verifican además mediante `pnpm build` (sin BD) y
  smoke HTTP con `pnpm dev` contra Postgres local registrado en
  `progress/impl_web_election_territory.md`.
- **R2, R5, R6, R8, R9, R10, R17 (lógica pura territorial, métricas compartidas
  y modo de gráfico)**: verificados herméticamente en
  `web/tests/territory.test.ts` (`groupCommunityStandings`,
  `groupProvinceStandings`, `buildCommunityHref`, `buildProvinceHref`,
  `findSelectedArea`, `getLeadingStanding`, `formatElectionBreadcrumbLabel`,
  `buildTurnoutSummaryMetrics` con datos completos, `turnoutPct: null` y caso
  vacío `null` → `"—"`) y `web/tests/hemicycle.test.ts`
  (`selectTerritorySeatChartMode` y utilidades existentes del hemiciclo
  nacional con su guía `computeMajorityGuide`).
- **R11**: verificado herméticamente en `web/tests/gold_contract.test.ts`
  (único `SELECT` de solo lectura sobre relaciones `gold.*` del contrato para
  las 13 entradas de `GOLD_SQL`, incluidas `SQL_COMMUNITY_TURNOUT` y
  `SQL_PROVINCE_TURNOUT` sobre `gold.station_turnout`) y en vivo por
  `web/tests/gold_live.test.ts` (con `t.skip` si no hay `DATABASE_URL` o
  Postgres, incluyendo `getCommunityTurnout` y `getProvinceTurnout`).
- **R13, R14, R15, R16, R17**: verificados herméticamente en
  `web/tests/bff.test.ts` (`parseTerritoryLevel`, `parseCommunityIneCode`,
  `parseProvinceIneCode`, inventario exacto de 6 Route Handlers, invocación
  directa a `territory/route.ts` con `400` sin BD, validación defensiva de
  códigos INE en servicios provinciales y de turnout `getCommunityTurnout`/
  `getProvinceTurnout`, y `handleGetElectionTerritory` con lectores inyectados
  para `200` con `seatChartMode: "donut" | "empty"`, `400`, `404`, `500`
  enmascarado con log sin credenciales y `Cache-Control: no-store`).
- **R18**: verificado herméticamente en `web/tests/docs.test.ts` sobre
  `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md`.
