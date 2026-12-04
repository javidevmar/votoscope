# Diseño — `web_elections`

Feature `id 23` de [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). Construye el layout común fiel a la maqueta de Stitch
(`projectId` `732536898121434022`), el índice `/elecciones`, la ficha nacional
`/elecciones/[id]` (resumen, participación/abstención, hemiciclo de escaños
desde `gold.election_seat` con círculos o half-donut si hay `< 25`, barras
horizontales y tabla ordenada por escaños y votos, más 404), los servicios y
Route Handlers del BFF bajo `web/app/api/` (listado, detalle y series), los
tests herméticos (`node --test`) y la actualización documental.

No introduce cambios en el modelo de datos, `models.py`, migraciones Alembic ni
`docs/db/schema.drawio`: consume las relaciones ya existentes
`gold.election_summary`, `gold.result_by_area` y `gold.election_seat` mediante
el rol de solo lectura `votoscope_web`.

## Slice

- **Entry point:** Navegación en navegador a `/` (con enlaces a `/elecciones` y
  `/elecciones/[id]`), `/elecciones` y `/elecciones/[id]`, más los endpoints BFF
  `GET /api/gold/elections`, `GET /api/gold/elections/[id]` y
  `GET /api/gold/elections/[id]/series`.
- **Layers:** Layout raíz y navegación de Stitch (`app/layout.tsx`,
  `app/globals.css`, `components/app-shell.tsx`, `components/site-nav.tsx`) →
  páginas Server Component `force-dynamic` (`app/page.tsx`,
  `app/elecciones/page.tsx`, `app/elecciones/[id]/page.tsx`,
  `app/not-found.tsx`) y visualización (`components/seat-hemicycle.tsx`,
  `components/national-results-chart.tsx`,
  `components/national-results-table.tsx`, `lib/hemicycle.ts`, `lib/format.ts`)
  → BFF en `web/app/api/` (`_lib/params.ts`, `_lib/gold.ts`, `_lib/elections.ts`
  y Route Handlers `gold/elections/route.ts`, `gold/elections/[id]/route.ts`,
  `gold/elections/[id]/series/route.ts`) → relaciones `gold` de solo lectura en
  PostgreSQL (`gold.election_summary`, `gold.result_by_area`,
  `gold.election_seat` vía `votoscope_web`).
- **Demo:**
  ```sh
  cd web
  pnpm test
  pnpm lint
  pnpm build
  pnpm dev &
  # Esperar a http://localhost:3000 y verificar contra Postgres local:
  curl -sf http://localhost:3000/ | grep -q "/elecciones"
  curl -sf http://localhost:3000/elecciones | grep -q "/elecciones/"
  curl -sf http://localhost:3000/api/gold/elections
  # Sustituir <id_2023> por el electionId de 2023-07-23 devuelto arriba:
  curl -sf http://localhost:3000/elecciones/<id_2023> | grep -q "350"
  curl -sf http://localhost:3000/api/gold/elections/<id_2023>
  curl -sf http://localhost:3000/api/gold/elections/<id_2023>/series
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/gold/elections/abc            # 400
  curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/gold/elections/<id_2023>/series?method=BAD!"  # 400
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/gold/elections/999999999      # 404
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/elecciones/999999999              # 404
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/elecciones/abc                    # 404
  ```
- **Enabler:** `no`. Es un incremento vertical completo y demostrable de extremo
  a extremo (navegador → páginas/componentes de Stitch → BFF → `gold` en
  PostgreSQL) sobre el que se apila la feature 24 (`web_election_territory`).

## Línea base observada (2026-12-04)

- **Frontend (`web/`):** Next.js `16.4.3`, React `19.3.0`, TypeScript `^5`
  estricto (`allowImportingTsExtensions: true`), Tailwind CSS `^4`, pnpm
  `10.28.0`, Node `>=24`. Componentes `shadcn/ui` ya presentes (`components.json`
  estilo `new-york` + CSS variables): `button.tsx` y `card.tsx`.
- **BFF existente (`web/app/api/`):**
  - `_lib/db.ts` (`getPool`, `queryRows`),
  - `_lib/params.ts` (`parseElectionId`),
  - `_lib/gold.ts` (`SQL_LATEST_ELECTION`, `SQL_NATIONAL_RESULTS`, `GOLD_SQL`,
    `getLatestElection`, `getNationalResults`),
  - `gold/latest-election/route.ts` y `gold/national-results/route.ts`.
- **Layout actual:** `web/app/layout.tsx` carga `Geist` y renderiza
  `<body>{children}</body>` sin sidebar, cabecera ni pie; `web/app/globals.css`
  tiene la paleta neutra por defecto de `shadcn init`.
