# Diseño — `web_election_territory`

> Enmienda 2026-12-04 (1): se sustituye la ficha territorial incrustada por
> `?ccaa=` en `/elecciones/[id]` por **páginas independientes con breadcrumbs**
> (`/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]`)
> construidas con **componentes compartidos** de la misma ficha visual que el
> nacional. El nacional mantiene el hemiciclo de círculos (`350`), mientras
> CCAA y provincia muestran **donut completo** (`360°`) con guía de mayoría.
>
> Enmienda 2026-12-04 (2): (a) la tarjeta resumen de CCAA y provincia muestra
> **las mismas 8 métricas de participación y votos que la ficha nacional**
> (`Censo`, `Votantes`, `Participación`, `Abstención`, `Votos válidos`,
> `Votos a candidaturas`, `Votos en blanco`, `Votos nulos`), calculadas
> agregando `gold.station_turnout` (`SUM(...) GROUP BY community_ine_code |
> province_ine_code`) mediante un único helper compartido
> (`buildTurnoutSummaryMetrics`) reutilizado por los tres ámbitos; y (b) en el
> donut de CCAA y provincia (`SeatChart` `variant="donut"`) se elimina la línea
> divisoria radial de mayoría absoluta y su etiqueta numérica (se mantiene el
> badge «Mayoría absoluta: N» en cabecera y la guía discontinua únicamente en
> el hemiciclo nacional), retirando los helpers huérfanos `DONUT_VIEWBOX`,
> `computeDonutMajorityAngle` y `computeDonutMajorityGuide`. Sin migración, sin
> tocar el ingestador y sin nuevas dependencias.

Feature `id 24` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). No introduce cambios en el modelo de datos, `ingestor/`,
`models.py`, migraciones Alembic ni `docs/db/schema.drawio`, ni añade
dependencias npm: consume únicamente las relaciones `gold.election_summary`,
`gold.result_by_area`, `gold.election_seat` y `gold.station_turnout` con el rol
de solo lectura `votoscope_web` y los componentes `shadcn/ui` + `recharts`
aprobados en la feature 23.

## Slice

- **Entry point:** Navegación en navegador por tres rutas jerárquicas —
  `/elecciones/[id]` (ficha nacional + listado enlazado de CCAA),
  `/elecciones/[id]/ccaa/[code]` (ficha de CCAA + listado enlazado de
  provincias) y `/elecciones/[id]/provincia/[code]` (ficha de provincia +
  enlace de vuelta a su CCAA) —, más el endpoint BFF
  `GET /api/gold/elections/[id]/territory?level=community|province[&community=..|&province=..][&method=..]`.
- **Layers:** Páginas Server Component `force-dynamic`
  (`web/app/elecciones/[id]/page.tsx`,
  `web/app/elecciones/[id]/ccaa/[code]/page.tsx`,
  `web/app/elecciones/[id]/provincia/[code]/page.tsx`) → componentes
  compartidos de ficha y listado (`web/components/election-scope-view.tsx`,
  `web/components/scope-header.tsx`, `web/components/scope-summary-card.tsx`,
  `web/components/seat-chart.tsx`, `web/components/results-table.tsx`,
  `web/components/territory-list.tsx`) → lógica pura y DTOs
  (`web/lib/territory.ts`, `web/lib/hemicycle.ts`, `web/lib/dto.ts`,
  `web/lib/format.ts`) → BFF en `web/app/api/` (`_lib/params.ts`,
  `_lib/gold.ts`, `_lib/territory.ts` y Route Handler
  `gold/elections/[id]/territory/route.ts`) → relaciones `gold` de solo lectura
  en PostgreSQL (`gold.election_summary`, `gold.result_by_area`,
  `gold.election_seat`, `gold.station_turnout` vía `votoscope_web`).
