# Requisitos — `web_elections`

> Enmienda 2026-12-04: se elimina el gráfico de barras por decisión del usuario;
> los resultados nacionales se muestran solo como tabla.

Feature `id 23` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). Alcance: layout común fiel a la maqueta de Stitch (tokens de
color, tipografía `Inter`, sidebar en escritorio, cabecera con menú en móvil y
pie con atribución de fuentes) construido con componentes `shadcn/ui` y las
dependencias de gráficos propuestas para aprobación humana; índice `/elecciones`
con todas las elecciones de `gold.election_summary`; ficha `/elecciones/[id]`
con resumen, participación/abstención, hemiciclo de escaños desde
`gold.election_seat` (círculos concéntricos para `>= 25` escaños y half-donut
para `< 25`), tabla nacional a ancho completo ordenada por escaños y votos y
respuesta `404` ante `id` inválido o inexistente; BFF bajo
`web/app/api/` (listado, detalle y series con parámetros validados,
`Cache-Control: no-store` y errores `400`/`404`/`500` sin fugas); tests
herméticos con `node --test`; y documentación actualizada (`web/AGENTS.md`,
`docs/db/gold.md`, `.agents/conventions.md` y `web/README.md`).

Fuera de alcance: desglose territorial por comunidad autónoma y provincia
(feature 24 `web_election_territory`), tabla filtrable de encuestas (feature 25
`web_polls`), gráfico de tendencia de encuestas (feature 26 `web_poll_trend`),
vistas de municipio/mesa, mapa geográfico de provincias, comparativas
interanuales de variación de escaños/participación y cualquier cambio de esquema
de base de datos, migraciones Alembic o ERD (`docs/db/schema.drawio`).

## R1

El sistema MUST configurar en `web/app/layout.tsx` y `web/app/globals.css` la
tipografía `Inter` (vía `next/font/google` enlazada a `--font-sans`) y los
tokens de color del sistema de diseño de Stitch (`Institutional Democracy
System`, proyecto `732536898121434022`: `--primary: #00447c`,
`--primary-foreground: #ffffff`, `--primary-hover: #004e8f`, `--background` /
`--surface-dim: #f8fafc`, `--card` / `--surface: #ffffff`,
`--surface-container: #f1f5f9`, `--foreground: #0f172a`,
`--muted-foreground: #475569`, `--text-muted: #94a3b8`, `--border: #e2e8f0`,
`--border-subtle: #f1f5f9`, `--success: #10b981`, `--destructive: #ef4444` y
`--sidebar: #00447c`).

## R2

El sistema MUST renderizar en `web/app/layout.tsx` un layout común fiel a Stitch
con barra lateral fija en escritorio (`lg`), cabecera superior con cajón de
navegación móvil (`Sheet` de `shadcn/ui`) y un único elemento `<main>`,
ofreciendo enlaces de navegación únicamente a las rutas existentes `Inicio`
(`/`) y `Elecciones` (`/elecciones`).

## R3

El sistema MUST renderizar un pie de página común en `web/app/layout.tsx` que
atribuya los resultados electorales al portal infoelectoral del Ministerio del
Interior (`https://infoelectoral.interior.gob.es`) y los sondeos a Wikipedia
bajo licencia `CC BY-SA`, sin atribuir la web a la Junta Electoral Central.

## R4

El sistema MUST incorporar los componentes `shadcn/ui` `badge`, `table`,
`separator`, `sheet` y `chart` en `web/components/ui/` junto a las dependencias
de gráficos y primitivas aprobadas en [`design.md`](design.md) (`recharts` `^3`,
`react-is` `^19` y primitivas Radix `^1` de `shadcn/ui`), sin añadir otras
librerías de gráficos no aprobadas. `recharts` se mantiene justificado por el
hemiciclo half-donut (`< 25` escaños) y el donut.

## R5

WHEN se renderiza la portada (`/`), el sistema MUST ejecutarse como Server
Component `force-dynamic` sobre el servicio BFF dentro del `<main>` del layout
común, aplicando los tokens de Stitch e incluyendo enlaces directos a
`/elecciones` y, si existe última elección, a `/elecciones/[id]`.