- **Relaciones `gold` disponibles (tras PR #26, feature 22):**
  - `gold.election_summary` (matview, índice único `uq_gold_election_summary_election_id`),
  - `gold.result_by_area` (matview, índice único `uq_gold_result_by_area_grain`
    con `NULLS NOT DISTINCT`),
  - `gold.election_seat` (tabla calculada, índice
    `ix_gold_election_seat_election_method_party` sobre `(election_id, method,
    party_id)`, `CHECK (seats > 0)`, `GRANT SELECT` a `votoscope_web`).
- **Diseño canónico verificado vía MCP `stitch` (`projectId: 732536898121434022`):**
  Se consultaron `list_design_systems`, `list_screens` y `download_file` sobre
  el design system **`Institutional Democracy System`** y las pantallas
  `Generales · Nacional (Desktop/Mobile)`, `Generales · Provincia de Madrid`,
  `Generales · Comunidad de Madrid`, `Autonómicas · Comunidad de Madrid` (135
  escaños) y `Municipales · Las Rozas` (25 concejales). Todos los tokens y
  geometrías de este spec proceden directamente de esa lectura.

## Sistema de diseño (Stitch) y aprobación de dependencias

### Tokens de color y tipografía extraídos de Stitch (`732536898121434022`)

| Token Stitch | Hex | Variable CSS en `web/app/globals.css` | Uso |
| --- | --- | --- | --- |
| `primary` | `#00447c` | `--primary`, `--sidebar`, `--ring` | Sidebar, acentos de marca, cifras destacadas de participación y escaños |
| `on-primary` | `#ffffff` | `--primary-foreground`, `--sidebar-foreground` | Texto e iconos sobre `--primary` |
| `primary-hover` | `#004e8f` | `--primary-hover` | Hover de enlaces y acciones primarias |
| `surface-dim` | `#f8fafc` | `--background`, `--surface-dim` | Fondo del lienzo principal y cabeceras de tabla |
| `surface` | `#ffffff` | `--card`, `--popover`, `--surface` | Superficie de tarjetas, cabecera móvil y pie |
| `surface-container` | `#f1f5f9` | `--secondary`, `--muted`, `--accent`, `--surface-container` | Fondos de barras de progreso, chips secundarios y estados hover |
| `text-primary` / `on-surface` | `#0f172a` | `--foreground`, `--card-foreground`, `--secondary-foreground`, `--accent-foreground` | Titulares y texto principal |
| `text-secondary` | `#475569` | `--muted-foreground` | Subtítulos, etiquetas secundarias, encabezados de tabla |
| `text-muted` | `#94a3b8` | `--text-muted` | Iconos atenuados, línea de mayoría del hemiciclo y `PARTY_FALLBACK_COLOR` |
| `border` / `outline` | `#e2e8f0` | `--border`, `--input` | Bordes de tarjetas, divisores de cabecera/pie y tablas |
| `border-subtle` | `#f1f5f9` | `--border-subtle` | Separadores internos suaves de filas y tarjetas |
| `success` | `#10b981` | `--success` | Indicador de escrutinio/estado positivo |
| `error` | `#ef4444` | `--destructive` | Errores de estado y acciones destructivas |
| `accent` (marca) | `#ef1c27` | `--brand-accent` | Acento editorial de Stitch (separado de `--accent` de shadcn para no teñir hovers neutros) |

- **Tipografía:** `Inter` (`weights` `400`, `500`, `600`, `700`, subset `latin`)
  cargada mediante `next/font/google` con `variable: "--font-sans"`, expuesta en
  `@theme inline` como `--font-sans: var(--font-sans), "Inter", sans-serif`.
  Todas las cifras (votos, porcentajes, escaños, censo, participación y
  abstención) usan la utilidad `tabular-nums`.
- **Radios y elevación:** `--radius: 0.75rem` (`12px`), tarjetas principales con
  `rounded-xl border bg-card shadow-sm`, pills y puntos de color con
  `rounded-full`.
- **Iconografía:** `lucide-react` (ya aprobada en feature 16, SSR sin CDN
  externo) en lugar de Material Symbols CDN de la maqueta estática de Stitch.
- **Colores de partido:** siempre leídos de `gold.result_by_area.party_color`
  (curados en `party_catalog.toml`); nunca hardcodeados por siglas en `web/`.
  Cuando `party_color` sea `null`, se aplica `PARTY_FALLBACK_COLOR = "#94a3b8"`.

### Componentes `shadcn/ui` a añadir

Además de `button` y `card` ya instalados, se añaden vía
`pnpm dlx shadcn@latest add badge table separator sheet chart`:

- `web/components/ui/badge.tsx` — badges de tipo de elección, mayoría absoluta y
  escrutinio.
- `web/components/ui/table.tsx` — tabla nacional de resultados en
  `/elecciones/[id]` y tabla/índice en `/elecciones`.
- `web/components/ui/separator.tsx` — divisores semánticos en cabecera/secciones.
- `web/components/ui/sheet.tsx` — cajón lateral accesible para el botón de menú
  de la cabecera móvil de Stitch.
- `web/components/ui/chart.tsx` — `ChartContainer`, `ChartTooltip`,
  `ChartTooltipContent` y `ChartConfig` de `shadcn/ui` Charts.

### Dependencias nuevas propuestas (sujetas a aprobación humana en el gate del spec)

| Tipo | Paquete | Versión mayor exacta | Justificación |
| --- | --- | --- | --- |
| runtime | `recharts` | `^3` (`3.x`, ej. `3.8.x`–`3.11.x`) | Dependencia oficial de `shadcn/ui` `chart` (registro Tailwind v4), compatible nativamente con React 19 (`peerDependencies: react ^19`). Renderiza el gráfico de barras horizontales de resultados nacionales y el half-donut semicircular (`< 25` escaños) con tooltips accesibles y contenedor responsive, reutilizable en feature 24. |
| runtime | `react-is` | `^19` (`19.x`, ej. `19.3.x`) | Peer dependency obligatoria de `recharts` v3 (`"react-is": "^19.0.0"`). Necesaria explícitamente en `dependencies` por el `node_modules` estricto de `pnpm` (sin dependencias fantasma) junto a React `19.3.0`. |
| runtime | `radix-ui` `^1` **o** `@radix-ui/react-dialog` `^1` + `@radix-ui/react-separator` `^1` | `^1` | Primitivas instaladas por `pnpm dlx shadcn@latest add badge separator sheet` (ya autorizadas de forma genérica en `.agents/conventions.md` como primitivas de `shadcn/ui`; se explicitan aquí para transparencia del gate). |

No se instala ningún framework de tests ni librerías adicionales de gráficos
(`d3`, `chart.js`, `echarts`, `victory`, `nivo`, etc.).

## Files

| Acción | Ruta exacta | Qué cambia |
| --- | --- | --- |
| modificar | `web/package.json` · `web/pnpm-lock.yaml` | Añadir dependencias aprobadas (`recharts` `^3`, `react-is` `^19` y primitivas Radix `^1` de `shadcn/ui`). |
| crear | `web/components/ui/badge.tsx` · `table.tsx` · `separator.tsx` · `sheet.tsx` · `chart.tsx` | Componentes `shadcn/ui` añadidos con `pnpm dlx shadcn@latest add`. |
| modificar | `web/app/globals.css` | Aplicar tokens de color y superficie de Stitch (`Institutional Democracy System`) manteniendo variables de `shadcn/ui` y `@theme inline`. |
| crear | `web/lib/format.ts` | Utilidades puras de formato `es-ES` sin `"use client"`, SQL ni `pg`: `PARTY_FALLBACK_COLOR`, `formatInteger`, `formatPercent`, `toIsoDateString`, `formatDate`, `formatElectionType`. |
| crear | `web/lib/hemicycle.ts` | Lógica pura sin `"use client"`, SQL ni `pg`: umbral `HEMICYCLE_DOT_THRESHOLD = 25`, `selectSeatChartMode`, `computeMajorityThreshold`, `computeMajorityGuide(totalSeats)` (ángulo radial de la línea discontinua de mayoría, justo tras el escaño `floor(totalSeats/2)+1`; `null` con `0` escaños), `buildHemicycleDots`, `mergeNationalResultsWithSeats`, `selectVoteBarParties`, `computeTurnoutBreakdown`. |
| modificar | `web/app/api/_lib/params.ts` | Mantener `parseElectionId` y añadir `parseSeatMethod(raw: string | null): string`. |
| modificar | `web/app/api/_lib/gold.ts` | Añadir `DEFAULT_SEAT_METHOD`, `SQL_ELECTIONS`, `SQL_ELECTION_BY_ID`, `SQL_NATIONAL_SEATS`, registrar en `GOLD_SQL`, extraer `mapElectionRow`, añadir `NationalSeat`, `getElections()`, `getElectionById(electionId)` y `getNationalSeats(electionId, method?)`. |
| crear | `web/app/api/_lib/elections.ts` | Tipos DTO JSON, serialización de fecha ISO `"YYYY-MM-DD"`, `NO_STORE_HEADERS` y handlers inyectables `handleListElections`, `handleGetElectionDetail`, `handleGetElectionSeries` con validación, `400`/`404`/`500`, `Cache-Control: no-store` y logging seguro. |
| crear | `web/app/api/gold/elections/route.ts` | Route Handler `GET /api/gold/elections` (`force-dynamic`, delega en `handleListElections`). |
| crear | `web/app/api/gold/elections/[id]/route.ts` | Route Handler `GET /api/gold/elections/[id]` (`force-dynamic`, `await context.params`, lee `?method`, delega en `handleGetElectionDetail`). |
| crear | `web/app/api/gold/elections/[id]/series/route.ts` | Route Handler `GET /api/gold/elections/[id]/series` (`force-dynamic`, `await context.params`, lee `?method`, delega en `handleGetElectionSeries`). |
| crear | `web/components/site-nav.tsx` | Client Component (`"use client"`): `NAV_ITEMS` (`Inicio` `/`, `Elecciones` `/elecciones`), navegación lateral con estado activo (`usePathname`) y cajón móvil con `Sheet`. |
| crear | `web/components/app-shell.tsx` | Server Component: sidebar azul `#00447c` en escritorio (`272px`), cabecera móvil sticky, único `<main>` (`max-w-[1280px]`) y pie con atribución a infoelectoral (`infoelectoral.interior.gob.es`) y Wikipedia (`CC BY-SA`). |
| crear | `web/components/seat-hemicycle.tsx` | Client Component (`"use client"`): tarjeta de hemiciclo — SVG `<circle>` concéntricos si `>= 25`, `ChartContainer` + Recharts `PieChart` half-donut (`180° → 0°`) si `1..24`, estado vacío si `0`, línea discontinua de mayoría sobre el arco (trazo `var(--text-muted)`, `strokeDasharray="5 5"`) en el ángulo radial de `computeMajorityGuide` con el umbral `floor(totalSeats/2)+1` reflejado en el badge, contador total central y chips de leyenda. |
| crear | `web/components/national-results-chart.tsx` | Client Component (`"use client"`): tarjeta de gráfico de barras horizontales con `ChartContainer` + Recharts `BarChart` (`layout="vertical"`), colores de partido y tooltip `es-ES`, más estado vacío. |
| crear | `web/components/national-results-table.tsx` | Server Component: tarjeta de tabla completa con `Table` de `shadcn/ui`, ordenada por `seats DESC, votes DESC, partyName ASC`, color dot, escaños (`"—"` si `0`), votos, `%` + barra proporcional y estado vacío. |
| modificar | `web/app/layout.tsx` | Cambiar fuente `Geist` por `Inter`, montar `AppShell` envolviendo `{children}`. |
| modificar | `web/app/page.tsx` | Adaptar portada al `<main>` del layout común con tokens de Stitch, enlaces a `/elecciones` y `/elecciones/[id]` de la última elección, y reutilizar `NationalResultsTable` y `lib/format.ts`. |
| crear | `web/app/elecciones/page.tsx` | Server Component `force-dynamic`: listado completo de `gold.election_summary` por fecha descendente (tipo, fecha, nombre, participación, enlace a `/elecciones/[id]`) y estado vacío. |
| crear | `web/app/elecciones/[id]/page.tsx` | Server Component `force-dynamic`: valida `id` con `parseElectionId`, carga resumen + resultados nacionales + escaños (`dhondt`), responde `notFound()` si inválido/inexistente y renderiza la ficha completa de Stitch. |
| crear | `web/app/not-found.tsx` | Página `404` estilizada con Stitch dentro del layout común con enlaces a `/elecciones` y `/`. |
| modificar | `web/AGENTS.md` | Documentar tokens/Inter de Stitch, componentes `shadcn/ui`, `recharts`/`react-is`, rutas `/elecciones` y `/elecciones/[id]`, nuevos servicios/Route Handlers BFF y módulos `lib/`. |
| modificar | `docs/db/gold.md` | Añadir `/elecciones` y `/elecciones/[id]` (incluyendo consumo de `election_seat`) a `Contrato gold ↔ front`. |
| modificar | `.agents/conventions.md` | Añadir `recharts` y `react-is` a la lista de dependencias web aprobadas. |
| modificar | `web/README.md` | Actualizar estructura y rutas (`/elecciones`, `/elecciones/[id]`, `/api/gold/elections/*`). |
| crear / modificar (`test-generator`) | `web/tests/structure.test.ts` · `bff.test.ts` · `gold_contract.test.ts` · `format.test.ts` · `hemicycle.test.ts` · `gold_live.test.ts` · `docs.test.ts` | Cobertura hermética y live para R1–R25. |

**Sin cambios:** `ingestor/` (ni modelos, ni migraciones, ni `gold.py`),
`docs/db/schema.drawio`, `web/app/api/_lib/db.ts`,
`web/app/api/gold/latest-election/route.ts`,
`web/app/api/gold/national-results/route.ts`.

## Nuevas firmas y contratos

### `web/app/api/_lib/params.ts`

```ts
export function parseElectionId(raw: string | null): number; // existente; RangeError si no es entero > 0

/** Valida `method`: si es null devuelve "dhondt"; exige /^[a-z][a-z0-9_]{0,29}$/ o lanza RangeError. */
export function parseSeatMethod(raw: string | null): string;
```

### `web/app/api/_lib/gold.ts`

```ts
export const DEFAULT_SEAT_METHOD = "dhondt";

export const SQL_ELECTIONS = `
  SELECT election_id, election_type, election_date, election_name,
         census, null_votes, blank_votes, candidature_votes, valid_votes,
         voters, turnout_pct
  FROM gold.election_summary
  ORDER BY election_date DESC, election_id DESC`;

export const SQL_ELECTION_BY_ID = `
  SELECT election_id, election_type, election_date, election_name,
         census, null_votes, blank_votes, candidature_votes, valid_votes,
         voters, turnout_pct
  FROM gold.election_summary
  WHERE election_id = $1`;

export const SQL_NATIONAL_SEATS = `
  SELECT party_id, SUM(seats) AS seats
  FROM gold.election_seat
  WHERE election_id = $1 AND method = $2
  GROUP BY party_id
  ORDER BY seats DESC, party_id ASC`;

export const GOLD_SQL: Readonly<Record<string, string>> = Object.freeze({
  latest_election: SQL_LATEST_ELECTION,
  elections: SQL_ELECTIONS,
  election_by_id: SQL_ELECTION_BY_ID,
  national_results: SQL_NATIONAL_RESULTS,
  national_seats: SQL_NATIONAL_SEATS,
});

export type NationalSeat = {
  partyId: number;
  seats: number;
};

export async function getElections(): Promise<ElectionSummary[]>;
export async function getElectionById(electionId: number): Promise<ElectionSummary | null>;
export async function getNationalSeats(
  electionId: number,
  method?: string,
): Promise<NationalSeat[]>;
```

Nota de tipos de `pg`: en PostgreSQL `SUM(integer)` devuelve `bigint`, que `pg`
entrega como `string`; `getNationalSeats` aplica `toNumber(row.seats)` para
exponer siempre `number` finito.

### `web/app/api/_lib/elections.ts` y contratos JSON del BFF

```ts
export const NO_STORE_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "Cache-Control": "no-store",
});

export type ElectionSummaryDto = {
  electionId: number;
  electionType: string;
  electionDate: string; // calendario ISO "YYYY-MM-DD" sin deriva de zona horaria
  electionName: string | null;
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

export type TurnoutBreakdownDto = {
  census: number;
  voters: number;
  abstention: number;
  turnoutPct: number | null;
  abstentionPct: number | null;
  validVotes: number;
  candidatureVotes: number;
  blankVotes: number;
  nullVotes: number;
};

export type NationalPartyStandingDto = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
  seats: number;
};

export type ElectionsListResponse = {
  elections: ElectionSummaryDto[];
};

export type ElectionDetailResponse = {
  election: ElectionSummaryDto;
  summary: TurnoutBreakdownDto;
  results: NationalPartyStandingDto[];
  totalSeats: number;
  method: string;
};

export type ElectionSeriesResponse = {
  electionId: number;
  method: string;
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: SeatChartMode; // "empty" | "half-donut" | "circles"
  seats: NationalPartyStandingDto[]; // partidos con seats > 0
  voteBars: NationalPartyStandingDto[]; // principales candidaturas para barras
  turnout: TurnoutBreakdownDto;
};

export type ElectionsReader = {
  getElections: () => Promise<ElectionSummary[]>;
  getElectionById: (electionId: number) => Promise<ElectionSummary | null>;
  getNationalResults: (electionId: number) => Promise<NationalResult[]>;
  getNationalSeats: (electionId: number, method: string) => Promise<NationalSeat[]>;
};

export async function handleListElections(
  reader: Pick<ElectionsReader, "getElections">,
  log?: Pick<Logger, "error">,
): Promise<Response>;

export async function handleGetElectionDetail(
  rawId: string | null | undefined,
  rawMethod: string | null,
  reader: Pick<ElectionsReader, "getElectionById" | "getNationalResults" | "getNationalSeats">,
  log?: Pick<Logger, "error">,
): Promise<Response>;

export async function handleGetElectionSeries(
  rawId: string | null | undefined,
  rawMethod: string | null,
  reader: Pick<ElectionsReader, "getElectionById" | "getNationalResults" | "getNationalSeats">,
  log?: Pick<Logger, "error">,
): Promise<Response>;
```

#### Matriz HTTP del BFF

| Endpoint | Caso | Estado | Payload | Cabeceras |
| --- | --- | --- | --- | --- |
| `GET /api/gold/elections` | Éxito (o lista vacía) | `200` | `{ elections }` | `Cache-Control: no-store` |
| `GET /api/gold/elections/[id]` | Éxito (`?method` opcional) | `200` | `{ election, summary, results, totalSeats, method }` | `Cache-Control: no-store` |
| `GET /api/gold/elections/[id]/series` | Éxito (`?method` opcional) | `200` | `{ electionId, method, totalSeats, majorityThreshold, seatChartMode, seats, voteBars, turnout }` | `Cache-Control: no-store` |
| `…/elections/[id]` y `…/series` | `id` no numérico / `<= 0` | `400` | `{ error: "invalid_election_id" }` | `Cache-Control: no-store` |
| `…/elections/[id]` y `…/series` | `method` fuera de regex | `400` | `{ error: "invalid_method" }` | `Cache-Control: no-store` |
| `…/elections/[id]` y `…/series` | `id` válido ausente en `gold` | `404` | `{ error: "election_not_found" }` | `Cache-Control: no-store` |
| Cualquiera de los tres | Error inesperado / BD | `500` | `{ error: "internal" }` | `Cache-Control: no-store` |

### `web/lib/format.ts`

```ts
export const PARTY_FALLBACK_COLOR = "#94a3b8";

export function formatInteger(value: number): string;
export function formatPercent(value: number | null): string;       // "70,40 %" | "—"
export function toIsoDateString(value: Date | string): string;     // "YYYY-MM-DD"
export function formatDate(value: Date | string): string;          // "23 de julio de 2023"
export function formatElectionType(electionType: string): string;  // "congress" -> "Congreso", fallback crudo
```

### `web/lib/hemicycle.ts`

```ts
export const HEMICYCLE_DOT_THRESHOLD = 25;
export const HEMICYCLE_VIEWBOX = Object.freeze({
  width: 520,
  height: 280,
  cx: 260,
  cy: 260,
});

export type SeatChartMode = "empty" | "half-donut" | "circles";

export type HemicycleDot = {
  cx: number;
  cy: number;
  r: number;
  partyId: number;
  partySlug: string;
  partyName: string;
  color: string;
};

export type HemicycleLayout = {
  mode: SeatChartMode;
  totalSeats: number;
  majorityThreshold: number | null;
  dots: HemicycleDot[];
};

export function selectSeatChartMode(totalSeats: number): SeatChartMode;
export function computeMajorityThreshold(totalSeats: number): number | null;
export function buildHemicycleDots(parties: readonly NationalPartyStandingDto[]): HemicycleLayout;
export function mergeNationalResultsWithSeats(
  results: readonly NationalResult[],
  seatRows: readonly NationalSeat[],
): NationalPartyStandingDto[];
export function selectVoteBarParties(
  standings: readonly NationalPartyStandingDto[],
  maxWithoutSeats?: number,
): NationalPartyStandingDto[];
export function computeTurnoutBreakdown(summary: {
  census: number;
  voters: number;
  turnoutPct: number | null;
  validVotes: number;
  candidatureVotes: number;
  blankVotes: number;
  nullVotes: number;
}): TurnoutBreakdownDto;
```

### Excepciones y manejo de errores

- No se crean clases de excepción nuevas: se reutiliza `RangeError` de
  `parseElectionId` y `parseSeatMethod`.
- En el BFF (`_lib/elections.ts`), `RangeError` en `id` → `400
  { error: "invalid_election_id" }`, `RangeError` en `method` → `400
  { error: "invalid_method" }`, `election === null` → `404
  { error: "election_not_found" }`, y cualquier otro error → `log.error(...)`
  (solo mensaje, nunca URL ni credenciales) + `500 { error: "internal" }`.
- En `web/app/elecciones/[id]/page.tsx`, tanto `RangeError` de
  `parseElectionId` como `election === null` disparan `notFound()` de
  `next/navigation` (HTTP `404` renderizando `web/app/not-found.tsx`).

## Modelo de datos y contrato `docs/db/gold.md`

No cambia ninguna tabla, vista, vista materializada, índice, migración ni el ERD
(`docs/db/schema.drawio`). Se actualizan las filas del contrato pantalla ↔ vista
en [`docs/db/gold.md`](../../docs/db/gold.md):

| Pantalla | Vista(s) | Filtro / orden |
| --- | --- | --- |
| Resultados — índice (`/elecciones`) | `election_summary` | `order by election_date desc, election_id desc` (BFF `GET /api/gold/elections`) |
| Resultados — detalle nacional (`/elecciones/[id]`) | `election_summary` + `result_by_area` + `election_seat` | `election_id = $1` (`election_summary`), `election_id = $1 and level = 'national'` (`result_by_area`), `election_id = $1 and method = $2` (`'dhondt'` por defecto, `sum(seats)` por `party_id` en `election_seat`; BFF `GET /api/gold/elections/[id]` y `GET /api/gold/elections/[id]/series`) |

## Decisiones técnicas

### D1 — Server Components `force-dynamic` y separación servicio vs Route Handler

- Todas las páginas con datos (`/`, `/elecciones`, `/elecciones/[id]`) declaran
  `export const dynamic = "force-dynamic"` y llaman directamente a las funciones
  de `web/app/api/_lib/gold.ts` en servidor (sin *self-fetch* HTTP), de forma
  que `pnpm build` no exige PostgreSQL y los datos reflejan cada `refresh-gold`.
- Los Route Handlers (`web/app/api/gold/elections*/route.ts`) solo exportan
  `dynamic` y `GET` (cumpliendo la restricción de exports de Next.js App Router)
  y delegan en las funciones puras e inyectables de
  `web/app/api/_lib/elections.ts`. Esto permite testear herméticamente en
  `web/tests/bff.test.ts` los estados `200`, `400`, `404`, `500` y la cabecera
  `Cache-Control: no-store` sin PostgreSQL.
- `SQL_NATIONAL_SEATS` se mantiene como una consulta `SELECT` independiente
  sobre `gold.election_seat` (`WHERE election_id = $1 AND method = $2 GROUP BY
  party_id`), fiel al contrato de `docs/db/gold.md` y al índice
  `ix_gold_election_seat_election_method_party`, y compatible con el test de
  contrato `gold_contract.test.ts` (un único `SELECT`, sin subconsultas ni CTEs).
  El detalle carga `getNationalResults` y `getNationalSeats` en paralelo con
  `Promise.all` y los fusiona con `mergeNationalResultsWithSeats()`.

### D2 — Geometría del hemiciclo (`>= 25` círculos, `< 25` half-donut, `0` vacío)

- `HEMICYCLE_DOT_THRESHOLD = 25`, derivado directamente de las pantallas de
  Stitch (`Generales · Nacional` 350, `Autonómicas · Madrid` 135 y `Municipales
  · Las Rozas` 25 usan círculos concéntricos; ámbitos `< 25` usan half-donut).
- Para `totalSeats === 350`, `buildHemicycleDots()` usa los parámetros exactos
  de Stitch: `viewBox="0 0 520 280"`, centro `(260, 260)`, 8 arcos
  `rowRadii = [115, 132, 149, 166, 183, 200, 217, 234]`,
  `rowCounts = [28, 33, 38, 43, 47, 51, 54, 56]` y `r = 5.2`.
- Para cualquier otro `totalSeats >= 25` (incluyendo `25` o circunscripciones de
  la feature 24 como Madrid `37` o Barcelona `32`), calcula entre 2 y 8 filas
  concéntricas repartiendo `totalSeats` proporcionalmente al radio mediante
  resto mayor (`sum(rowCounts) === totalSeats`), ordena las coordenadas de
  izquierda a derecha por ángulo descendente (`π → 0`, desempate por radio
  ascendente) y calcula un radio `r` sin solapamiento.
- En modo `circles`, la mayoría absoluta se marca con una `<line>` discontinua
  (`var(--text-muted)`, `strokeDasharray="5 5"`, `strokeWidth={2}`) trazada
  sobre el arco en el ángulo radial `computeMajorityGuide(totalSeats)` —el punto
  medio entre el escaño `floor(totalSeats/2)+1` y el siguiente— desde el radio
  `104` hasta `245`, con el número del umbral visible en el badge «Mayoría
  absoluta»; el badge muestra el umbral en ambos modos (`circles` y
  `half-donut`).
- Para `1 <= totalSeats < 25`, `<SeatHemicycle />` renderiza un `PieChart` /
  `Pie` de `recharts` dentro de `ChartContainer` con `startAngle={180}`,
  `endAngle={0}`, `innerRadius="58%"`, `outerRadius="92%"` y `paddingAngle={2}`.
- Para `totalSeats === 0`, muestra un mensaje de estado vacío claro.
- **Orden de partidos en el hemiciclo y tabla:** orden determinista por datos
  **`seats DESC, votes DESC, partyName ASC`** (desempate final `partyId ASC`),
  sin codificar espectros ideológicos manuales.

### D3 — Barras horizontales, tabla nacional y complemento de abstención

- **Gráfico de barras horizontales (`<NationalResultsBarChart />`):**
  `ChartContainer` + `BarChart` (`layout="vertical"`) de `recharts` con `Cell`
  coloreada por `partyColor ?? PARTY_FALLBACK_COLOR` y `ChartTooltip`.
  `selectVoteBarParties()` selecciona todas las candidaturas con `seats > 0`
  (en 2023: 11 candidaturas) o, si la elección no tiene escaños cargados, las
  `10` primeras por `votes DESC`. No sintetiza filas agregadas «Otros» para
  respetar la regla de `docs/db/gold.md` («la web no agrega hechos»).
- **Tabla nacional (`<NationalResultsTable />`):** muestra **todas** las
  candidaturas de `gold.result_by_area` (`level = 'national'`) ordenadas por
  `seats DESC, votes DESC, partyName ASC` con `Table` de `shadcn/ui`: punto de
  color, nombre de candidatura, escaños (entero o `"—"` si `0`), votos y `%` con
  barra horizontal proporcional (`0%` si `pct === null`).
- **Participación y abstención (`computeTurnoutBreakdown`):** no agrega filas
  `silver`; calcula exclusivamente el complemento directo del resumen ya
  agregado en `gold.election_summary`: `abstention = Math.max(0, census -
  voters)` y `abstentionPct = turnoutPct === null ? null : Number((100 -
  turnoutPct).toFixed(2))`.

### D4 — Formato `es-ES` y serialización segura de fechas

- `formatInteger`: `Intl.NumberFormat("es-ES")` (`24.743.612`).
- `formatPercent`: `Intl.NumberFormat("es-ES", { minimumFractionDigits: 2,
  maximumFractionDigits: 2 })` + `" %"` (`"70,40 %"`), y `"—"` para `null`.
- `toIsoDateString` y `formatDate`: Postgres `DATE` llega desde `pg` como `Date`
  en medianoche local; extraer `getFullYear()/getMonth()/getDate()` para generar
  `"YYYY-MM-DD"` y formatear con `Date.UTC(y, m - 1, d)` + `timeZone: "UTC"` en
  `Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" })` evita
  desplazamientos de ±1 día al serializar JSON o cambiar la zona horaria del
  servidor.
- `formatElectionType`: mapea `"congress"` → `"Congreso"` y conserva el valor
  crudo como fallback para tipos futuros.

### D5 — Adaptaciones conscientes respecto a la maqueta estática de Stitch

1. **Navegación sin enlaces muertos:** el sidebar de Stitch incluye enlaces `#`
   a secciones todavía no implementadas (CCAA, Provincias, Municipios,
   Comparador). En producción solo se muestran rutas operativas (`Inicio` `/` y
   `Elecciones` `/elecciones`); las features 24–26 ampliarán `NAV_ITEMS`.
2. **Atribución honesta en el pie:** la maqueta estática incluye un texto de
   relleno `© 2024 Junta Electoral Central`. Se sustituye por la atribución real
   del proyecto (Ministerio del Interior — `infoelectoral.interior.gob.es` y
   Wikipedia `CC BY-SA`), sin suplantar a la JEC.
3. **Sin mapa provincial ni columna «Variación» todavía:** el mapa territorial
   pertenece al desglose territorial (feature 24) y no existe vista `gold` de
   variaciones interanuales; el espacio derecho de la fila superior de Stitch se
   aprovecha para el gráfico de barras horizontales pedido por la acceptance.

## Alternativas descartadas

1. **Gráficos 100 % SVG a mano sin `recharts`:** descartada para barras y
   half-donut porque la acceptance exige explícitamente usar las dependencias de
   gráficos aprobadas junto a `shadcn/ui`; `shadcn/ui` Charts (`recharts` v3)
   resuelve tooltips accesibles, escalas y responsive de forma estándar. El
   hemiciclo de `>= 25` círculos sí se dibuja con SVG determinista calculado en
   `web/lib/hemicycle.ts`, porque Recharts no tiene una primitiva nativa de
   hemiciclo parlamentario de puntos concéntricos y Stitch ya fija esa geometría
   exacta.
2. **Ordenación ideológica izquierda-derecha hardcodeada en el hemiciclo:**
   descartada porque `gold` no almacena posición ideológica y mantener una lista
   manual por siglas sería opinable y frágil para partidos regionales o
   históricos (1986–2023). El orden `seats DESC, votes DESC, partyName ASC` es
   objetivo, coherente con la tabla y funciona para cualquier elección.
3. **`JOIN` de `gold.election_seat` con `gold.result_by_area` dentro de una
   única consulta SQL con subconsulta:** descartada porque `gold_contract.test.ts`
   exige un único `SELECT` sin subconsultas, y consultar `gold.election_seat`
   directamente en paralelo con `SQL_NATIONAL_RESULTS` aprovecha el índice
   `ix_gold_election_seat_election_method_party`, coincide verbatim con
   `docs/db/gold.md` y permite testear la fusión herméticamente.
4. **Devolver `400` en la página `/elecciones/abc` en vez de `404`:** descartada
   porque en Next.js App Router una ruta dinámica inexistente o con segmento
   inválido se resuelve con `notFound()` (`404` + `app/not-found.tsx`), mientras
   que el BFF JSON (`/api/gold/elections/[id]*`) sí diferencia `400` (entrada
   inválida) de `404` (elección inexistente).
5. **Añadir enlaces `#` deshabilitados o a `/sondeos` en el sidebar:**
   descartada porque `/sondeos` llega en la feature 25 y enlazar rutas
   inexistentes degradaría la navegación.
6. **Añadir Vitest/Testing Library para renderizar `.tsx`:** descartada para
   respetar `.agents/conventions.md` (`node --test` nativo sin framework extra);
   toda la lógica no trivial vive en módulos `.ts` puros testeados en runtime y
   el render `.tsx` se valida con `pnpm build` + smoke HTTP de `pnpm dev`.

## Riesgos y notas de implementación

- **Extensiones explícitas `.ts` e `import type`:** el runner nativo
  `node --test` usa *type stripping* de Node ≥ 24: todo módulo `.ts` importado
  desde `web/tests/*.test.ts` (incluyendo `lib/format.ts`, `lib/hemicycle.ts`,
  `app/api/_lib/*.ts`) MUST usar extensión `.ts` en sus imports relativos y
  `import type` para tipos puros.
- **Compatibilidad `recharts` v3 + `pnpm`:** bajo `pnpm`, `react-is` (`^19`)
  debe añadirse explícitamente a `dependencies` junto a `recharts` (`^3`) para
  satisfacer el peer dependency de Recharts v3 con React 19.3.
- **Next.js 16 `params` asíncronos:** tanto `app/elecciones/[id]/page.tsx` como
  `app/api/gold/elections/[id]/route.ts` y `…/series/route.ts` MUST hacer
  `await params` (tipado `Promise<{ id: string }>`).
- **Falsos positivos de la regex SQL en `structure.test.ts`:** comentarios o
  textos fuera de `web/app/api/` no deben contener frases en inglés que casen
  con `select ... from` (el chequeo de frontera BFF es insensible a mayúsculas).
- **Integración con feature 24 (`web_election_territory`):** `<SeatHemicycle />`
  y `web/lib/hemicycle.ts` aceptan cualquier número de escaños (`>= 25` círculos
  y `< 25` half-donut), de modo que feature 24 podrá reutilizarlos directamente
  para CCAA y provincias sin refactorizar.