- **Demo:**
  ```sh
  cd web
  pnpm test
  pnpm lint
  pnpm build
  pnpm dev &
  # Esperar a http://localhost:3000 y obtener <id_2023> de /api/gold/elections:
  curl -sf "http://localhost:3000/elecciones/<id_2023>" | grep -q "/elecciones/<id_2023>/ccaa/07"
  curl -sf "http://localhost:3000/elecciones/<id_2023>/ccaa/07" | grep -q "Votos válidos"
  curl -sf "http://localhost:3000/elecciones/<id_2023>/ccaa/07" | grep -q "/elecciones/<id_2023>/provincia/05"
  curl -sf "http://localhost:3000/elecciones/<id_2023>/provincia/05" | grep -q "Votos válidos"
  curl -sf "http://localhost:3000/elecciones/<id_2023>/provincia/05" | grep -q "/elecciones/<id_2023>/ccaa/07"
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/elecciones/<id_2023>/ccaa/99"        # 404
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/elecciones/<id_2023>/ccaa/abc"       # 404
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/elecciones/<id_2023>/provincia/53"   # 404
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/elecciones/<id_2023>/provincia/abc"  # 404
  curl -sf "http://localhost:3000/api/gold/elections/<id_2023>/territory?level=community"
  curl -sf "http://localhost:3000/api/gold/elections/<id_2023>/territory?level=province&community=07"
  curl -sf "http://localhost:3000/api/gold/elections/<id_2023>/territory?level=province&province=05"
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/elections/<id_2023>/territory?level=national"             # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/elections/<id_2023>/territory?level=province&community=99"  # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/elections/999999999/territory?level=community"              # 404
  ```
- **Enabler:** `no`. Es un incremento vertical completo y demostrable de extremo
  a extremo sobre las tres rutas jerárquicas y el BFF `app/api/gold/`.

## Referencia visual (Stitch)

Se inspeccionaron las pantallas descargadas del proyecto canónico de Stitch
(`732536898121434022`, `Institutional Democracy System`; mismo HTML responsive
en desktop/tablet/mobile): `Generales · Comunidad de Madrid`
(`generales_ccaa_desktop.html`), `Generales · Provincia de Madrid`
(`generales_provincia_desktop.html`) y, solo como contexto, `Generales ·
Municipio Alcorcón` (`generales_municipio_desktop.html`, fuera de alcance).

### Hallazgos reales en las pantallas de Stitch

1. **Tokens, tipografía y shell (confirmados sin cambios):** paleta
   `--primary: #00447c`, `--primary-hover: #004e8f`, `--surface-dim: #f8fafc`,
   `--surface: #ffffff`, `--surface-container: #f1f5f9`, `--foreground: #0f172a`,
   `--muted-foreground: #475569`, `--text-muted: #94a3b8`, `--border: #e2e8f0`,
   `--border-subtle: #f1f5f9`, `--success: #10b981`, `--destructive: #ef4444`,
   tipografía `Inter` con `tabular-nums`, sidebar fija `lg:w-[272px]`, cabecera
   móvil `sticky top-0 lg:hidden` y lienzo `max-w-[1280px]`.
2. **Páginas independientes con breadcrumbs jerárquicos y métricas de participación:**
   en Stitch, CCAA y provincia son **pantallas independientes** encabezadas por
   `<nav aria-label="Ruta de navegación">` (`Elecciones Generales > 2023 >
   Comunidad de Madrid` y `… > Comunidad de Madrid > Madrid (Provincia)`) y
   muestran métricas de participación, abstención y desglose de votos.
3. **Elementos fuera de alcance en Stitch:**
   - Mapas coropléticos JPEG por municipio/provincia.
   - Variaciones interanuales (`Dif. 2019` / `+2,1% vs 2019`), inexistentes en
     `gold`.
   - Enlaces `href="#"` de la maqueta estática y ausencia de pantalla de índice
     de las 19 CCAA.

### Adaptaciones aprobadas por el usuario (enmiendas 2026-12-04)

1. **Páginas independientes y misma ficha visual en los tres ámbitos:** los
   tres ámbitos comparten el mismo esqueleto visual (`ElectionScopeView`:
   `ScopeHeader` + fila `lg:grid-cols-12` con `SeatChart` en `lg:col-span-8` y
   `ScopeSummaryCard` en `lg:col-span-4` + `ResultsTable` a ancho completo
   debajo + `TerritoryList` opcional).