## R6

WHEN el usuario solicita `/elecciones`, el sistema MUST consultar todas las
elecciones de `gold.election_summary` ordenadas por `election_date DESC,
election_id DESC` mediante `getElections()` en un Server Component
`force-dynamic`.

## R7

WHEN `/elecciones` renderiza elecciones cargadas, el sistema MUST mostrar para
cada una su tipo formateado (`formatElectionType`), su fecha en `es-ES`, su
nombre (con fallback al tipo formateado cuando `election_name` es `null`) y su
participación en `es-ES` con `tabular-nums` (con fallback `"—"` cuando
`turnout_pct` es `null`), enlazando cada entrada a `/elecciones/[id]`.

## R8

WHILE `gold.election_summary` no contiene filas, `/elecciones` MUST renderizar
un estado vacío informativo dentro de una tarjeta `shadcn/ui` sin lanzar error.

## R9

WHEN el usuario solicita `/elecciones/[id]` con un `id` entero positivo
existente, el sistema MUST leer en un Server Component `force-dynamic` el
resumen desde `gold.election_summary`, los resultados nacionales desde
`gold.result_by_area` (`level = 'national'`) y los escaños nacionales desde
`gold.election_seat` (`method = 'dhondt'`) a través del servicio BFF.

## R10

WHEN `/elecciones/[id]` renderiza una elección existente, el sistema MUST
mostrar las tarjetas de resumen y participación/abstención con `census`,
`voters`, `turnoutPct`, `abstention` (`max(0, census - voters)`),
`abstentionPct` (`100 - turnoutPct` redondeado a 2 decimales, o `"—"` si
`turnoutPct` es `null`), `validVotes`, `candidatureVotes`, `blankVotes` y
`nullVotes` formateados en `es-ES` con `tabular-nums`, sin agregar hechos
`silver`.

## R11

WHEN la suma nacional de escaños (`totalSeats`) en `gold.election_seat` para una
elección es mayor o igual a `25`, el sistema MUST renderizar el hemiciclo como
arcos semicirculares concéntricos de elementos `<circle>` SVG con exactamente
`totalSeats` puntos, línea discontinua de mayoría absoluta
(`floor(totalSeats / 2) + 1`), contador total central y leyenda de partidos con
`partyColor` (fallback `#94a3b8`).

## R12

WHEN la suma nacional de escaños (`totalSeats`) en `gold.election_seat` para una
elección está entre `1` y `24` (inclusive), el sistema MUST renderizar el
reparto de escaños como un gráfico half-donut semicircular (`180°` a `0°`) con
`ChartContainer` de `shadcn/ui` y `PieChart` de `recharts`, mostrando el total
de escaños, el umbral de mayoría absoluta y la leyenda de partidos con
`partyColor` (fallback `#94a3b8`).

## R13

WHILE `gold.election_seat` no devuelve filas para la elección y el método
consultados (`totalSeats === 0`), el componente del hemiciclo MUST mostrar un
estado vacío informativo sin errores ni divisiones por cero.

## R14

WHEN `gold.result_by_area` (`level = 'national'`) devuelve resultados para una
elección, `/elecciones/[id]` MUST mostrar **solo una tabla** de resultados
nacionales (`Table` de `shadcn/ui`) a ancho completo, situada debajo del
hemiciclo y de la ficha, con todas las candidaturas ordenadas por
`seats DESC, votes DESC, partyName ASC`, mostrando indicador de color (fallback
`#94a3b8`), nombre, escaños (`"—"` si `0`), votos y porcentaje en `es-ES`
(`"—"` si `pct` es `null`) con barra proporcional.

## R15

WHILE `gold.result_by_area` (`level = 'national'`) no devuelve filas para una
elección existente, `/elecciones/[id]` MUST mostrar un estado vacío informativo
en la sección de la tabla sin lanzar error.

## R16

IF se solicita `/elecciones/[id]` con un `id` que no es entero positivo o que no
existe en `gold.election_summary`, THEN el sistema MUST invocar `notFound()` de
Next.js para responder HTTP `404` renderizando `web/app/not-found.tsx` dentro
del layout común, sin consultar PostgreSQL cuando el `id` es sintácticamente
inválido.