2. **Gráfico de escaños por ámbito:** el ámbito nacional conserva el hemiciclo
   de círculos concéntricos (`350`) con su guía discontinua de mayoría, mientras
   **CCAA y provincia usan un donut completo limpio (`360°`, sin línea divisoria
   de mayoría)** con contador central, leyenda y badge «Mayoría absoluta: N» en
   cabecera para cualquier número de escaños `> 0` (desde `1` en Ceuta/Melilla
   hasta `61` en Andalucía).
3. **Tarjeta resumen idéntica en los tres ámbitos (8 métricas reales desde
   `gold`):** `gold.station_turnout` ya contiene por mesa `census`,
   `null_votes`, `blank_votes`, `candidature_votes`, `valid_votes`, `voters`,
   `community_ine_code` y `province_ine_code`. Agregándola por
   `community_ine_code` o `province_ine_code`, CCAA y provincia muestran **los
   mismos 8 indicadores que el ámbito nacional** (`Censo`, `Votantes`,
   `Participación`, `Abstención`, `Votos válidos`, `Votos a candidaturas`,
   `Votos en blanco`, `Votos nulos`) y el badge de participación en cabecera,
   mediante un único helper compartido (`buildTurnoutSummaryMetrics`). Si no
   existen filas en `gold.station_turnout` para un ámbito, las 8 métricas
   muestran `"—"` sin lanzar error ni inventar ceros.

## Línea base ya implementada (tras T1–T4 de la primera enmienda)

- `web/app/api/_lib/gold.ts`: ya tiene 11 consultas en `GOLD_SQL` y los 6
  servicios de resultados y escaños territoriales. Esta enmienda añade las 2
  consultas y 2 servicios de turnout territorial (`SQL_COMMUNITY_TURNOUT`,
  `SQL_PROVINCE_TURNOUT`, `getCommunityTurnout`, `getProvinceTurnout`),
  llevando `GOLD_SQL` a **13 entradas**.
- `web/app/api/_lib/territory.ts` y
  `web/app/api/gold/elections/[id]/territory/route.ts`: **sin cambios**.
- `web/app/api/_lib/params.ts`: **sin cambios** (`parseCommunityIneCode` y
  `parseProvinceIneCode` se reutilizan también para validar defensivamente los
  nuevos servicios de turnout).
- `web/components/`: los seis componentes compartidos (`scope-header.tsx`,
  `scope-summary-card.tsx`, `seat-chart.tsx`, `results-table.tsx`,
  `election-scope-view.tsx`, `territory-list.tsx`) ya existen. En esta enmienda
  solo se ajusta `web/components/seat-chart.tsx` (retirar el overlay `<svg>` de
  línea divisoria en `variant="donut"` y usar `selectTerritorySeatChartMode`
  para respetar el estado `"empty"` con `0` escaños); los otros cinco mantienen
  su interfaz y código sin cambios.

## Files

| Acción | Ruta exacta | Qué cambia |
| --- | --- | --- |
| modificar | `web/lib/dto.ts` | Añadir `AreaTurnout` (`census`, `nullVotes`, `blankVotes`, `candidatureVotes`, `validVotes`, `voters`, `turnoutPct`). |
| modificar | `web/app/api/_lib/gold.ts` | Añadir `SQL_COMMUNITY_TURNOUT` y `SQL_PROVINCE_TURNOUT` registradas en `GOLD_SQL` (`community_turnout`, `province_turnout`, 13 entradas totales), `mapTurnoutRow` y los servicios `getCommunityTurnout(electionId, communityIneCode)` y `getProvinceTurnout(electionId, provinceIneCode)` con validación defensiva de código INE. |
| modificar | `web/lib/territory.ts` | Sustituir `buildCommunitySummaryMetrics` y `buildProvinceSummaryMetrics` por el helper compartido `buildTurnoutSummaryMetrics(turnout: AreaTurnout | null): ScopeSummaryMetric[]` reutilizado por nacional, CCAA y provincia (devuelve las 8 métricas en `es-ES` con `computeTurnoutBreakdown`, o `"—"` si `turnout === null`). |
| modificar | `web/lib/hemicycle.ts` | Retirar los helpers huérfanos `DONUT_VIEWBOX`, `DonutMajorityGuide`, `computeDonutMajorityAngle` y `computeDonutMajorityGuide` (conservando `selectTerritorySeatChartMode`, `computeMajorityThreshold` y `computeMajorityGuide` del hemiciclo nacional). |
| modificar | `web/components/seat-chart.tsx` | En `variant="donut"`, retirar el overlay `<svg>` con la línea divisoria radial y su etiqueta numérica (dejando aros `PieChart` 360°, contador central, leyenda y badge «Mayoría absoluta: N» en cabecera) y resolver el modo mediante `selectTerritorySeatChartMode(layout.totalSeats)` para que `0` escaños muestre estado vacío. La rama `variant="circles"` (nacional) conserva intacta su guía de mayoría. |
| modificar | `web/app/elecciones/[id]/page.tsx` | Reemplazar el array inline de 8 métricas por `buildTurnoutSummaryMetrics(election)` para garantizar paridad exacta con CCAA y provincia. |
| modificar | `web/app/elecciones/[id]/ccaa/[code]/page.tsx` | Cargar `getCommunityTurnout(electionId, communityCode)` en paralelo con el resto de lecturas BFF, pasar `buildTurnoutSummaryMetrics(communityTurnout)` a `ElectionScopeView` e incluir el badge `Participación` en `header.badges` (con fallback `"—"`). |
| modificar | `web/app/elecciones/[id]/provincia/[code]/page.tsx` | Cargar `getProvinceTurnout(electionId, provinceCode)` en paralelo con el resto de lecturas BFF, pasar `buildTurnoutSummaryMetrics(provinceTurnout)` a `ElectionScopeView` e incluir el badge `Participación` en `header.badges` (con fallback `"—"`). |
| modificar | `docs/db/gold.md` · `web/AGENTS.md` · `web/README.md` | Documentar las rutas `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]`, la consulta agregada sobre `gold.station_turnout`, los servicios `getCommunityTurnout`/`getProvinceTurnout`, `buildTurnoutSummaryMetrics`, los componentes compartidos y el donut completo limpio en CCAA/provincia (retirando `?ccaa=`). |
| modificar (`test-generator`) | `web/tests/gold_contract.test.ts` · `hemicycle.test.ts` · `territory.test.ts` · `bff.test.ts` · `structure.test.ts` · `gold_live.test.ts` · `docs.test.ts` | Refrescar tests herméticos y live para `SQL_COMMUNITY_TURNOUT`/`SQL_PROVINCE_TURNOUT`, `getCommunityTurnout`/`getProvinceTurnout`, `buildTurnoutSummaryMetrics` (incluyendo `null` → `"—"`), retirada de la línea divisoria y helpers huérfanos del donut, paridad de las 3 páginas y documentación, y actualizar `specs/024_web_election_territory/tests.md` + `progress/tests_web_election_territory.md`. |

**Sin cambios:** `ingestor/`, `docs/db/schema.drawio`, `web/package.json`,
`web/pnpm-lock.yaml`, `web/app/api/_lib/db.ts`, `web/app/api/_lib/params.ts`,
`web/app/api/_lib/elections.ts`, `web/app/api/_lib/territory.ts`,
`web/app/api/gold/elections/[id]/territory/route.ts`,
`web/components/scope-header.tsx`, `web/components/scope-summary-card.tsx`,
`web/components/results-table.tsx`, `web/components/election-scope-view.tsx`,
`web/components/territory-list.tsx`, `web/app/page.tsx`,
`web/app/elecciones/page.tsx`, `web/app/not-found.tsx`.

## Nuevas firmas y contratos

### `web/lib/dto.ts`

```ts
export type AreaTurnout = {
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};
```