## R17

El sistema MUST concentrar todas las consultas SQL (`SQL_LATEST_ELECTION`,
`SQL_ELECTIONS`, `SQL_ELECTION_BY_ID`, `SQL_NATIONAL_RESULTS` y
`SQL_NATIONAL_SEATS`) exclusivamente en `web/app/api/_lib/gold.ts` registradas
en `GOLD_SQL`, cada una como una única sentencia `SELECT` de solo lectura sobre
relaciones `gold.*` declaradas en `docs/db/gold.md`, sin consultar `silver` ni
`bronze`.

## R18

Las páginas, componentes y módulos fuera de `web/app/api/` MUST NOT importar
`pg`, contener sentencias SQL, referenciar `NEXT_PUBLIC_DATABASE_URL` ni
declarar Server Actions (`"use server"`).

## R19

WHEN se invoca `GET /api/gold/elections`, el sistema MUST responder HTTP `200`
con JSON `{ elections }` (cada `electionDate` serializada como fecha calendario
ISO `"YYYY-MM-DD"`, ordenadas por `election_date DESC, election_id DESC`) y
cabecera `Cache-Control: no-store`.

## R20

WHEN se invoca `GET /api/gold/elections/[id]` o
`GET /api/gold/elections/[id]/series` con un `id` existente y un parámetro
`method` válido (opcional, por defecto `"dhondt"`), el sistema MUST responder
HTTP `200` con cabecera `Cache-Control: no-store` y los payloads JSON tipados
`{ election, summary, results, totalSeats, method }` (detalle) y
`{ electionId, method, totalSeats, majorityThreshold, seatChartMode, seats,
turnout }` (series).

## R21

IF `GET /api/gold/elections/[id]` o `GET /api/gold/elections/[id]/series` recibe
un `id` rechazado por `parseElectionId` o un query param `method` rechazado por
`parseSeatMethod` (`^[a-z][a-z0-9_]{0,29}$`), THEN el sistema MUST responder
HTTP `400` con JSON `{ error: "invalid_election_id" }` o
`{ error: "invalid_method" }` y cabecera `Cache-Control: no-store` sin consultar
PostgreSQL.

## R22

IF `GET /api/gold/elections/[id]` o `GET /api/gold/elections/[id]/series` recibe
un `id` entero positivo ausente en `gold.election_summary`, THEN el sistema MUST
responder HTTP `404` con JSON `{ error: "election_not_found" }` y cabecera
`Cache-Control: no-store` sin consultar `gold.result_by_area` ni
`gold.election_seat`.

## R23

IF ocurre un error inesperado al atender `GET /api/gold/elections`,
`GET /api/gold/elections/[id]` o `GET /api/gold/elections/[id]/series`, THEN el
sistema MUST registrar el fallo en el logger de servidor sin filtrar
`DATABASE_URL` ni credenciales y responder HTTP `500` con JSON
`{ error: "internal" }` y cabecera `Cache-Control: no-store`.

## R24

El sistema MUST proveer suites herméticas ejecutables con `pnpm test`
(`node --test`, sin PostgreSQL) que verifiquen la estructura del layout, tokens
de Stitch, componentes `shadcn/ui`, dependencias aprobadas, frontera BFF,
contrato SQL de `gold.*`, validación de parámetros y respuestas
`200`/`400`/`404`/`500` con `Cache-Control: no-store`, formateo `es-ES` con
fallbacks nulos, y geometría/modos del hemiciclo (`circles`, `half-donut`,
`empty`), fusión de escaños y ordenación de resultados.

## R25

El sistema MUST actualizar en el mismo cambio `web/AGENTS.md` (diseño de Stitch
y tokens, componentes `shadcn/ui`, dependencias de gráficos aprobadas, rutas
`/elecciones` y `/elecciones/[id]`, nuevos endpoints y módulos `_lib`/`lib`),
`docs/db/gold.md` (consultas de `/elecciones` y `/elecciones/[id]` en `Contrato
gold ↔ front`), `.agents/conventions.md` (dependencias web aprobadas) y
`web/README.md` (rutas y estructura actualizadas).