Nota: `ElectionSummary` (de `_lib/gold.ts`) satisface estructuralmente
`AreaTurnout`, por lo que `buildTurnoutSummaryMetrics(election)` funciona
directamente sin adaptadores.

### `web/app/api/_lib/gold.ts`

```ts
export const SQL_COMMUNITY_TURNOUT = `
  SELECT SUM(census) AS census,
         SUM(null_votes) AS null_votes,
         SUM(blank_votes) AS blank_votes,
         SUM(candidature_votes) AS candidature_votes,
         SUM(valid_votes) AS valid_votes,
         SUM(voters) AS voters,
         ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2) AS turnout_pct
  FROM gold.station_turnout
  WHERE election_id = $1 AND community_ine_code = $2
  GROUP BY community_ine_code`;

export const SQL_PROVINCE_TURNOUT = `
  SELECT SUM(census) AS census,
         SUM(null_votes) AS null_votes,
         SUM(blank_votes) AS blank_votes,
         SUM(candidature_votes) AS candidature_votes,
         SUM(valid_votes) AS valid_votes,
         SUM(voters) AS voters,
         ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2) AS turnout_pct
  FROM gold.station_turnout
  WHERE election_id = $1 AND province_ine_code = $2
  GROUP BY province_ine_code`;
```

Ambas constantes se registran en `GOLD_SQL` como `community_turnout` y
`province_turnout` (13 claves en total). El `GROUP BY` garantiza que, cuando no
existen filas en `gold.station_turnout` para ese ámbito, PostgreSQL devuelve
`0` filas (en lugar de 1 fila con todos los `SUM` a `NULL`), permitiendo a los
servicios retornar `null` de forma explícita y sin ambigüedad.

```ts
/**
 * Agrega participación y votos de una CCAA desde `gold.station_turnout`.
 * Valida `communityIneCode` ("01".."19") con `parseCommunityIneCode` antes de
 * consultar BD (lanza RangeError si es inválido). Devuelve `null` sin filas.
 */
export async function getCommunityTurnout(
  electionId: number,
  communityIneCode: string,
): Promise<AreaTurnout | null>;

/**
 * Agrega participación y votos de una provincia desde `gold.station_turnout`.
 * Valida `provinceIneCode` ("01".."52") con `parseProvinceIneCode` antes de
 * consultar BD (lanza RangeError si es inválido). Devuelve `null` sin filas.
 */
export async function getProvinceTurnout(
  electionId: number,
  provinceIneCode: string,
): Promise<AreaTurnout | null>;
```

Conversión de tipos `pg`: `SUM(integer)` devuelve `bigint` y `SUM(bigint)` /
`ROUND(...)` devuelven `numeric` (strings en `pg`), normalizados con
`toNumber` y `toNumberOrNull` en `mapTurnoutRow`.

### `web/lib/territory.ts`

```ts
export type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

/**
 * Construye las 8 métricas de la tarjeta «Resumen» compartida por nacional,
 * CCAA y provincia (Censo, Votantes, Participación, Abstención, Votos válidos,
 * Votos a candidaturas, Votos en blanco y Votos nulos).
 *
 * Cuando `source` es `null` (sin filas en `gold.station_turnout`), devuelve
 * las mismas 8 etiquetas con valor `"—"` sin inventar ceros ni lanzar error.
 */
export function buildTurnoutSummaryMetrics(
  source: AreaTurnout | null,
): ScopeSummaryMetric[];
```

Salida exacta cuando `source !== null` (derivada vía `computeTurnoutBreakdown(source)`):

| # | `label` | `value` | `detail` |
| --- | --- | --- | --- |
| 1 | `Censo` | `formatInteger(turnout.census)` | `"electores"` |
| 2 | `Votantes` | `formatInteger(turnout.voters)` | *(omitido)* |
| 3 | `Participación` | `formatPercent(turnout.turnoutPct)` | `"sobre el censo"` |
| 4 | `Abstención` | `formatPercent(turnout.abstentionPct)` | `` `${formatInteger(turnout.abstention)} electores` `` |
| 5 | `Votos válidos` | `formatInteger(turnout.validVotes)` | `"contabilizados"` |
| 6 | `Votos a candidaturas` | `formatInteger(turnout.candidatureVotes)` | `"válidos"` |
| 7 | `Votos en blanco` | `formatInteger(turnout.blankVotes)` | `"válidos"` |
| 8 | `Votos nulos` | `formatInteger(turnout.nullVotes)` | `"no válidos"` |

Salida exacta cuando `source === null` (sin filas en `gold.station_turnout`):
las mismas 8 etiquetas en el mismo orden, todas con `value: "—"` (omitiendo el
`detail` numérico en `Abstención` para no mostrar `"0 electores"`). Cuando
`source !== null` pero `source.turnoutPct === null` (p. ej. `census === 0`),
`Participación` y `Abstención` muestran `"—"` vía `formatPercent(null)` mientras
los contadores enteros muestran su valor real.

### Contratos ya existentes (conservados sin cambio)

- `web/lib/hemicycle.ts`: `selectTerritorySeatChartMode`,
  `computeMajorityThreshold`, `computeMajorityGuide` (nacional),
  `computeTurnoutBreakdown` y utilidades del hemiciclo (se retiran
  `DONUT_VIEWBOX`, `DonutMajorityGuide`, `computeDonutMajorityAngle` y
  `computeDonutMajorityGuide`).
- `web/components/`: `ScopeHeader`, `ScopeSummaryCard`, `SeatChart`
  (`variant: "circles" | "donut"`), `ResultsTable`, `ElectionScopeView` y
  `TerritoryList`.
- BFF `GET /api/gold/elections/[id]/territory`: matriz HTTP `200`/`400`/`404`/
  `500` con `Cache-Control: no-store` y `seatChartMode: "donut" | "empty"`.

## Modelo de datos y adiciones exactas a `docs/db/gold.md`

No cambia ninguna tabla, vista, vista materializada, índice, migración ni el ERD
(`docs/db/schema.drawio`). En `## Contrato gold ↔ front` de
[`docs/db/gold.md`](../../docs/db/gold.md) se actualizan las dos filas
territoriales manteniendo íntegras todas las filas previas:

| Pantalla | Vista(s) | Filtro / orden |
| --- | --- | --- |
| Elecciones — desglose por CCAA (`/elecciones/[id]` y `/elecciones/[id]/ccaa/[code]`) | `result_by_area` + `election_seat` + `station_turnout` | `election_id = $1 and level = 'community'` (`order by community_ine_code asc, votes desc, party_id asc`); escaños por CCAA sumando `election_seat.seats` (`election_id = $1 and method = $2`, `'dhondt'` por defecto) vía `join gold.result_by_area` (`level = 'province'`, `province_ine_code`, `party_id`) agrupado por `(community_ine_code, party_id)`; resumen de participación y votos en `/ccaa/[code]` sumando `station_turnout` (`election_id = $1 and community_ine_code = $2 group by community_ine_code`) (BFF `GET /api/gold/elections/[id]/territory?level=community`) |
| Elecciones — desglose provincial (`/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]`) | `result_by_area` + `election_seat` + `station_turnout` | `election_id = $1 and level = 'province' and community_ine_code = $2` (provincias de una CCAA) o `election_id = $1 and level = 'province' and province_ine_code = $2` (ficha provincial); escaños desde `election_seat` (`election_id = $1 and method = $2`) filtrado por `community_ine_code` vía `join gold.result_by_area` (`level = 'province'`) o directo por `province_ine_code`; resumen de participación y votos en `/provincia/[code]` sumando `station_turnout` (`election_id = $1 and province_ine_code = $2 group by province_ine_code`) (BFF `GET /api/gold/elections/[id]/territory?level=province&community=…\|province=…`) |

## Decisiones técnicas

### D1 — Rutas dinámicas independientes y validación `404` antes de consultar BD

- Jerarquía: `/elecciones/[id]` (nacional + listado de CCAA),
  `/elecciones/[id]/ccaa/[code]` (CCAA + listado de provincias) y
  `/elecciones/[id]/provincia/[code]` (provincia + enlace de vuelta a su CCAA).