## Correspondencia `acceptance ↔ R<n>`

| # | Criterio en `feature_list.json` (id 23) | Requisitos |
| --- | --- | --- |
| 1 | «layout común fiel a la maqueta de Stitch (tokens de color, tipografía Inter, sidebar/cabecera y pie) con componentes shadcn/ui y las dependencias de gráficos aprobadas» | R1, R2, R3, R4, R5 |
| 2 | «/elecciones lista todas las elecciones de gold.election_summary por fecha descendente (tipo, fecha, nombre y participación) y cada una enlaza a /elecciones/[id]» | R6, R7, R8 |
| 3 | «/elecciones/[id] muestra la ficha de Stitch: resumen, participación/abstención, hemiciclo de escaños desde gold.election_seat (círculos; half-donut si hay menos de 25 escaños) y tabla de resultados nacionales a ancho completo debajo; id inexistente responde 404» | R9, R10, R11, R12, R13, R14, R15, R16 |
| 4 | «BFF en app/api/: listado, detalle y series con parámetros validados; ningún componente importa pg ni contiene SQL» | R17, R18, R19, R20, R21, R22, R23 |
| 5 | «tests herméticos de estructura/BFF y docs al día (web/AGENTS.md y contrato en docs/db/gold.md)» | R24, R25 |

## Nota de verificación

- **R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R13, R14, R15, R16, R18**:
  verificados herméticamente en `web/tests/structure.test.ts` (fuente `Inter`,
  tokens hex de Stitch en `globals.css`, sidebar/cabecera/drawer móvil/`<main>`/
  footer de atribución, dependencias aprobadas y componentes `shadcn/ui`,
  páginas `force-dynamic` sin `"use client"`, llamadas al BFF y a `notFound()`,
  estados vacíos y ausencia total de SQL/`pg`/`NEXT_PUBLIC_DATABASE_URL`/
  `"use server"` fuera de `web/app/api/`). Dado que `node --test` (type
  stripping nativo) no transforma JSX (`.tsx`), el render HTML real y los
  códigos HTTP `200`/`404` se verifican además mediante `pnpm build` (sin BD) y
  el smoke HTTP de `pnpm dev` contra Postgres local registrado en
  `progress/impl_web_elections.md` (estrategia aprobada en `web/AGENTS.md`).
- **R7, R10, R24 (formateo `es-ES` y fallbacks nulos)**: verificados
  herméticamente en `web/tests/format.test.ts` (`PARTY_FALLBACK_COLOR`,
  `formatInteger`, `formatPercent`, `toIsoDateString`, `formatDate`,
  `formatElectionType`).
- **R10, R11, R12, R13, R14, R24 (hemiciclo, umbral `< 25`, mayoría, fusión y
  ordenación)**: verificados herméticamente en `web/tests/hemicycle.test.ts`
  (`selectSeatChartMode`, `computeMajorityThreshold`, `buildHemicycleDots`,
  `mergeNationalResultsWithSeats`, `splitSeatlessParties`,
  `computeTurnoutBreakdown`).
- **R17**: verificado herméticamente en `web/tests/gold_contract.test.ts`
  (único `SELECT` de solo lectura por entrada de `GOLD_SQL`, solo relaciones
  `gold.*` del contrato `docs/db/gold.md`, filtros/orden esperados) y en vivo
  por `web/tests/gold_live.test.ts` (con `t.skip` si no hay `DATABASE_URL` o
  Postgres).
- **R19, R20, R21, R22, R23**: verificados herméticamente en
  `web/tests/bff.test.ts` (exports `GET`/`force-dynamic`/`no-store` y cero
  SQL/`pg` en los 5 Route Handlers, `400` directo sin BD en rutas dinámicas,
  `parseElectionId`/`parseSeatMethod`, y handlers inyectables de
  `web/app/api/_lib/elections.ts` cubriendo `200`, `400`, `404`, `500` sin fugas
  y `Cache-Control: no-store`).
- **R25**: verificado herméticamente en `web/tests/docs.test.ts` sobre
  `web/AGENTS.md`, `docs/db/gold.md`, `.agents/conventions.md` y `web/README.md`.