- Validación síncrona de `id` (`parseElectionId`) y `code`
  (`parseCommunityIneCode` / `parseProvinceIneCode`) antes de consultar BD;
  cualquier fallo o ausencia en `gold` dispara `notFound()` (`404`).

### D2 — Composición única de la ficha (`ElectionScopeView`) sin duplicar marcado

- Las tres páginas reutilizan `<ElectionScopeView />` (`ScopeHeader` +
  `lg:grid-cols-12` con `SeatChart` en `lg:col-span-8` y `ScopeSummaryCard` en
  `lg:col-span-4` + `ResultsTable` a ancho completo + `TerritoryList`
  opcional) y breadcrumbs enlazados en CCAA y provincia.

### D3 — `SeatChart`: `circles` con guía de mayoría (nacional) vs `donut` completo limpio `360°` (CCAA y provincia)

- Nacional mantiene `variant="circles"` (350 puntos concéntricos con guía
  discontinua de mayoría `computeMajorityGuide` y etiqueta calculada, badge
  `Mayoría absoluta`, contador central y leyenda).
- CCAA y provincia usan `variant="donut"` como **donut completo limpio de
  `360°`** (`startAngle={90}`, `endAngle={-270}`, `ChartContainer` + `PieChart`
  + `Pie`), **sin línea divisoria radial ni etiqueta numérica superpuesta**
  (en circunscripciones autonómicas o provinciales de generales al Congreso no
  aplica una mayoría parlamentaria de gobierno en el gráfico). El badge
  textual «Mayoría absoluta: N» en cabecera se mantiene calculado con
  `computeMajorityThreshold`, junto al contador central y la leyenda; con `0`
  escaños (`selectTerritorySeatChartMode(0) === "empty"`) muestra estado vacío
  sin divisiones por cero.
- Al desaparecer la línea del donut, `DONUT_VIEWBOX`, `DonutMajorityGuide`,
  `computeDonutMajorityAngle` y `computeDonutMajorityGuide` quedan sin uso y se
  retiran de `web/lib/hemicycle.ts`.

### D4 — Paridad total de las 8 métricas resumen mediante `gold.station_turnout` y `buildTurnoutSummaryMetrics`

- `gold.station_turnout` es una vista materializada ya indexada por
  `election_id` y contiene `census`, `null_votes`, `blank_votes`,
  `candidature_votes`, `valid_votes`, `voters`, `community_ine_code` y
  `province_ine_code` por mesa (incluidas las pseudo-mesas CERA provinciales,
  coherentes con `gold.election_summary`).
- `SQL_COMMUNITY_TURNOUT` y `SQL_PROVINCE_TURNOUT` agregan esas 6 columnas con
  `SUM(...)` y calculan `ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2)`
  con la misma fórmula exacta que `gold.election_summary`, en un único `SELECT`
  de solo lectura sobre `gold.station_turnout` con `GROUP BY` (0 filas → `null`
  en lugar de una fila de nulos).
- **Un único helper compartido (`buildTurnoutSummaryMetrics`)** en
  `web/lib/territory.ts` formatea las 8 métricas para las tres páginas
  (`/elecciones/[id]`, `/elecciones/[id]/ccaa/[code]` y
  `/elecciones/[id]/provincia/[code]`), eliminando `buildCommunitySummaryMetrics`
  y `buildProvinceSummaryMetrics` para que las tres tarjetas resumen jamás
  puedan divergir.
- Si `getCommunityTurnout` o `getProvinceTurnout` devuelven `null` (elección
  sin filas en `station_turnout`), la página sigue renderizando resultados y
  escaños con `"—"` en las 8 métricas y en el badge de participación, sin
  lanzar error ni mostrar ceros falsos.

### D5 — Conservación del BFF `/api/gold/elections/[id]/territory`

- `web/app/api/_lib/territory.ts` y `territory/route.ts` conservan su contrato
  HTTP (`200`/`400`/`404`/`500`, `Cache-Control: no-store`,
  `seatChartMode: "donut" | "empty"`).

## Alternativas descartadas

1. **Crear una nueva vista materializada `gold.area_turnout` con migración
   Alembic:** descartada porque `gold.station_turnout` ya materializa todas las
   columnas necesarias (`census`, `null_votes`, `blank_votes`,
   `candidature_votes`, `valid_votes`, `voters`, `community_ine_code` y
   `province_ine_code`) y sumar por `election_id` + CCAA/provincia en un único
   `SELECT` sobre esa matview evita cambios de esquema, migraciones y ERD en
   una feature puramente web. (Si en el futuro el volumen crece al añadir
   autonómicas/municipales, puede introducirse una matview dedicada manteniendo
   la misma interfaz de `getCommunityTurnout`/`getProvinceTurnout`.)
2. **Mantener las métricas reducidas (`Escaños`/`Mayoría`/`Provincias`/
   `Candidaturas`/`Primera fuerza`/`Código INE`) en CCAA y provincia:**
   descartada por decisión del usuario (2026-12-04) para ofrecer una paridad
   completa entre la ficha nacional y las fichas territoriales.
3. **Omitir `GROUP BY` en `SQL_COMMUNITY_TURNOUT` / `SQL_PROVINCE_TURNOUT`:**
   descartada porque un `SELECT SUM(...)` sin `GROUP BY` devuelve una fila con
   todos los campos `NULL` cuando no hay coincidencias; con `GROUP BY` el caso
   vacío devuelve `0` filas y se traduce limpiamente en `null` → `"—"`.
4. **Mantener `?ccaa=` incrustado en `/elecciones/[id]` o anidar provincia bajo
   `/ccaa/[ccaa]/provincia/[code]`:** descartadas en la primera enmienda por
   sobrecarga visual e incoherencia potencial de códigos INE; las rutas
   independientes `/elecciones/[id]/ccaa/[code]` y
   `/elecciones/[id]/provincia/[code]` mantienen URLs unívocas y breadcrumbs
   reales.
5. **Mantener el umbral `< 25` (half-donut) / `>= 25` (círculos) o la línea
   divisoria de mayoría sobre el donut en CCAA y provincia:** descartadas por
   decisión del usuario; todo ámbito subnacional usa donut completo limpio
   `360°` (solo el badge textual de mayoría en cabecera) y la línea de mayoría
   permanece únicamente en el hemiciclo nacional.

## Riesgos y notas de implementación

- **Rendimiento de `SUM(...)` sobre `gold.station_turnout`:** en las generales
  al Congreso hay ~60.000 filas por elección en `station_turnout` (una CCAA
  oscila entre ~100 y ~10.000 mesas; una provincia entre ~100 y ~7.000). Un
  escaneo filtrado por `election_id` sobre el índice único existente
  `uq_gold_station_turnout_grain (election_id, polling_station_id)` o por
  municipios se ejecuta en pocos milisegundos en PostgreSQL; se verificará el
  tiempo real en el smoke HTTP (T9).
- **Coherencia con `gold.election_summary`:** `station_turnout` incluye las
  mesas ordinarias y las 52 pseudo-mesas CERA provinciales (las mismas filas de
  `silver.turnout` que agrega `election_summary`), por lo que la suma de las 19
  CCAA o de las 52 provincias coincide con los totales nacionales.
- **Migración de `structure.test.ts` en T5:** al sustituir el array inline de
  8 métricas en `web/app/elecciones/[id]/page.tsx` por
  `buildTurnoutSummaryMetrics(election)`, `test-generator` verifica que las
  tres páginas invocan `buildTurnoutSummaryMetrics`, que CCAA y provincia
  consultan `getCommunityTurnout` y `getProvinceTurnout` y que
  `buildCommunitySummaryMetrics`/`buildProvinceSummaryMetrics` se retiran.
- **Extensiones `.ts` e `import type` y frontera BFF:** se mantienen intactas
  todas las reglas de `node --test` y cero SQL/`pg` fuera de `web/app/api/`.
