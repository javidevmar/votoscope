# Implementación — feature 23 `web_elections` (T2, walking skeleton `/elecciones`)

- **Feature:** `id 23` `web_elections` (epic `web-sections`), status `in_progress`.
- **Rama:** `feature/web-elections` (sin cambios de rama, sin commits ni push).
- **Contrato de tests:** `progress/tests_web_elections.md` (241 líneas, leído entero).
- **Alcance:** solo **T2** (GREEN de T1). Nada de `package.json`, layout
  compartido, tokens, ni ficha `/elecciones/[id]` (T4–T10).

## 1. Baseline RED (antes de tocar producción)

Comando (desde `/Users/javier/Developer/1poller/web`):

```sh
pnpm test
```

Salida literal relevante (exit **1**):

```text
✖ each Route Handler declares GET, force-dynamic and Cache-Control: no-store
  Error: ENOENT ... app/api/gold/elections/route.ts
✖ handleListElections returns 200 { elections } with ISO dates and no-store
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../app/api/_lib/elections.ts'
✖ handleListElections returns 200 with an empty elections array
  Error [ERR_MODULE_NOT_FOUND]: .../app/api/_lib/elections.ts
✖ handleListElections masks failures as 500 { error: internal } and logs them
  Error [ERR_MODULE_NOT_FOUND]: .../app/api/_lib/elections.ts
✖ tests/format.test.ts
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../web/lib/format.ts'
✖ tests/gold_contract.test.ts
  SyntaxError: ... does not provide an export named 'SQL_ELECTIONS'
✖ App Router: layout, pages and the BFF routes exist
  AssertionError [ERR_ASSERTION]: falta app/elecciones/page.tsx
✖ elecciones page: force-dynamic Server Component over getElections
  Error: ENOENT .../app/elecciones/page.tsx

ℹ tests 27
ℹ pass 17
ℹ fail 8
ℹ skipped 2
 ELIFECYCLE  Test failed.
```

Los 8 fallos son comportamiento ausente; 2 skips son los `gold_live` sin
`DATABASE_URL`. Coincide exactamente con el contrato.

## 2. SHA-256 de tests (contrato vs. antes/después)

| Archivo | Contrato | Antes | Después |
| --- | --- | --- | --- |
| `web/tests/format.test.ts` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` |
| `web/tests/bff.test.ts` | `c75c64b2…e89df0` | `c75c64b2…e89df0` | `c75c64b2…e89df0` |
| `web/tests/gold_contract.test.ts` | `ac754f2c…92b89` | `ac754f2c…92b89` | `ac754f2c…92b89` |
| `web/tests/structure.test.ts` | `04b0c292…dcb168` | `04b0c292…dcb168` | `04b0c292…dcb168` |
| `web/tests/docs.test.ts` | `61e596ad…4932d8` | igual | igual |
| `web/tests/gold_live.test.ts` | `7b312550…10f066` | igual | igual |
| `web/tests/logging.test.ts` | `c6ff8c54…bac10` | igual | igual |

Ningún test, fixture, snapshot ni el contrato fueron creados, editados ni
borrados por el implementer.

## 3. Ficheros de producción

Creados:

- `web/lib/format.ts` — `PARTY_FALLBACK_COLOR`, `formatInteger`,
  `formatPercent`, `toIsoDateString`, `formatDate` (componentes locales +
  `Date.UTC`/`timeZone: "UTC"`, sin deriva), `formatElectionType`.
- `web/app/api/_lib/elections.ts` — `NO_STORE_HEADERS`,
  `ElectionSummaryDto`, `toElectionSummaryDto`, `ElectionsReader` y
  `handleListElections(reader, log?)` con `200 { elections }` (fechas ISO),
  `200 { elections: [] }` y `500 { error: "internal" }` enmascarado y logueado
  sin mensaje del error (evita filtrar DSN/credenciales).
- `web/app/api/gold/elections/route.ts` — `export const dynamic =
  "force-dynamic"` + `GET` que delega en `handleListElections` con `logger`.
- `web/app/elecciones/page.tsx` — Server Component `force-dynamic`, llama a
  `getElections()`, formatea tipo/fecha/participación con `lib/format.ts`,
  fallback de nombre `electionName ?? formatElectionType(...)`, `tabular-nums`,
  `"—"` para participación nula, enlace a `/elecciones/${id}` y estado vacío en
  `Card`.

Modificados:

- `web/app/api/_lib/gold.ts` — añade `SQL_ELECTIONS` (único `SELECT` de solo
  lectura sobre `gold.election_summary`, `ORDER BY election_date DESC,
  election_id DESC`, sin `WHERE`/`LIMIT`), lo registra como `elections` en
  `GOLD_SQL`, extrae `mapElectionRow` (reutilizado por `getLatestElection`) y
  añade `getElections()`.

No se tocaron `web/package.json`, `web/pnpm-lock.yaml`, tests, specs (salvo el
check de T2), `docs/db/schema.drawio` ni migraciones.

## 4. Verificación GREEN

```sh
cd web && pnpm test
```

```text
ℹ tests 35
ℹ pass 33
ℹ fail 0
ℹ skipped 2
```

(exit 0; los 2 skips son los live sin `DATABASE_URL`; el total sube porque las
suites antes fallidas ahora ejecutan sus tests individuales.)

```sh
cd web && pnpm lint
```

```text
eslint
EXIT:0
```

```sh
./init.sh
```

```text
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'pytest' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
EXIT:0
```

## 5. Trazabilidad T2 (covers R6, R7, R8, R17, R18, R19, R23, R24)

| R | Test que lo verifica | Evidencia GREEN |
| --- | --- | --- |
| R6 | `gold_contract.test.ts` → «elections query lists every election ordered by date and id descending»; `structure.test.ts` → «elecciones page: force-dynamic Server Component over getElections» | `SQL_ELECTIONS` sobre `gold.election_summary` con `ORDER BY election_date DESC, election_id DESC`; página `force-dynamic` que llama `getElections` |
| R7 | `format.test.ts` (formatInteger/Percent/Date/ElectionType, `null → "—"`, sin deriva TZ); `structure.test.ts` (página usa `formatElectionType`/`formatDate`/`formatPercent`, `electionName ??`, `tabular-nums`) | 6/6 tests de formato + regex de fuente de la página |
| R8 | `bff.test.ts` → «handleListElections returns 200 with an empty elections array»; `structure.test.ts` → rama `elections.length === 0` | `{ elections: [] }` con `no-store` y estado vacío en `Card` |
| R17 | `gold_contract.test.ts` → `SQL_ELECTIONS` en `GOLD_SQL` como único SELECT de solo lectura sobre vista del contrato | `GOLD_SQL` = `["elections","latest_election","national_results"]` y SELECT validado |
| R18 | `structure.test.ts` → «BFF boundary: SQL and pg only under app/api/» y checks de la página (sin SQL/`pg`/`NEXT_PUBLIC_DATABASE_URL`/`"use server"`); `bff.test.ts` → ruta sin SQL ni `pg` | Frontera BFF intacta; `lib/format.ts` y página sin datos ni credenciales |
| R19 | `bff.test.ts` → «...ISO dates and no-store», «...empty elections array» y «each Route Handler declares GET, force-dynamic and Cache-Control: no-store» | `200`, fechas `"2023-07-23"`/`"2019-11-10"`, orden descendente, `Cache-Control: no-store` |
| R23 | `bff.test.ts` → «handleListElections masks failures as 500 { error: internal } and logs them» | `500 { error: "internal" }` sin `postgresql`/`votoscope_web`/password/stack, `no-store`, logger invocado |
| R24 | `cd web && pnpm test` (33 pass / 0 fail / 2 skip) y `pnpm lint` | Suites herméticas verdes sin PostgreSQL |

## 6. Notas / handoff

- RED reproducido antes de tocar producción y SHAs de tests idénticos al
  contrato antes y después.
- Cambios únicamente en el working tree; sin commit, push ni operación git
  mutante.
- `specs/023_web_elections/tasks.md`: marcada solo T2 `[x]`; T1 la refleja el
  leader desde la evidencia del test-generator.
- Pendiente (fuera de T2): T3–T11 (layout/tokens/deps, ficha y BFF dinámicos,
  docs, puerta final `pnpm build` + smoke HTTP).

---

# T4 — Layout común de Stitch, tokens, `Inter`, `shadcn/ui` y dependencias

- **Alcance:** solo **T4** (GREEN de T3). Sin ficha `/elecciones/[id]`, sin
  `lib/hemicycle.ts`, sin endpoints nuevos (T5–T10) y sin tocar `docs/**` ni
  `web/AGENTS.md`. Contrato leído entero (`progress/tests_web_elections.md`).
- **Rama:** `feature/web-elections` (sin cambio de rama, sin commit ni push).

## 7. RED T3 reproducido (antes de producción)

Desde `/Users/javier/Developer/1poller/web`:

```sh
pnpm test
```

Exit **1**. Salida literal (resumen):

```text
ℹ tests 42
ℹ pass 33
ℹ fail 7
ℹ skipped 2
ℹ duration_ms 194.936125
```

Los 7 fallos son exactamente los del contrato:

```text
✖ dependencies: approved chart stack and no other chart library
  AssertionError: falta recharts ^3 en dependencies
✖ UI system: approved shadcn/ui components are installed
  AssertionError: falta components/ui/badge.tsx
✖ globals.css: Stitch design tokens
  AssertionError: --primary debe valer #00447c (actual oklch(0.205 0 0))
✖ layout: Inter from next/font/google and the common AppShell
  AssertionError: layout importa Inter de next/font/google
✖ app-shell: desktop sidebar, mobile header, single main and attribution footer
  Error: ENOENT components/app-shell.tsx
✖ site-nav: active links to / and /elecciones with a Sheet drawer
  Error: ENOENT components/site-nav.tsx
✖ home page: dynamic Server Component inside the common layout
  AssertionError: vive dentro del <main> de AppShell
```

## 8. Instalación (dependencias y componentes aprobados)

```sh
cd web
pnpm dlx shadcn@latest add badge table separator sheet chart --yes
pnpm dlx shadcn@latest add chart --yes   # card.tsx ya existía: se respondió «no» al overwrite
pnpm remove cn                            # el registro generó imports erróneos `cn`; no es dependencia aprobada
pnpm add recharts@^3 react-is@^19
```

> Nota: el registro de shadcn generó `import { cn } from "cn"` en los cinco
> componentes nuevos y añadió el paquete `cn`; se corrigió a
> `import { cn } from "@/lib/utils"` (alias del proyecto) y se eliminó la
> dependencia no aprobada. `card.tsx` no se sobrescribió.

Versiones resultantes en `web/package.json` (`dependencies`):

| Paquete | Versión |
| --- | --- |
| `recharts` | `^3` (instalado 3.8.0) |
| `react-is` | `^19.3.1` |
| `radix-ui` | `^1.8.1` |

Sin `d3`, `chart.js`, `echarts`, `victory`, `nivo` ni `cn`.

## 9. Ficheros tocados

Creados:

- `web/components/ui/badge.tsx`, `table.tsx`, `separator.tsx`, `sheet.tsx`,
  `chart.tsx` (shadcn; import de `cn` corregido a `@/lib/utils`).
- `web/components/site-nav.tsx` — Client Component: `NAV_ITEMS` (`Inicio` `/`,
  `Elecciones` `/elecciones`), estado activo con `usePathname`, drawer móvil con
  `Sheet`/`SheetTrigger`/`SheetContent` y variante de sidebar.
- `web/components/app-shell.tsx` — Server Component: sidebar `272px`
  `bg-sidebar` desde `lg`, cabecera móvil `sticky` con `SiteNav`, único
  `<main>` (`max-w-[1280px]`), pie con atribución a
  `infoelectoral.interior.gob.es` y `CC BY-SA` (sin «Junta Electoral Central»).

Modificados:

- `web/package.json` / `web/pnpm-lock.yaml` — dependencias aprobadas.
- `web/app/globals.css` — tokens Stitch en `:root` (`#00447c`, `#f8fafc`,
  `#f1f5f9`, `#0f172a`, `#475569`, `#94a3b8`, `#e2e8f0`, `#10b981`, `#ef4444`,
  `--primary-hover`, `--surface*`, `--text-muted`, `--border-subtle`,
  `--success`, `--brand-accent`, `--sidebar`), `--radius: 0.75rem` y
  `--font-sans` en `@theme inline`, conservando variables y tokens de shadcn.
- `web/app/layout.tsx` — `Inter` de `next/font/google` (400/500/600/700,
  `variable: "--font-sans"`), `AppShell` envolviendo `{children}`; sin `Geist`
  ni `<main>` propio.
- `web/app/page.tsx` — portada Server Component `force-dynamic` dentro del
  layout común: `Card`/`Badge`/`Button`, `lib/format.ts`
  (`formatInteger`/`formatPercent`/`formatDate`/`formatElectionType`), enlaces a
  `/elecciones` y `/elecciones/${id}`; sin `<main>` propio.
- `web/app/elecciones/page.tsx` — listado con `Card`/`Table`/`Badge`,
  `tabular-nums`, fallback `"—"`, enlace a `/elecciones/${id}` y estado vacío;
  sin `<main>` propio.

## 10. SHA-256 de tests (contrato vs. antes/después)

| Archivo | Contrato | Antes | Después |
| --- | --- | --- | --- |
| `web/tests/format.test.ts` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` |
| `web/tests/bff.test.ts` | `c75c64b2…e89df0` | `c75c64b2…e89df0` | `c75c64b2…e89df0` |
| `web/tests/gold_contract.test.ts` | `ac754f2c…92b89` | `ac754f2c…92b89` | `ac754f2c…92b89` |
| `web/tests/structure.test.ts` | `60f00134…1039946` | `60f00134…1039946` | `60f00134…1039946` |
| `web/tests/docs.test.ts` | `61e596ad…4932d8` | igual | igual |
| `web/tests/gold_live.test.ts` | `7b312550…10f066` | igual | igual |
| `web/tests/logging.test.ts` | `c6ff8c54…bac10` | igual | igual |

`structure.test.ts` sigue exactamente en `60f00134…`. Ningún test, fixture,
snapshot, asset ni el contrato fue creado, editado ni borrado por el
implementer.

## 11. Verificación GREEN

```sh
cd web && pnpm test
```

```text
ℹ tests 42
ℹ pass 40
ℹ fail 0
ℹ skipped 2
```

(exit 0; los 2 skips son los live `gold_live` sin `DATABASE_URL`.)

```sh
cd web && pnpm lint
```

```text
eslint
LINT_EXIT:0
```

```sh
cd web && pnpm build
```

Compila (`✓ Compiled successfully`), TypeScript OK y genera `/`, `/elecciones`,
`/api/gold/elections`, `/api/gold/latest-election`,
`/api/gold/national-results`. La primera ejecución se detuvo por el aviso de
seguridad de Next 16.4.3 (`SecurityFatalError`: recomienda `next upgrade
--agent=security`); el reintento continuó y terminó el build. Es un aviso
externo al cambio, no un fallo de la feature.

```sh
cd /Users/javier/Developer/1poller && ./init.sh
```

```text
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'pytest' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
```

## 12. Trazabilidad T4 (covers R1, R2, R3, R4, R5, R18, R24)

| R | Test que lo verifica | Evidencia GREEN |
| --- | --- | --- |
| R1 | `structure.test.ts` → «globals.css: Stitch design tokens» y «layout: Inter from next/font/google and the common AppShell» | `:root` con los 16 tokens hex de la tabla Stitch; `Inter({ variable: "--font-sans" })` sin `Geist` |
| R2 | `structure.test.ts` → «layout: …», «app-shell: …» y «site-nav: …» | `AppShell` común, sidebar `272px` `bg-sidebar` en `lg`, cabecera `sticky`, `Sheet` con `SheetTrigger`/`SheetContent`, `usePathname`, `NAV_ITEMS` `/` y `/elecciones`, único `<main>` `max-w-[1280px]` |
| R3 | `structure.test.ts` → «app-shell: …» | Pie con `infoelectoral.interior.gob.es` y `CC BY-SA`, sin «Junta Electoral Central» |
| R4 | `structure.test.ts` → «dependencies: approved chart stack…» y «UI system: approved shadcn/ui components are installed» | `recharts ^3`, `react-is ^19`, `radix-ui ^1`; `badge`/`table`/`separator`/`sheet`/`chart` en `components/ui/`; sin librerías de gráficos no aprobadas |
| R5 | `structure.test.ts` → «home page: dynamic Server Component inside the common layout» | Portada `force-dynamic`, Server Component, sin `<main>` propio, `getLatestElection`, `lib/format.ts`, enlaces a `/elecciones` y `/elecciones/${id}` |
| R18 | `structure.test.ts` → «BFF boundary…» + checks de `app-shell`/`site-nav`/home | Sin SQL, `pg`, `NEXT_PUBLIC_DATABASE_URL` ni `"use server"` fuera de `app/api/` |
| R24 | `cd web && pnpm test` y `pnpm lint` | 40 pass / 0 fail / 2 skip, lint exit 0, todo hermético sin PostgreSQL |

## 13. Handoff

- `specs/023_web_elections/tasks.md`: marcada solo T4 `[x]`; T3 la refleja el
  leader desde la evidencia del test-generator.
- Sin commit, push ni operación git mutante. Pendiente: T5–T11 (ficha y BFF
  dinámicos, docs, puerta final).

---

# T6 — BFF de detalle y series + lógica pura de hemiciclo, escaños y métricas

- **Alcance:** solo **T6** (GREEN de T5). Sin página `/elecciones/[id]`,
  `not-found.tsx` ni componentes visuales (T7/T8), sin docs (T9/T10), sin
  `package.json`.
- **Rama:** `feature/web-elections` (sin cambio de rama, sin commit ni push).
- Contrato leído entero: `progress/tests_web_elections.md` (T1 + T3 + T5).

## 14. Baseline RED (antes de producción)

Desde `/Users/javier/Developer/1poller/web`:

```sh
pnpm test
```

Exit **1**. Resumen literal:

```text
ℹ tests 69
ℹ pass 39
ℹ fail 28
ℹ skipped 2
```

Los 28 fallos son comportamiento ausente (coinciden con el contrato): módulo
`lib/hemicycle.ts` ausente (12), `handleGetElectionDetail`/`handleGetElectionSeries`
ausentes (8), `parseSeatMethod` ausente (1), rutas dinámicas ausentes (2 +
inventario de 5), `GOLD_SQL` con 3 claves y `SQL_ELECTION_BY_ID`/
`SQL_NATIONAL_SEATS` ausentes (3), y el live nuevo sin `getElectionById` (1).
Sin errores de entorno ni de sintaxis de tests. 2 skips = live sin
`DATABASE_URL`.

## 15. SHA-256 de tests (contrato vs. antes/después)

| Archivo | Contrato | Antes | Después |
| --- | --- | --- | --- |
| `web/tests/structure.test.ts` | `60f00134…1039946` | `60f00134…1039946` | `60f00134…1039946` |
| `web/tests/bff.test.ts` | `4a6536df…b77a9` | `4a6536df…b77a9` | `4a6536df…b77a9` |
| `web/tests/gold_contract.test.ts` | `93f6c461…8dc4b` | `93f6c461…8dc4b` | `93f6c461…8dc4b` |
| `web/tests/gold_live.test.ts` | `bdc6168c…c9043a` | `bdc6168c…c9043a` | `bdc6168c…c9043a` |
| `web/tests/hemicycle.test.ts` | `8777d22a…5efa239` | `8777d22a…5efa239` | `8777d22a…5efa239` |
| `web/tests/format.test.ts` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` |
| `web/tests/docs.test.ts` | `61e596ad…4932d8` | `61e596ad…4932d8` | `61e596ad…4932d8` |
| `web/tests/logging.test.ts` | `c6ff8c54…bac10` | `c6ff8c54…bac10` | `c6ff8c54…bac10` |

Ningún test, fixture, snapshot, asset ni el contrato fue creado, editado ni
borrado por el implementer. SHA finales idénticos al inventario.

## 16. Ficheros de producción

Creados:

- `web/lib/hemicycle.ts` — `HEMICYCLE_DOT_THRESHOLD = 25`, `HEMICYCLE_VIEWBOX`
  congelado (`520×280`, centro `260,260`), `selectSeatChartMode`
  (`empty`/`half-donut`/`circles`), `computeMajorityThreshold`
  (`floor(total/2)+1`, `null` si 0), `buildHemicycleDots` (geometría Stitch
  exacta para 350: radios `115..234`, counts `28..56`, `r=5.2`; filas
  proporcionales por resto mayor para 25–349, semicírculo `π→0` ordenado
  izquierda-derecha), `mergeNationalResultsWithSeats`
  (`seats DESC, votes DESC, partyName ASC`, `partyId ASC`), `selectVoteBarParties`
  (con escaños o top 10 por votos) y `computeTurnoutBreakdown` (abstención
  `max(0, census-voters)`, `abstentionPct` a 2 decimales, `null` si
  `turnoutPct` es `null`).
- `web/app/api/gold/elections/[id]/route.ts` — `GET` `force-dynamic`, `await
  params`, lee `?method` y delega en `handleGetElectionDetail`.
- `web/app/api/gold/elections/[id]/series/route.ts` — idéntico para
  `handleGetElectionSeries`.

Modificados:

- `web/app/api/_lib/params.ts` — `parseSeatMethod` (`null → "dhondt"`,
  `^[a-z][a-z0-9_]{0,29}$`, `RangeError` fuera de regex).
- `web/app/api/_lib/gold.ts` — `DEFAULT_SEAT_METHOD`, `SQL_ELECTION_BY_ID`
  (`WHERE election_id = $1`), `SQL_NATIONAL_SEATS` (`SUM(seats)`,
  `election_id = $1 AND method = $2`, `GROUP BY party_id`, `ORDER BY seats
  DESC, party_id ASC`), ambas registradas en `GOLD_SQL` (5 claves), tipo
  `NationalSeat`, `getElectionById` (`null` si no existe) y `getNationalSeats`
  (`toNumber` de `SUM(bigint)`).
- `web/app/api/_lib/elections.ts` — tipos DTO (`TurnoutBreakdownDto`,
  `NationalPartyStandingDto`), `ElectionsReader` completo y
  `handleGetElectionDetail`/`handleGetElectionSeries`: validación 400 antes de
  leer, 404 solo tras `getElectionById` sin consultar resultados/escaños,
  carga paralela `Promise.all`, payloads exactos de R20, `500 { error:
  "internal" }` enmascarado con log fijo (sin mensaje del error) y
  `Cache-Control: no-store` en todas las respuestas.

No se tocaron `web/package.json`, `web/pnpm-lock.yaml`, tests, `docs/**`,
`web/AGENTS.md`, `docs/db/schema.drawio` ni migraciones.

## 17. Verificación GREEN

```sh
cd web && pnpm test
```

```text
ℹ tests 69
ℹ pass 66
ℹ fail 0
ℹ skipped 3
```

Exit **0**. Los 3 skips son los live `gold_live.test.ts` sin `DATABASE_URL`
(el nuevo test live también hace `t.skip`); ningún fallo.

```sh
cd web && pnpm lint
```

```text
eslint
LINT_EXIT:0
```

```sh
cd web && pnpm exec tsc --noEmit
```

```text
TSC_EXIT:0
```

```sh
cd /Users/javier/Developer/1poller && ./init.sh
```

```text
[OK]    check 'ruff check' passed
[OK]    check 'ruff format' passed
[OK]    check 'pytest' passed
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
EXIT:0
```

## 18. Trazabilidad T6 (covers R10–R14, R17, R20–R24)

| R | Test que lo verifica | Evidencia GREEN |
| --- | --- | --- |
| R10 | `hemicycle.test.ts` → «computeTurnoutBreakdown derives…» y «…null turnout…»; `bff.test.ts` → «handleGetElectionDetail returns 200…» | `abstention`/`abstentionPct`, redondeo 2 decimales y `null`; detalle con `summary` y escaños fusionados |
| R11 | `hemicycle.test.ts` → umbral/viewBox, mayoría y `buildHemicycleDots` (350/25/37); `bff.test.ts` → series 200 | 350 puntos exactos dentro del viewBox, umbral 176, `seatChartMode "circles"` |
| R12 | `hemicycle.test.ts` → «selectSeatChartMode…»; `bff.test.ts` → «series maps… 25-seat threshold» | `1..24 → half-donut`, 20 escaños → `half-donut` y umbral 11 |
| R13 | `hemicycle.test.ts` → «buildHemicycleDots is empty…»; `bff.test.ts` → series con 0 escaños | `empty`, `null`, `dots []`, sin división por cero |
| R14 | `hemicycle.test.ts` → merge (orden, empates, lista vacía) y `selectVoteBarParties`; `bff.test.ts` → detalle/series | `seats DESC, votes DESC, partyName ASC`; barras con escaños o top 10 por votos |
| R17 | `gold_contract.test.ts` → «every GOLD_SQL entry…», «election by id…» y «national seats…» | 5 claves; `SELECT` únicos de solo lectura sobre `gold.election_summary`/`gold.election_seat` |
| R20 | `bff.test.ts` → inventario de 5 rutas, fuente de rutas dinámicas, detalle y series 200 | Payloads exactos y `Cache-Control: no-store` |
| R21 | `bff.test.ts` → `parseSeatMethod`, «detail and series Route Handlers… 400», «…rejects invalid id or method…» y «…series answers 400/404…» | `400 invalid_election_id`/`invalid_method` sin lector/BD |
| R22 | `bff.test.ts` → detalle y series 404 | `404 election_not_found` solo tras `getElectionById`, sin resultados/escaños |
| R23 | `bff.test.ts` → detalle y series «masks failures as 500…» | `500 { error: "internal" }`, `no-store`, log sin DSN/contraseña/stack |
| R24 | `cd web && pnpm test`, `pnpm lint`, `tsc --noEmit` y `./init.sh` | 66 pass / 0 fail / 3 skip herméticos; lint y typecheck verdes |

## 19. Handoff T6

- RED reproducido antes de tocar producción; SHAs de los 8 test files idénticos
  al contrato antes y después.
- `specs/023_web_elections/tasks.md`: marcada solo T6 `[x]`; T5 la refleja el
  leader desde la evidencia del test-generator.
- Sin commit, push ni operación git mutante. Pendiente: T7–T11 (ficha y
  componentes visuales, docs, puerta final `pnpm build` + smoke HTTP).

---

# T8 — Ficha `/elecciones/[id]` (hemiciclo, barras, tabla, métricas) y 404

- **Alcance:** solo **T8** (GREEN de T7). Sin docs (T9/T10), sin
  `package.json` ni dependencias nuevas.
- **Rama:** `feature/web-elections` (sin cambio de rama, sin commit ni push).
- Contrato leído entero: `progress/tests_web_elections.md` (T1 + T3 + T5 + T7).

## 20. Baseline RED (antes de producción)

Desde `/Users/javier/Developer/1poller/web`:

```sh
pnpm test
```

Exit **1**. Resumen literal:

```text
ℹ tests 75
ℹ pass 66
ℹ fail 6
ℹ skipped 3
```

Los 6 fallos son exactamente los del contrato (`ENOENT` de los cinco ficheros
nuevos): `election detail page: …`, `seat-hemicycle: …`,
`national-results-chart: …`, `national-results-table: …`,
`not-found page: …` y `BFF boundary: detail page, components and 404 …`.
Los 3 skips son los live `gold_live.test.ts` sin `DATABASE_URL`.

## 21. SHA-256 de tests (contrato vs. antes/después)

| Archivo | Contrato | Antes | Después |
| --- | --- | --- | --- |
| `web/tests/structure.test.ts` | `4577a5c9…9e7bce` | `4577a5c9…9e7bce` | `4577a5c9…9e7bce` |
| `web/tests/bff.test.ts` | `4a6536df…5b77a9` | `4a6536df…5b77a9` | `4a6536df…5b77a9` |
| `web/tests/gold_contract.test.ts` | `93f6c461…a88dc4b` | `93f6c461…a88dc4b` | `93f6c461…a88dc4b` |
| `web/tests/gold_live.test.ts` | `bdc6168c…5c9043a` | `bdc6168c…5c9043a` | `bdc6168c…5c9043a` |
| `web/tests/hemicycle.test.ts` | `8777d22a…f5efa239` | `8777d22a…f5efa239` | `8777d22a…f5efa239` |
| `web/tests/format.test.ts` | `1aee8e85…4c31dbcf` | `1aee8e85…4c31dbcf` | `1aee8e85…4c31dbcf` |
| `web/tests/docs.test.ts` | `61e596ad…a4932d8` | `61e596ad…a4932d8` | `61e596ad…a4932d8` |
| `web/tests/logging.test.ts` | `c6ff8c54…ddbac10` | `c6ff8c54…ddbac10` | `c6ff8c54…ddbac10` |

Ningún test, fixture, snapshot, asset ni el contrato fue creado, editado ni
borrado por el implementer.

## 22. Ficheros de producción

Creados:

- `web/components/seat-hemicycle.tsx` — Client Component: `buildHemicycleDots`
  + `selectSeatChartMode`; SVG con exactamente `totalSeats` `<circle>` para
  `>= 25` (geometría Stitch), `PieChart` dentro de `ChartContainer` con
  `startAngle={180}`/`endAngle={0}` para `1..24` (half-donut, `innerRadius`
  `58%`, `outerRadius` `92%`, `paddingAngle={2}`), estado vacío para `0`,
  contador central, badge de mayoría absoluta y leyenda con
  `partyColor ?? PARTY_FALLBACK_COLOR`.
- `web/components/national-results-chart.tsx` — Client Component: tarjeta con
  `ChartContainer` + `BarChart` `layout="vertical"`, `Cell` por partido y
  `selectVoteBarParties`, tooltip `ChartTooltip` y estado vacío.
- `web/components/national-results-table.tsx` — Server Component: `Table` de
  `shadcn/ui` con todas las candidaturas (punto de color, nombre, escaños
  `"—"` si `0`, votos, `%` + barra proporcional) y estado vacío.
- `web/app/elecciones/[id]/page.tsx` — Server Component `force-dynamic`:
  `await params`, `parseElectionId` → `notFound()`, `getElectionById` →
  `notFound()` si `null`, `Promise.all(getNationalResults, getNationalSeats)`,
  fusión con `mergeNationalResultsWithSeats`, `computeTurnoutBreakdown`,
  métricas `census`/`voters`/`turnoutPct`/`abstention`/`validVotes`/
  `candidatureVotes`/`blankVotes`/`nullVotes` con `tabular-nums`, y monta
  `SeatHemicycle`, `NationalResultsBarChart` y `NationalResultsTable`.
- `web/app/not-found.tsx` — 404 de Stitch dentro del layout común con enlaces a
  `/` y `/elecciones`, sin `<main>` propio.

Modificados:

- `web/app/page.tsx` — reutiliza `NationalResultsTable` (con
  `getNationalSeats` + `mergeNationalResultsWithSeats`) en lugar de duplicar la
  lista de resultados; conserva `force-dynamic`, enlaces y formato es-ES.

No se tocaron `web/package.json`, `web/pnpm-lock.yaml`, tests, `docs/**`,
`web/AGENTS.md`, `docs/db/schema.drawio` ni migraciones.

## 23. Verificación GREEN

```sh
cd web && pnpm test
```

```text
ℹ tests 75
ℹ pass 72
ℹ fail 0
ℹ skipped 3
```

Exit **0**. Los 3 skips son los live `gold_live.test.ts` sin `DATABASE_URL`.

```sh
cd web && pnpm lint
cd web && pnpm exec tsc --noEmit
```

```text
eslint
LINT_EXIT:0
TSC_EXIT:0
```

```sh
cd web && pnpm build
```

```text
✓ Compiled successfully
Route (app)
├ ƒ /
├ ○ /_not-found
├ ƒ /api/gold/elections
├ ƒ /api/gold/elections/[id]
├ ƒ /api/gold/elections/[id]/series
├ ƒ /api/gold/latest-election
├ ƒ /api/gold/national-results
├ ƒ /elecciones
└ ƒ /elecciones/[id]
BUILD_EXIT:0
```

(La primera ejecución se detuvo por el aviso de seguridad de Next 16.4.3 ya
registrado en T4; el reintento completó el build. La puerta final sigue siendo
T11.)

```sh
cd /Users/javier/Developer/1poller && ./init.sh
```

```text
[OK]    check 'ruff check' passed
[OK]    check 'ruff format' passed
[OK]    check 'pytest' passed
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
INIT_EXIT:0
```

## 24. Trazabilidad T8 (covers R9–R16, R18, R24)

| R | Test que lo verifica | Evidencia GREEN |
| --- | --- | --- |
| R9 | `structure.test.ts` → «election detail page: force-dynamic Server Component over the BFF services» | Página `force-dynamic` con `getElectionById`, `getNationalResults` y `getNationalSeats` |
| R10 | mismo test (campos de resumen y `tabular-nums`); `hemicycle.test.ts` → `computeTurnoutBreakdown` | `census`, `voters`, `turnoutPct`, `abstention`, `validVotes`, `candidatureVotes`, `blankVotes`, `nullVotes`; complemento y redondeo a 2 decimales |
| R11 | `structure.test.ts` → «seat-hemicycle: circles for >= 25…»; `hemicycle.test.ts` → umbral/viewBox/350-25-37 | SVG con `<circle>` desde `buildHemicycleDots` y umbral `floor(total/2)+1` |
| R12 | `structure.test.ts` → `PieChart` + `startAngle={180}`/`endAngle={0}`; `hemicycle.test.ts` → `1..24 → half-donut` | `ChartContainer` + `PieChart` half-donut y `selectSeatChartMode` |
| R13 | `structure.test.ts` → rama `"empty"`; `hemicycle.test.ts` → sin escaños | Estado vacío sin división por cero |
| R14 | `structure.test.ts` → «national-results-chart…» y «national-results-table…»; `hemicycle.test.ts` → merge y `selectVoteBarParties` | `BarChart` vertical, `Table` completa ordenada `seats DESC, votes DESC, partyName ASC`, color con fallback y `—` |
| R15 | ambos tests de componentes → rama sin filas | Estados vacíos de barras y tabla |
| R16 | `structure.test.ts` → «not-found page…» y `notFound(` de la ficha | `notFound()` para id inválido/inexistente y 404 con enlaces `/` y `/elecciones` |
| R18 | `structure.test.ts` → «BFF boundary: detail page, components and 404…» + checks por fichero | Sin SQL, `pg`, `NEXT_PUBLIC_DATABASE_URL` ni `"use server"` fuera de `app/api/` |
| R24 | `cd web && pnpm test`, `pnpm lint` y `tsc --noEmit` | 72 pass / 0 fail / 3 skip herméticos; lint y typecheck verdes |

## 25. Handoff T8

- RED reproducido antes de tocar producción; SHAs de los 8 test files idénticos
  al contrato antes y después.
- `specs/023_web_elections/tasks.md`: marcada solo T8 `[x]`; T7 la refleja el
  leader desde la evidencia del test-generator.
- Sin commit, push ni operación git mutante. Pendiente: T9–T11 (documentación y
  puerta final build + smoke HTTP).

---

# T10 — Documentación (`web/AGENTS.md`, `docs/db/gold.md`, `.agents/conventions.md`, `web/README.md`)

- **Alcance:** solo **T10** (GREEN de T9). Sin tests, sin `package.json`, sin
  `docs/db/schema.drawio` ni migraciones (no hay cambios de esquema). Contrato
  leído entero (`progress/tests_web_elections.md`, T1 + T3 + T5 + T7 + T9).
- **Rama:** `feature/web-elections` (sin cambio de rama, sin commit ni push).

## 26. RED T9 reproducido (antes de tocar documentos)

Desde `/Users/javier/Developer/1poller/web`:

```sh
pnpm test
```

Exit **1**. Resumen literal:

```text
ℹ tests 79
ℹ pass 72
ℹ fail 4
ℹ skipped 3
```

Los 4 fallos son exactamente los del contrato (contenido de documentación, no
sintaxis):

```text
✖ web/AGENTS.md documents the elections UI, chart stack and BFF surface
  AssertionError [ERR_ASSERTION]: web/AGENTS.md debe mencionar Inter
✖ docs/db/gold.md maps /elecciones and /elecciones/[id] to gold relations
  AssertionError [ERR_ASSERTION]: docs/db/gold.md debe documentar la fila de /elecciones en Contrato gold ↔ front
✖ .agents/conventions.md approves recharts and react-is for the web
  AssertionError [ERR_ASSERTION]: .agents/conventions.md debe mencionar recharts
✖ web/README.md lists the elections routes and BFF endpoints
  AssertionError [ERR_ASSERTION]: web/README.md debe mencionar /elecciones
```

Los 3 skips son los live `gold_live.test.ts` sin `DATABASE_URL`. Los 4 tests de
documentación de la feature 16 siguen pasando.

## 27. SHA-256 de tests (contrato vs. después)

| Archivo | Contrato | Después |
| --- | --- | --- |
| `web/tests/docs.test.ts` | `7da84f95…b466b4d` | `7da84f95…b466b4d` |
| `web/tests/bff.test.ts` | `4a6536df…b77a9` | `4a6536df…b77a9` |
| `web/tests/gold_contract.test.ts` | `93f6c461…8dc4b` | `93f6c461…8dc4b` |
| `web/tests/gold_live.test.ts` | `bdc6168c…c9043a` | `bdc6168c…c9043a` |
| `web/tests/hemicycle.test.ts` | `8777d22a…5efa239` | `8777d22a…5efa239` |
| `web/tests/format.test.ts` | `1aee8e85…31dbcf` | `1aee8e85…31dbcf` |
| `web/tests/structure.test.ts` | `4577a5c9…9e7bce` | `4577a5c9…9e7bce` |
| `web/tests/logging.test.ts` | `c6ff8c54…bac10` | `c6ff8c54…bac10` |

Ningún test, fixture, snapshot, asset, `specs/023_web_elections/tests.md` ni el
contrato fue creado, editado ni borrado por el implementer.

## 28. Documentos actualizados

- `web/AGENTS.md` — estado y estructura reales: `AppShell`/`SiteNav` (sidebar
  de escritorio, cabecera/drawer móvil `Sheet`, único `<main>` y pie de
  atribución), tipografía `Inter` y tokens de Stitch en `globals.css`, pila
  `recharts` `^3` + `react-is` `^19`, componentes shadcn/ui (`badge`, `button`,
  `card`, `chart`, `separator`, `sheet`, `table`), rutas `/elecciones` y
  `/elecciones/[id]`, los 5 Route Handlers (`latest-election`,
  `national-results`, `elections`, `elections/[id]`, `elections/[id]/series`),
  servicios `getElections`/`getLatestElection`/`getElectionById`/
  `getNationalResults`/`getNationalSeats`, módulos `lib/format.ts` y
  `lib/hemicycle.ts`, y las suites herméticas/live (incluido `docs.test.ts`).
- `docs/db/gold.md` — dos filas nuevas en `## Contrato gold ↔ front`:
  `/elecciones` (`election_summary`, orden descendente) y `/elecciones/[id]`
  (`election_summary` + `result_by_area` `level = 'national'` +
  `election_seat` `method = 'dhondt'`, `sum(seats)` por `party_id`), sin tocar
  las filas existentes (`Resultados — portada`, `Resultados — nacional`,
  `Sondeos — tabla`, etc.).
- `.agents/conventions.md` — `recharts` `^3` y `react-is` `^19` añadidos a las
  dependencias web aprobadas de `## Dependencias`, junto a `pg`, la base de
  shadcn/ui y `pnpm`.
- `web/README.md` — estructura actualizada (`elecciones/`, `not-found.tsx`,
  `components/`, `lib/format.ts`/`lib/hemicycle.ts`), rutas `/elecciones` y
  `/elecciones/[id]` y endpoints BFF `/api/gold/elections`,
  `/api/gold/elections/[id]` y `/api/gold/elections/[id]/series` (además de los
  dos previos), con la nota de tipografía `Inter`, Stitch y
  `recharts`/`react-is`.

No se tocaron `web/package.json`, `web/pnpm-lock.yaml`, `docs/db/schema.drawio`
ni migraciones.

## 29. Verificación GREEN

```sh
cd web && pnpm test
```

```text
ℹ tests 79
ℹ pass 76
ℹ fail 0
ℹ skipped 3
```

Exit **0**. Los 3 skips son los live `gold_live.test.ts` sin `DATABASE_URL`.

```sh
cd web && pnpm lint
```

```text
eslint
LINT_EXIT:0
```

```sh
cd /Users/javier/Developer/1poller && ./init.sh
```

```text
[OK]    check 'web tests' passed
[OK]    check 'web lint' passed
[OK]    check 'alembic check' passed
[OK]    harness ready (18 warning(s))
INIT_EXIT:0
```

## 30. Trazabilidad T10 (covers R25)

| R | Test que lo verifica | Evidencia GREEN |
| --- | --- | --- |
| R25 | `docs.test.ts` → «web/AGENTS.md documents the elections UI, chart stack and BFF surface», «docs/db/gold.md maps /elecciones and /elecciones/[id] to gold relations», «.agents/conventions.md approves recharts and react-is for the web» y «web/README.md lists the elections routes and BFF endpoints» | Los 4 tests pasan: `AGENTS.md` cita Stitch/`Inter`/`recharts`/`react-is`, los 5 componentes, rutas, 3 endpoints nuevos, 3 servicios y ambos `lib/*.ts`; `gold.md` mapea índice y ficha con `election_seat` sin perder filas previas; `conventions.md` aprueba `recharts`/`react-is`; el README lista rutas y endpoints |

## 31. Handoff T10

- RED reproducido antes de tocar documentos; SHAs de los 8 test files idénticos
  al contrato antes y después.
- `specs/023_web_elections/tasks.md`: marcada solo T10 `[x]`; T9 la refleja el
  leader desde la evidencia del test-generator.
- Sin commit, push ni operación git mutante. Pendiente: T11 (puerta final
  `pnpm build` + smoke HTTP y trazabilidad R1–R25).

## T11 — Puerta final (ejecutada por el leader, 2026-12-04)

- `cd web && pnpm test` → 76 pass, 0 fail, 3 skip.
- `cd web && pnpm lint` → OK.
- `cd web && pnpm build` → OK (la primera ejecución la detuvo el aviso de
  seguridad de Next.js; la segunda completó el build). Rutas: `/`, `/elecciones`,
  `/elecciones/[id]`, `/api/gold/elections`, `/api/gold/elections/[id]`,
  `/api/gold/elections/[id]/series`, más las dos preexistentes.
- `./init.sh` → `harness ready` (18 warnings de specs antiguos).
- Smoke HTTP con `pnpm dev` y Postgres local (rol `votoscope_web`, password
  fijada con `ALTER ROLE` según `web/AGENTS.md`):
  - `/` 200 con enlaces `href="/elecciones"` y `href="/elecciones/13"`.
  - `/elecciones` 200 con las 13 elecciones enlazadas.
  - `/elecciones/13` (2023-07-23) 200, 350 escaños, PP/PSOE/VOX presentes.
  - `GET /api/gold/elections` 200 + `Cache-Control: no-store`, `electionDate`
    ISO `"2023-07-23"`, orden 13 → 12 → 11.
  - `GET /api/gold/elections/13` 200 + `no-store`.
  - `GET /api/gold/elections/13/series` 200: `totalSeats 350`,
    `majorityThreshold 176`, `seatChartMode "circles"`, suma 350, PP 137,
    PSOE 121, VOX 33, SUMAR 31, ERC 7, Junts 7, turnout 66,6 / abstención 33,4.
  - `/api/gold/elections/abc` 400; `?method=BAD!` 400; `999999999` 404.
  - `/elecciones/999999999` 404 y `/elecciones/abc` 404.
- Trazabilidad R1–R25 cubierta por `specs/023_web_elections/tests.md` +
  smoke anterior.

## Corrección R11 — guía discontinua de mayoría (2026-12-04)

Origen: `progress/review_web_elections.md` hallazgo 1; contrato
`progress/tests_web_elections.md` (sección «R11 contract to implement»), SHA-256
de los 8 test files verificado antes y después (todos intactos).

### RED reproducido

`cd web && pnpm test` → **exit 1**:

```text
ℹ tests 80
ℹ pass 75
ℹ fail 2
ℹ skipped 3
```

- `✖ computeMajorityGuide marks the boundary after the majority seat` —
  `exporta computeMajorityGuide`: actual `undefined`, esperado `function`.
- `✖ seat-hemicycle: circles for >= 25, half-donut below and an empty state` —
  `calcula la guía de mayoría`: el componente no referencia
  `computeMajorityGuide`.

### Cambios (solo producción)

- `web/lib/hemicycle.ts`: nuevo `computeMajorityGuide(totalSeats): number | null`.
  Devuelve `null` sin escaños (o sin escaño al otro lado del límite) y, si no,
  el ángulo radial medio entre el escaño `computeMajorityThreshold(totalSeats)`
  y el siguiente, reutilizando `rowPlan`/`layoutSlots` (mismo orden que
  `buildHemicycleDots`). Fija la semántica que exige el test (0 → `null`;
  350 → entre el escaño 176 y el 177; 25 → entre el 13 y el 14).
- `web/components/seat-hemicycle.tsx`: en la rama `mode === "circles"` del SVG
  se dibuja una `<line>` derivada de `computeMajorityGuide`, con
  `stroke="var(--text-muted)"` (`#94a3b8`) y `strokeDasharray="6 6"`, del borde
  interior (r 104) al exterior (r 245). Se conservan los `<circle>`, el badge
  `Mayoría absoluta`, el contador central y la leyenda. La etiqueta central
  `escaños` pasa a la constante `SEATS_LABEL = "escaños"` (usada por los dos
  contadores: círculos y half-donut) porque la aserción del contrato
  (`/["']escaños["']/`) exige el literal entrecomillado; sin cambio de texto
  renderizado.

### GREEN

- `cd web && pnpm test` → **80 tests, 77 pass, 0 fail, 3 skip** (los 3 skip son
  los `gold_live` sin `DATABASE_URL`), exit 0.
- `cd web && pnpm lint` → exit 0.
- `cd web && pnpm build` → exit 0 (la primera ejecución la detuvo el aviso de
  seguridad de Next.js; la segunda completó el build). El aviso recomienda
  actualizar Next.js (`next upgrade --agent=security`); no se ejecutó porque
  queda fuera del alcance y requiere consentimiento del usuario.

### SHA-256 de tests (intactos)

| Path | SHA-256 |
| --- | --- |
| `web/tests/hemicycle.test.ts` | `165e1f3369629a833bc5f9bbf365335a9340bbc53fbab019a5ef6c3afb7712a1` |
| `web/tests/structure.test.ts` | `3902672c510a397b36041cee62f664bbd448982264f02d96b6a23a5d3a68df4e` |
| `web/tests/bff.test.ts` | `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9` |
| `web/tests/docs.test.ts` | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` |
| `web/tests/format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` |
| `web/tests/gold_contract.test.ts` | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` |
| `web/tests/gold_live.test.ts` | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |

### Trazabilidad R11 (corrección)

| R | Test | Evidencia |
| --- | --- | --- |
| R11 — puntos = `totalSeats` | `buildHemicycleDots places exactly the 350 Stitch seats`, `... handles 25 and 37 seat charts`, `<circle>` en `structure.test.ts` | GREEN |
| R11 — línea discontinua de mayoría (`floor(total/2)+1`) | `computeMajorityGuide marks the boundary after the majority seat` (0 → `null`, 350 y 25 entre el escaño umbral y el siguiente, ángulo en `(0, π)`) + `<line>`/`strokeDasharray`/badge/contador en `structure.test.ts` | GREEN |
| R11 — contador central y leyenda con `partyColor` | aserciones preexistentes + `SEATS_LABEL`/badge | GREEN |

Sin commit, push ni operaciones git mutantes. `specs/023_web_elections/tests.md`
y `progress/tests_web_elections.md` no se tocaron.

---

# Corrección de diseño (auditoría 2026-12-04)

- **Feature:** `id 23` `web_elections`, status `in_progress`; rama
  `feature/web-elections` (sin cambios de rama, sin commits ni push).
- **Contrato leído entero:** `progress/tests_web_elections.md` §«corrección de
  diseño» (líneas 194-352) + `progress/design_audit_web_elections.md`.
- **Alcance:** solo los 12 fallos nuevos del contrato; no se tocaron tests,
  `specs/023_web_elections/tests.md`, API, DTOs, esquema ni dependencias.

## 1. RED reproducido

Comando: `cd web && pnpm test` — **exit 1**, antes de tocar producción:

```text
ℹ tests 92
ℹ pass 77
ℹ fail 12
ℹ skipped 3
```

Los 12 fallos, todos `AssertionError` de estructura/comportamiento:

```text
✖ mobile tables: secondary columns collapse and the index date moves under the name
✖ election detail: 2-column KPI grid and no duplicated turnout block
✖ election detail: unique 'Resultados nacionales' and a 'Votos por candidatura' chart
✖ elecciones page: no duplicated type badge when electionName is null
✖ home page: seat-only results and no 'Última elección' eyebrow
✖ app-shell: sidebar subtitle has no 60% opacity contrast
✖ not-found page: no uppercase tracking-widest micro-label
✖ card: no resting shadow
✖ app-shell and button: svh viewport and named transitions
✖ tables: every table header declares scope='col'
✖ site-nav: the 'Abrir menú' trigger is at least 44x44
✖ seat-hemicycle: the majority guide paints above the seat dots
```

Coincide exactamente con el contrato (92/77/12/3, exit 1); los 3 skips son los
`gold_live` sin `DATABASE_URL`.

## 2. Cambios por archivo (mínimo)

- `web/app/elecciones/page.tsx` — «Fecha» con `hidden sm:table-cell`; la fecha
  se pinta bajo el nombre con `formatDate(...)` y `sm:hidden`; badge de tipo
  condicionado a `election.electionName`; las 4 `TableHead` con `scope="col"`.
- `web/app/elecciones/[id]/page.tsx` — rejilla de métricas `grid-cols-2
  xl:grid-cols-4`; eliminado el bloque duplicado «Participación y abstención»
  (Censo/Votantes/Abstención ya están en las tarjetas; `CardContent` deja de
  importarse); la tabla conserva su `h2` «Resultados nacionales».
- `web/components/national-results-chart.tsx` — título «Votos por
  candidatura» en el estado normal y en el vacío (2 literales); la descripción
  deja de repetir el literal.
- `web/components/national-results-table.tsx` — «Votos» y su celda con `hidden
  sm:table-cell`; mini-barra `%` (`h-1.5`) con `hidden sm:block`; las 4
  `TableHead` con `scope="col"`.
- `web/app/page.tsx` — `selectVoteBarParties(standings)` filtra la tabla a
  candidaturas con escaño; fuera el `Badge` «Última elección» sobre el `h1`
  (pasa al subtítulo, tras `</h1>`); import de `Badge` eliminado.
- `web/components/app-shell.tsx` — eliminado el párrafo del sidebar con
  `text-sidebar-foreground/60`; los dos `min-h-screen` → `min-h-svh`.
- `web/components/ui/card.tsx` — fuera `shadow-sm` en reposo.
- `web/components/ui/button.tsx` — `transition-all` → `transition-colors`.
- `web/app/not-found.tsx` — fuera `uppercase tracking-widest`.
- `web/components/site-nav.tsx` — trigger «Abrir menú» con `size-11` (44×44).
- `web/components/seat-hemicycle.tsx` — la `<line>` de mayoría se mueve
  **después** del `map` de `<circle>` (orden de pintado SVG), `strokeDasharray
  "5 5"` y `strokeWidth 2`; geometría intacta (r 104 → 245, tick fuera del
  arco), badge/contador/leyenda conservados. `lib/hemicycle.ts` sin cambios.

## 3. SHA-256 de tests (intactos vs. contrato)

| Path | SHA-256 | Contrato |
| --- | --- | --- |
| `web/tests/structure.test.ts` | `9b4c85ea47f432af4b6066f6bde32df14536870d4a5b65aa21d36b31ebf01289` | ✅ |
| `web/tests/hemicycle.test.ts` | `165e1f3369629a833bc5f9bbf365335a9340bbc53fbab019a5ef6c3afb7712a1` | ✅ |
| `web/tests/bff.test.ts` | `4a6536dfd42e0bcf4e023734b6a98097ac5a77b51c3dbaec5ee1a14cbf5b77a9` | ✅ |
| `web/tests/docs.test.ts` | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` | ✅ |
| `web/tests/format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | ✅ |
| `web/tests/gold_contract.test.ts` | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` | ✅ |
| `web/tests/gold_live.test.ts` | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` | ✅ |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | ✅ |

Inventario `find web/tests -type f`: exactamente los 8 `.test.ts`; sin altas ni
bajas. No se editó ningún test.

## 4. GREEN + lint + init.sh

- `cd web && pnpm test` → **92 tests, 89 pass, 0 fail, 3 skip** (los 3
  `gold_live` sin `DATABASE_URL`), exit 0.
- `cd web && pnpm lint` → exit 0, sin salida.
- `./init.sh` → **harness ready** (18 warnings preexistentes de specs antiguos;
  checks `ruff`, `pytest`, `web tests`, `web lint` y `alembic check` en verde).

## 5. Smoke visual (1440 y 390, Next dev + Postgres local)

Servidor: `DATABASE_URL=postgresql://votoscope_web:votoscope_web@localhost:5434/votoscope
pnpm dev` (el primer arranque abortó por el aviso de seguridad de Next; el
segundo quedó listo y se cerró al terminar). Medido con Chrome real (`browse`),
`innerWidth`/`scrollWidth`/`getComputedStyle` y `getBoundingClientRect`.

- **390 — `/elecciones`:** `scrollWidth 390 = innerWidth`; «Fecha» con
  `display:none`; fecha bajo el nombre (`Congreso23 de julio de 2023`); celda
  «Participación» termina en `x=333` (< 390, no se corta); 0 badges en filas sin
  `electionName`.
- **390 — `/elecciones/13`:** `scrollWidth 390` (sin scroll horizontal); KPI
  `grid-template-columns: 171px 171px`; «Votos» `display:none`; mini-barra `%`
  `display:none`; «Censo» y «Votantes» 1 vez cada uno; «Resultados nacionales»
  1 vez; 11 barras recharts presentes tras 2,2 s.
- **390 — mayoría:** SVG con 350 `<circle>`; `<line stroke-dasharray>` es el
  hijo índice 350 (después del último círculo, índice 349); su borde superior
  (`y=1134.88`) queda por encima del arco de puntos (`y=1138.38`) → tick visible
  fuera de los puntos, con badge «Mayoría absoluta: 176», contador y leyenda.
- **1440 — `/elecciones/13`:** `scrollWidth 1425` (sin overflow); 11 barras;
  título único «Votos por candidatura»; sidebar sin párrafo (`aside p` vacío).
- **1440 — `/`:** 11 filas, 0 escaños «—» (solo candidaturas con escaño); sin
  badge sobre el `h1`; «Última elección» aparece en el subtítulo tras el `h1`.
- **390 — `/`:** `scrollWidth 390`; «Votos» oculta; «Participación» legible.

## 6. Trazabilidad (corrección de diseño)

| R | Test | Evidencia |
| --- | --- | --- |
| R7/R14 (tablas móvil + `scope`) | `mobile tables: …`, `tables: every table header declares scope='col'` | GREEN + smoke 390 |
| R10 (métricas) | `election detail: 2-column KPI grid and no duplicated turnout block` | GREEN + KPI 2 columnas |
| R14/R15 (títulos/portada/barras) | `election detail: unique 'Resultados nacionales'…`, `home page: seat-only results…` | GREEN + smoke |
| R7 (índice) | `elecciones page: no duplicated type badge…` | GREEN |
| R2/R3 (shell/contraste/táctil) | `app-shell: sidebar subtitle…`, `site-nav: …44x44`, `app-shell and button: svh…` | GREEN |
| R5/R9 (portada/404) | `home page: …`, `not-found page: …` | GREEN |
| R1/R4 (casa de estilo) | `card: no resting shadow` | GREEN |
| R11 (hemiciclo) | `seat-hemicycle: the majority guide paints above the seat dots` + R11 previos | GREEN + línea tras los puntos |
| R24 | suite hermética `cd web && pnpm test` | GREEN |

Sin commit, push ni operaciones git mutantes; cambios solo en el working tree.

---

## Cierre de observaciones del reviewer (2026-12-04)

- **Feature:** 23 `web_elections` (epic `web-sections`), rama
  `feature/web-elections` (sin cambios de rama), working tree sin commits.
- **Contrato:** `progress/tests_web_elections.md` §«Test contract — cierre de
  observaciones del reviewer», leído entero. SHA-256 de los 8 test files
  verificados **antes y después** contra su inventario: `hemicycle
  1d153644…`, `structure ee96b05f…`, `bff 4a6536df…`, `docs 7da84f95…`,
  `format 1aee8e85…`, `gold_contract 93f6c461…`, `gold_live bdc6168c…`,
  `logging c6ff8c54…`. Ningún test, fixture, snapshot, `tests.md` ni contrato
  editado.

### RED reproducido

`cd web && pnpm test` con `.env.local` (los 3 `gold_live` corren) → exit 1:

```text
ℹ tests 97
ℹ pass 92
ℹ fail 5
ℹ skipped 0
```

Fallos (los 5 del contrato, todos `AssertionError` de comportamiento ausente):

1. `splitSeatlessParties keeps seat holders visible and groups the rest` —
   `typeof splitSeatlessParties === 'undefined'`.
2. `election detail: the type is shown once (no badge above the h1)` — `<Badge>`
   de tipo sobre el `h1`.
3. `seat-hemicycle: the majority guide sits outside the dots and labels its
   threshold` — falta `majorityThreshold` tras la `<line>`.
4. `national-results-table: seatless candidatures fold into 'Otras
   candidaturas'` — no existe `splitSeatlessParties`/`<details>`.
5. `lib modules never import from app/api` — `lib/hemicycle.ts` importa
   `../app/api/_lib/{elections,gold}.ts`.

### Cambios por archivo (mínimo)

- **`web/lib/dto.ts` (nuevo):** tipos compartidos `ElectionSummaryDto`,
  `NationalPartyStandingDto`, `NationalResult` y `NationalSeat`. Son las mismas
  formas; el contrato JSON de la BFF no cambia.
- **`web/lib/hemicycle.ts`:** importa los tipos desde `./dto.ts` (sin ciclo a
  `app/api/`) y exporta `splitSeatlessParties(standings)` con la firma del
  contrato: `withSeats = seats > 0`, `seatless = seats === 0`, orden preservado.
- **`web/app/api/_lib/gold.ts`:** `NationalResult`/`NationalSeat` viven en
  `lib/dto.ts` y se re-exportan desde `gold.ts` (misma superficie pública).
- **`web/app/api/_lib/elections.ts`:** re-exporta `ElectionSummaryDto` y
  `NationalPartyStandingDto` desde `lib/dto.ts` (misma superficie pública) e
  importa los tipos de fila desde allí.
- **`web/app/elecciones/[id]/page.tsx`:** eliminado el `<Badge>` de tipo sobre
  el `h1`; el `h1` sigue siendo `electionName ?? formatElectionType(...)`; el
  subtítulo muestra el tipo solo si hay `electionName` y, si no, solo la fecha.
- **`web/components/seat-hemicycle.tsx`:** importa el DTO desde `lib/dto.ts`; la
  guía `<line>` sigue fuera del `layout.dots.map` (después del arco) y añade un
  `<text>` SVG visible junto a la guía con `formatInteger(layout.majorityThreshold)`
  (sin el literal `176`). Se conservan badge, contador y leyenda.
- **`web/components/national-results-table.tsx`:** usa `splitSeatlessParties`;
  las filas `withSeats.map` quedan siempre visibles y las `seatless.map` dentro
  de un `<details>` nativo con `<summary>Otras candidaturas ({seatless.length})</summary>`
  (sin JS; el `<summary>` es el control accesible y el detalle se abre por teclado
  o puntero).
- **`web/components/{seat-hemicycle,national-results-chart,national-results-table}.tsx`:**
  el import del DTO pasa de `@/app/api/_lib/elections.ts` a `@/lib/dto.ts`.

### GREEN + lint + build + init

- `cd web && pnpm test` → **97 tests, 97 pass, 0 fail, 0 skip**, exit 0.
- `cd web && pnpm lint` → exit 0, sin warnings.
- `cd web && pnpm exec tsc --noEmit` → exit 0.
- `cd web && pnpm build` → exit 0 (Next 16.5.0, sin el aviso de seguridad).
- `./init.sh` → **harness ready** (18 warnings preexistentes de specs antiguos;
  `ruff`, `pytest`, `web tests`, `web lint` y `alembic check` verdes).

### Smoke visual (1440 y 390, Chrome headless contra `next dev` + Postgres local)

Método: Chrome 158 headless por CDP, `Emulation.setDeviceMetricsOverride` y
`Page.captureScreenshot`; misma página `/elecciones/13` a 1440×900 y 390×844.
El dev server se cerró al terminar (incluido el que ocupaba el puerto 3000).

- **Cabecera:** `h1 = "Congreso"` y subtítulo `"23 de julio de 2023"` (sin tipo
  duplicado); `innerText` de la página contiene «Congreso» **una sola vez**
  (el segundo match del HTML es el payload RSC, no texto visible).
- **Hemiciclo:** `<svg>` con el umbral `176` como `<text>` visible junto a la
  guía, fuera del arco de puntos; badge «Mayoría absoluta: 176» y contador
  central intactos.
- **«Otras candidaturas»:** el `<summary>` muestra el recuento real
  `(48)` (59 candidaturas, 11 con escaño, 48 sin escaño; el «44» del enunciado
  era una estimación previa). Al pulsar el `summary`, `details.open === true` y
  se ven las 48 filas (primera: PACMA), a 1440 y a 390.
- **Sin overflow horizontal:** `scrollWidth === innerWidth` en ambos viewports
  (1425/1440 y 390/390).

### Trazabilidad de este ciclo

| R | Test | Estado |
| --- | --- | --- |
| R7, R9 | `election detail: the type is shown once (no badge above the h1)` | ✅ |
| R11 | `seat-hemicycle: the majority guide sits outside the dots and labels its threshold` | ✅ |
| R14 | `splitSeatlessParties keeps seat holders visible and groups the rest`; `national-results-table: seatless candidatures fold into 'Otras candidaturas'` | ✅ |
| R18, R24 | `lib modules never import from app/api` | ✅ |

Sin commit, push ni operaciones git/gh mutantes; todo queda en el working tree.

---

## Barras >3 % nacional (2026-12-04)

Petición directa del usuario sobre R14/R20: el gráfico «Votos por candidatura»
y `voteBars` de series solo muestran candidaturas con **`pct` estricto > 3 %
nacional**; la tabla no cambia. Contrato:
`progress/tests_web_elections.md#test-contract--barras-3--nacional-2026-12-04`.

### RED (antes de editar)

`cd web && pnpm test` → exit 1, **101 tests / 95 pass / 6 fail / 0 skips**
(idéntico al contrato):

- `series voteBars use the >3% national helper` (`bff.test.ts:234`)
- `handleGetElectionSeries returns 200 with the seat and turnout payload` (`bff.test.ts:562`)
- `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` (`bff.test.ts:613`)
- `selectNationalBarParties keeps only parties strictly above 3% by votes` (`hemicycle.test.ts:367`)
- `selectNationalBarParties returns an empty list and accepts a custom threshold` (`hemicycle.test.ts:441`)
- `national-results-chart: BarChart inside ChartContainer with an empty state` (`structure.test.ts:522`)

### Cambios (mínimos, solo producción)

- `web/lib/hemicycle.ts`: nuevo `selectNationalBarParties(standings, minPct = 3)`
  → `filter(pct !== null && pct > minPct)` + orden `votes DESC`, `partyName ASC`,
  `partyId ASC`; `filter` devuelve copia, no muta; `[]` → `[]`.
  `selectVoteBarParties` intacto.
- `web/components/national-results-chart.tsx`: importa y usa
  `selectNationalBarParties(standings)`.
- `web/app/api/_lib/elections.ts`: importa `selectNationalBarParties` y
  `voteBars: selectNationalBarParties(merged)`.
- Sin tocar tabla, `ui/table.tsx`, páginas, DTO, API ni esquema.

### GREEN + lint

- `cd web && pnpm test` → **101 tests / 101 pass / 0 fail / 0 skips**, exit 0.
- `cd web && pnpm lint` → exit 0, sin warnings.

### SHA-256 de tests (intactos, coinciden con el contrato)

```
63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757  bff.test.ts
aa21e01539bc9959af6b3e41a587544ad230796e60f34482d854dbf947fb43c4  hemicycle.test.ts
d37d0a2dc2aa840b6ec31256020ddaedfb06387cfcf25cc509436627ce7aaba6  structure.test.ts
7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d  docs.test.ts
1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf  format.test.ts
93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b  gold_contract.test.ts
bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a  gold_live.test.ts
c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10  logging.test.ts
```

Inventario sin altas ni bajas (8 `.test.ts`, sin assets). Ningún test,
`specs/023_web_elections/tests.md` ni el contrato modificados.

### Trazabilidad

| R | Test | Estado |
| --- | --- | --- |
| R14 | `selectNationalBarParties keeps only parties strictly above 3% by votes`; `selectNationalBarParties returns an empty list and accepts a custom threshold`; `national-results-chart: BarChart inside ChartContainer with an empty state`; `national results tables ignore the >3% bar filter` | ✅ |
| R20 | `series voteBars use the >3% national helper`; `handleGetElectionSeries returns 200 with the seat and turnout payload`; `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` | ✅ |

Sin commit, push ni operaciones git/gh mutantes; cambios en el working tree.

## Verificación final tras todas las correcciones (leader, 2026-12-04)

Tras la corrección de tipos del test (`web/tests/hemicycle.test.ts`, `seats: 0`)
y con los cambios de barras >3 %, colores en BD y espaciado de tablas ya en el
working tree, el leader re-ejecutó la puerta completa:

- `cd web && pnpm exec tsc --noEmit` → **exit 0** (0 errores).
- `cd web && pnpm test` → **101 tests, 101 pass, 0 fail, 0 skip**.
- `cd web && pnpm lint` → OK.
- `cd web && pnpm build` → **exit 0** (Next 16.5.0, sin aviso de seguridad).
- `./init.sh` → `harness ready` (18 warnings preexistentes).

Queda corregida la afirmación previa de build en verde: ahora está re-ejecutado
con el estado final del árbol, no solo al principio del ciclo.

## Ajuste de barras (2026-12-04)

`national-results-chart.tsx`: alto del gráfico `340px → 240px`, `barSize={32}` fijo (medido en DOM: 4 barras de 32 px) y subtítulo «Candidaturas que superan el 3 % de los votos.»; `pnpm test` 101/101, `pnpm lint` y `tsc --noEmit` verdes; capturas 1440 y 390 verificadas.

`isAnimationActive={false}` en el `<Bar>` (no hay `<Pie>` en este componente): el 2026-12-04, con Chrome headless contra `next dev`, en la primera aparición del SVG (t≈378 ms tras `load`) las 4 barras ya miden su ancho final (`719/689/269/268 × 32 px`) y el contenedor 240 px, sin crecimiento posterior (mismos valores a t≈2460 ms); `pnpm test` 101/101, `pnpm lint` y `tsc --noEmit` verdes. Chunk compilado verificado con `isAnimationActive: false`.

## Filas enlazadas (2026-12-04)

Contrato: `progress/tests_web_elections.md` §«Test contract — Filas enlazadas»
(leído íntegro). Alcance: solo `web/app/elecciones/page.tsx`. Sin cambios en
tests, `specs/023_web_elections/tests.md`, `web/package.json`, BFF ni estado de
la feature; ningún comando git/gh mutante.

### RED reproducido (antes de producción)

`cd web && pnpm test` → **exit 1**, 102 tests / 101 pass / 1 fail:

```text
✖ elecciones page: each row is one stretched link with hover and focus feedback
  AssertionError [ERR_ASSERTION]: un único href /elecciones/${…} por fila (no dos enlaces)
  2 !== 1
```

`cd web && pnpm exec tsc --noEmit` → exit 0. SHA-256 de los 8 tests coincidentes
con el inventario (`structure.test.ts` = `babfae1e…`).

### Cambio (mínimo)

`web/app/elecciones/page.tsx`, dentro de `elections.map`:

- `<TableRow className="relative group hover:bg-surface-container/60 focus-within:outline-none focus-within:ring-2 focus-within:ring-ring">`.
- Un único `<Link>` (celda del nombre) con
  `aria-label={`Resultados de <elección>`}` y
  `className="flex flex-col gap-1 after:absolute after:inset-0 after:content-['']"`;
  texto, fecha móvil y badge condicional siguen dentro del enlace.
- Eliminado el segundo `<Link>` «Ver …» de la última celda; la flecha queda como
  `<ArrowRight aria-hidden className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />`.
- Sin cambios en fecha de escritorio, participación, `scope="col"`, estado vacío
  ni frontera BFF.

### SHA-256 de tests (contrato vs. después)

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/structure.test.ts` | `babfae1e4ca5cbd68496d2d4f0a522c4b18c41e8d37e21e5a72a846ae0380d65` | intacto |
| `web/tests/bff.test.ts` | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` | intacto |
| `web/tests/docs.test.ts` | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` | intacto |
| `web/tests/format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | intacto |
| `web/tests/gold_contract.test.ts` | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` | intacto |
| `web/tests/gold_live.test.ts` | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` | intacto |
| `web/tests/hemicycle.test.ts` | `41095f203416e3ad76668b8959a7605bc5eb9b2e2512d4b22c8c7e549bbc8426` | intacto |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | intacto |

### GREEN + lint + tsc

- `cd web && pnpm test` → **exit 0**, 102 tests / 102 pass / 0 fail / 0 skip.
- `cd web && pnpm lint` → OK (sin salida).
- `cd web && pnpm exec tsc --noEmit` → **exit 0**.
- `./init.sh` → `[OK] harness ready (18 warning(s))` (warnings preexistentes).

### Trazabilidad

| R | Test | Estado |
| --- | --- | --- |
| R7 | `elecciones page: each row is one stretched link with hover and focus feedback` | ✅ |

Sin commit ni push; cambios en el working tree.

---

## Escala adaptativa y tooltip (2026-12-04)

- **Feature:** `id 23` `web_elections`, rama `feature/web-elections` (sin cambios de rama, sin commits ni git/gh).
- **Contrato leído entero:** `progress/tests_web_elections.md` (secciones «Escala de barras 0–50 %», «Ampliación — mini-barras adaptativas» y «Ampliación — tooltip de votos en es-ES»).

### RED reproducido (antes de editar producción)

```sh
cd web && pnpm test
```

Exit **1**: `106 tests / 101 pass / 5 fail / 0 skipped` (coincide con el contrato):

- `computeVoteBarDomainMax keeps a 0-50% axis and rounds up in tens above 50` (`hemicycle.test.ts:510`) — `'undefined' !== 'function'`
- `computeVoteBarWidthPct scales the mini bars against the adaptive domain` (`hemicycle.test.ts:563`) — `'undefined' !== 'function'`
- `national-results-chart: BarChart inside ChartContainer with an empty state` (`structure.test.ts:522`) — falta `computeVoteBarDomainMax`
- `national-results-chart: tooltip formats votes in es-ES with a 'votos' suffix` (`structure.test.ts:600`) — falta `formatInteger` de `@/lib/format.ts`
- `national-results-table: mini bars use the adaptive 0-50% scale` (`structure.test.ts:647`) — falta `computeVoteBarDomainMax`

### Cambios (mínimos, solo producción)

1. **`web/lib/hemicycle.ts`:**
   - `computeVoteBarDomainMax(standings): number`: ignora `pct` nulos/no finitos; devuelve `50` si no hay `pct` o si el máximo es `<= 50`; si supera `50`, devuelve `Math.ceil(maxPct / 10) * 10`.
   - `computeVoteBarWidthPct(pct: number | null, domainMax: number): number`: devuelve `0` si `pct` es nulo/`<= 0`/no finito o `domainMax <= 0`/no finito; si no, `Math.min(100, (pct / domainMax) * 100)`.
2. **`web/components/national-results-chart.tsx`:**
   - Añade `pct: party.pct` a cada punto de `data` e importa `formatInteger`/`formatPercent` de `@/lib/format.ts`, `computeVoteBarDomainMax` de `@/lib/hemicycle.ts` y `LabelList` de `recharts`.
   - `<XAxis type="number" dataKey="pct" domain={[0, computeVoteBarDomainMax(parties)]} hide />`.
   - `<Bar dataKey="pct" name="Votos" radius={4} barSize={32} isAnimationActive={false}>` con `<LabelList dataKey="pct" position="right" className="fill-foreground text-xs font-medium tabular-nums" formatter={function formatPctLabel(value) { ... formatPercent(value) ... }} />` (función `function`, sin `=>`, para no truncar el regex `<LabelList\b[^>]*>` de `structure.test.ts` y respetar `LabelFormatter`), y `margin.right` ampliado a `56` para que los rótulos `XX,XX %` no se recorten.
   - `<ChartTooltipContent hideLabel className="min-w-0 font-medium tabular-nums" formatter={function formatVotesTooltip(value, _name, item) { ... formatInteger(Number(rawVotes)) votos ... }} />`: lee `item.payload.votes` (como la barra usa `dataKey="pct"`, `value` trae el porcentaje, mientras `item.payload.votes` trae los votos reales) y devuelve `${formatInteger(Number(rawVotes))} votos` (`8.161.117 votos`, sin prefijo «Votos» pegado ni formato inglés). Usa expresión `function` sin `=>` para pasar el extractor `<ChartTooltipContent\b[^>]*>` de `structure.test.ts`.
3. **`web/components/national-results-table.tsx`:**
   - Calcula `const domainMax = computeVoteBarDomainMax(standings);` con todas las `standings` (incluidas las agrupadas en «Otras candidaturas») y lo pasa a `PartyRow`.
   - Reemplaza el cálculo directo sobre 100 por `width: `${computeVoteBarWidthPct(party.pct, domainMax)}%`` manteniendo cifras reales, `formatPercent(party.pct)` y el layout intacto.

### SHA-256 de tests (intactos vs. contrato)

`find web/tests -type f | sort` sigue devolviendo exactamente los 8 `.test.ts`:

| Path | SHA-256 | Estado |
| --- | --- | --- |
| `web/tests/bff.test.ts` | `63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757` | intacto |
| `web/tests/docs.test.ts` | `7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d` | intacto |
| `web/tests/format.test.ts` | `1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf` | intacto |
| `web/tests/gold_contract.test.ts` | `93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b` | intacto |
| `web/tests/gold_live.test.ts` | `bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a` | intacto |
| `web/tests/hemicycle.test.ts` | `ea1211b99ebc3d22bfc427813a91efdab29b79ce5d5f4bf4375b5023a077476b` | intacto |
| `web/tests/logging.test.ts` | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` | intacto |
| `web/tests/structure.test.ts` | `19bb40cfa1225831604a6848f7680aa8a5c9bd474e126cb0519833c192c97d36` | intacto |

Ningún test, `specs/**`, `docs/**`, `package.json` ni la base de datos fueron modificados.

### Verificación GREEN, lint, typecheck, build e init

- `cd web && pnpm test` → **exit 0**: `106 tests, 106 pass, 0 fail, 0 skipped` (con `web/.env.local`).
- `cd web && pnpm lint` → **exit 0** (sin errores ni warnings).
- `cd web && pnpm exec tsc --noEmit` → **exit 0**.
- `cd web && pnpm build` → **exit 0** (Next.js 16.5.0 Turbopack, todas las rutas compiladas).
- `./init.sh` → **exit 0**: `[OK] harness ready (18 warning(s))` (`ruff check`, `ruff format`, `pytest` 381 passed, `web tests` 106 passed, `web lint` OK, `alembic check` OK).

### Smoke Chrome headless y capturas (`progress/chart_scale/`)

Ejecutado contra el `next dev` del usuario en `http://localhost:3000/elecciones/13` (sin detenerlo ni modificarlo) con Google Chrome headless por CDP:

- **1440×900 (`elecciones_13_1440_chart_tooltip.png`, `elecciones_13_1440_table.png`, `elecciones_13_1440_full.png`):**
  - `innerWidth: 1440`, `scrollWidth: 1425` (sin desbordamiento horizontal).
  - Gráfico: pista útil `849 px`; barra PP `561.36 px` (**66.12 %** del ancho del eje 0–50 %) con el rótulo `33,06 %` al final (también visibles PSOE `31,68 %`, VOX `12,38 %`, SUMAR `12,33 %`).
  - Tooltip (al pasar el puntero sobre la barra de PP): `visibility: "visible"`, texto exacto `"8.161.117 votos"` (sin «Votos» pegado ni coma inglesa).
  - Tabla: pista de `96 px`; mini-barra de PP `63.47 px` (`width:66.12%`, **66.11 %** medido en DOM), PSOE `60.81 px` (`63.36 %`), VOX `23.77 px` (`24.76 %`), SUMAR `23.67 px` (`24.66 %`).
- **390×844 (`elecciones_13_390_chart_tooltip.png`, `elecciones_13_390_table.png`, `elecciones_13_390_full.png`):**
  - `innerWidth: 390`, `scrollWidth: 390` (sin desbordamiento horizontal).
  - Gráfico: pista útil `134 px`; barra PP `88.60 px` (**66.12 %** del ancho) con `33,06 %` completamente visible dentro del SVG y del viewport; tooltip en hover `"8.161.117 votos"`.

Sin errores JS en los componentes modificados (únicamente el aviso previo de redondeo en la última cifra decimal de `<SeatHemicycle>` entre Node SSR y V8, fuera del alcance). Sin commits ni operaciones git/gh.

---

## Recorte ponytail (2026-12-04)

- **Feature:** `id 23` `web_elections`, rama `feature/web-elections` (sin cambios
  de rama), working tree sin commits ni operaciones git/gh mutantes.
- **Contrato leído entero:** `progress/tests_web_elections.md` §«Test contract —
  Recorte ponytail (2026-12-04)» (líneas 1625-1816). Alcance: solo producción;
  ningún test, `specs/023_web_elections/tests.md` ni el contrato editados.
- **SHA-256 de tests:** verificados antes y **después**; coinciden exactamente
  con el inventario del contrato:
  `hemicycle b0ea2ff65c05246bdfd49d531bb676336542f38560bf8be624856dad92bdbcc5`,
  `structure 29276ba4f639353d3d75ed361b9f485c3850a7d930aac505d3b35e07589176e9`,
  `bff 63706fbd567b5521d274b320233f7c25d183c262ebfc46229c0db8e6b79a1757`,
  `docs 7da84f95b83359edad686a5ae77433c1f5ccb41e4be5f9ae512518a57b466b4d`,
  `format 1aee8e8595245e6959095dc9e7bb4879a2de2bda48abc5cddd636c9a4c31dbcf`,
  `gold_contract 93f6c461f7d38ef3149f275bf3cfb11564c1a2dc686a839c5fc806f28a88dc4b`,
  `gold_live bdc6168c6259f9970667dd52d10c2773d77788c65efc9f9e27c1b9b865c9043a`,
  `logging c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10`.
  Inventario: exactamente los 8 `.test.ts`, sin altas ni bajas.

### RED reproducido

`cd web && pnpm test` → **exit 1**, 106 tests con **3 fallos** (coincide con el
contrato 106/103/3/0, `.env.local` presente):

```text
✖ home page: seat-only results and no 'Última elección' eyebrow
  AssertionError: usa splitSeatlessParties
✖ national results tables ignore the >3% bar filter
  AssertionError: la portada mantiene la agrupación por escaños para su tabla
✖ BFF: DTOs are not re-exported and detail/series share loadElectionContext
  AssertionError: gold.ts ya no re-exporta NationalResult/NationalSeat
```

`cd web && pnpm exec tsc --noEmit` → exit 0.

### Cambios (solo producción) y líneas antes → después

| Archivo | Antes | Después | Cambio |
| --- | ---: | ---: | --- |
| `web/lib/hemicycle.ts` | 297 | 281 | eliminado `selectVoteBarParties` (15 líneas); `splitSeatlessParties` ya cubre el caso |
| `web/app/page.tsx` | 109 | 109 | `const { withSeats } = splitSeatlessParties(standings)`; `withSeats` a la tabla; import actualizado |
| `web/app/api/_lib/gold.ts` | 171 | 169 | eliminado `export type { NationalResult, NationalSeat }`; el `import type` interno se conserva |
| `web/app/api/_lib/elections.ts` | 181 | 193 | eliminados los re-exports de `TurnoutBreakdownDto`/`ElectionSummaryDto`/`NationalPartyStandingDto`; nuevo `loadElectionContext` (parse id + método + `getElectionById` + 404 + carga/fusión) usado por ambos handlers, que dejan de duplicar esos bloques (el helper tipado añade neto +12 líneas, pero la lógica queda en un solo sitio) |
| `web/app/api/_lib/params.ts` | 25 | 41 | nuevo `RouteParamsContext` + `readRouteParams(params, request)` → `{ rawId, rawMethod }` |
| `web/app/api/gold/elections/[id]/route.ts` | 25 | 27 | sin `RouteContext` local ni `new URL(...)`; usa `readRouteParams` |
| `web/app/api/gold/elections/[id]/series/route.ts` | 25 | 27 | idem |
| `web/components/national-results-chart.tsx` | 134 | 129 | eliminado el array `data` remapeado: `BarChart data={parties}` y `Cell fill={entry.partyColor ?? PARTY_FALLBACK_COLOR}`; se conservan `dataKey="pct"`, `LabelList dataKey="pct"`, `domain`, `barSize={32}`, animación off y orden |

`web/app/api/gold/elections/route.ts` no aplica (no tiene `params` ni `method`).
No se tocaron dependencias, `docs/**`, `.agents/**`, esquema ni BFF surface.

### GREEN + lint + typecheck + build + init

- `cd web && pnpm test` → **exit 0**: `106 tests, 106 pass, 0 fail, 0 skipped`.
- `cd web && pnpm lint` → exit 0.
- `cd web && pnpm exec tsc --noEmit` → **exit 0**.
- `cd web && pnpm build` → **exit 0** (Next 16.5.0 Turbopack; rutas `/`,
  `/elecciones`, `/elecciones/[id]`, `/api/gold/*` y `_not-found` compiladas).
- `./init.sh` → **exit 0**: `[OK] harness ready (18 warning(s))` (warnings
  preexistentes).

### Payload sin cambios (API real, `next start -p 3107` + Postgres local)

Comparado por forma y valores con `python3` (`urllib` + `json`):

- `GET /api/gold/elections/13` → 200 + `Cache-Control: no-store`; claves
  `election, summary, results, totalSeats, method`; `electionDate` ISO
  `"2023-07-23"`, `totalSeats 350`, `method "dhondt"`, 59 resultados; PP primero
  con 137 escaños; suma de escaños 350.
- `GET /api/gold/elections/13/series` → 200 + `no-store`; claves
  `electionId, method, totalSeats, majorityThreshold, seatChartMode, seats,
  voteBars, turnout`; `majorityThreshold 176`, `seatChartMode "circles"`,
  11 escaños (idénticos a los `results` con escaño), 4 `voteBars` (todos
  `pct > 3`), turnout `66.6 / 33.4`.
- Invariantes verificados por script: detalle 59 filas, series 11 escaños y 4
  barras, PP 137, 350 total, 176 mayoría. Misma forma y valores que el smoke de
  T11 (PP 137, PSOE 121, VOX 33, SUMAR 31).

### Smoke visual 1440

Chrome headless (CDP, 1440×900) contra el build servido en `:3107`:
4 barras recharts (PP 571 px, PSOE 547, VOX 214, SUMAR 213; proporción
33,06/31,68/12,38/12,33 intacta), tooltip visible al pasar el puntero por PP con
texto exacto **`8.161.117 votos`**, `innerWidth 1440 = scrollWidth 1440` (sin
overflow). Captura: `progress/chart_scale/ponytail_trim_1440.png`.

### Trazabilidad

| R | Test | Estado |
| --- | --- | --- |
| R14 | `home page: seat-only results and no 'Última elección' eyebrow`; `national results tables ignore the >3% bar filter` | ✅ |
| R18, R24 | `BFF: DTOs are not re-exported and detail/series share loadElectionContext` | ✅ |

Sin commit, push ni operaciones git/gh mutantes; todo en el working tree.

---

## Layout sin barras (2026-12-04)

Ciclo de la enmienda directa del usuario: `/elecciones/[id]` sin gráfico de
barras, hemiciclo + ficha compacta en una fila y tabla a ancho completo debajo.
Contrato de tests: sección «Layout sin barras» de
`progress/tests_web_elections.md`. No se tocaron tests, `specs/**` ni el contrato.

### RED reproducido y SHAs del contrato

`cd web && pnpm test` → **exit 1**, 103 tests / 95 pass / **8 fail** / 0 skipped.
Los 8 fallos son los del contrato (`voteBars` presente, ficha con 8 `<Card>`,
sin `lg:grid-cols-12`, tabla con gráfico, `selectNationalBarParties` exportado).

SHAs verificados antes y después de implementar (idénticos al contrato):

| Test | SHA-256 |
| --- | --- |
| `bff.test.ts` | `205799b7d566cdbc108fc88592d0cc7d74927eae1223374c066dde2132b584ab` |
| `hemicycle.test.ts` | `2fea68fd4c2ecc8385764a9a47a623d1282fc0c5b92a6f10369381a373414559` |
| `structure.test.ts` | `3ed70a3244ff06aca3d08ddf76f208471f092a945fcd21558281841fd02e8cc1` |

Los otros cinco (`docs`, `format`, `gold_contract`, `gold_live`, `logging`)
conservan su SHA del inventario.

### Cambios (solo producción y docs)

| Archivo | Cambio |
| --- | --- |
| `web/app/elecciones/[id]/page.tsx` | Eliminado `NationalResultsBarChart`; fila 1 `<section className="grid gap-4 lg:grid-cols-12">` con hemiciclo (`lg:col-span-8`) y ficha (`lg:col-span-4`); ficha = UNA `<Card>` con `<dl className="grid grid-cols-2 gap-x-4 gap-y-3">` y las 8 métricas como `<div><dt/><dd className="tabular-nums">valor + detalle</dd></div>`; tabla «Resultados nacionales» a ancho completo debajo (sin rejilla). Conserva back link, h1, badges, participación, hemiciclo, tabla y 404. |
| `web/components/national-results-chart.tsx` | **Eliminado** (ya no tiene consumidores). |
| `web/lib/hemicycle.ts` | Eliminado `selectNationalBarParties`; se conservan `computeVoteBarDomainMax` y `computeVoteBarWidthPct` (mini-barras de la tabla). |
| `web/app/api/_lib/elections.ts` | Eliminado `voteBars` del payload de series y su import de `selectNationalBarParties`. |
| `web/AGENTS.md` | Quitado `national-results-chart.tsx` de la lista de componentes. |
| `web/README.md` | Ruta del detalle sin «barras». |
| `docs/db/gold.md` | Sin cambios: no mencionaba `voteBars`. |

### GREEN + lint + typecheck + build

- `cd web && pnpm test` → **exit 0**: 103 tests, 103 pass, 0 fail, 0 skipped.
- `cd web && pnpm lint` → exit 0.
- `cd web && pnpm exec tsc --noEmit` → exit 0.
- `cd web && pnpm build` → exit 0 (Next 16.5.0 Turbopack; `/elecciones/[id]` y
  `/api/gold/elections/[id]/series` compiladas).
- Tests re-verificados por SHA-256 tras implementar: los 8 del contrato intactos.

### Smoke Chrome headless (dev del usuario en :3000, sin matarlo)

CDP con `Emulation.setDeviceMetricsOverride` + captura full-page en
`progress/layout/elections-13-1440.png` y
`progress/layout/elections-13-390.png`. Medido en el DOM real:

- **1440:** hemiciclo `x 312–1032` (8 col) y ficha `x 1048–1400` (4 col) en la
  misma fila (`y 238`), tabla debajo (`y 789`) y a ancho completo (mismo borde
  derecho que la rejilla); `innerWidth = scrollWidth = 1440`.
- **390:** hemiciclo y ficha apilados (sin solape), ficha con 8 métricas en 2
  columnas (`146px 146px`), tabla a ancho completo; `innerWidth = scrollWidth =
  390` (sin overflow horizontal).
- En ambos: sin «Votos por candidatura» ni gráfico de barras; un único
  «Resultados nacionales».
- `GET /api/gold/elections/13/series` → claves exactas `electionId,
  majorityThreshold, method, seatChartMode, seats, totalSeats, turnout`;
  `"voteBars" in body === false`.

### Trazabilidad

| R | Test | Estado |
| --- | --- | --- |
| R9 | `election detail page: force-dynamic Server Component over the BFF services`; `election detail: hemiciclo and ficha share a 12-column desktop row`; `election detail: results table spans the full width below the hemiciclo row` | ✅ |
| R10 | `election detail: compact single-card KPI grid with a 2-column dl` | ✅ |
| R11 | `seat-hemicycle: circles for >= 25, half-donut below and an empty state`; `election detail: hemiciclo and ficha share a 12-column desktop row` | ✅ |
| R14 | `election detail: unique 'Resultados nacionales' without the bar chart`; `results tables keep every candidature and the detail page has no bar chart`; `national-results-table: mini bars use the adaptive 0-50% scale`; `computeVoteBarDomainMax…`; `computeVoteBarWidthPct…` | ✅ |
| R20 | `handleGetElectionSeries returns 200 with the seat and turnout payload`; `handleGetElectionSeries maps the seat chart mode at the 25-seat threshold` | ✅ |

Sin commit, push ni operaciones git/gh mutantes; todo en el working tree.
- **Fix overflow móvil (2026-12-04):** `min-w-0` en los dos hijos de la rejilla (hemiciclo y ficha) y SVG del hemiciclo fluido (`h-auto w-full` con `viewBox`). Verificado por CDP en `/elecciones/13`: `scrollWidth === innerWidth` a 320/390/768/1440; SVG 308×166 a 390 y tope 520 a ≥768; a 390 la tabla muestra Candidatura, Escaños y % con Votos oculto (`display:none`). Capturas nuevas en `progress/layout/elections-13-{390,768,1440}.png`; `pnpm test` 103/103 (0 skips), lint y `tsc --noEmit` en 0.
- **Métrica Votantes sin coletilla (2026-12-04):** `detail: "participación"` eliminado y `detail` pasado a opcional en `metrics`, con render condicional del `<span>`; las otras 7 métricas conservan su detalle. CDP 1440: Votantes = `24.952.653` (sin «participación»), `scrollWidth = innerWidth = 1440`. Captura actualizada en `progress/layout/elections-13-1440.png`; `pnpm test` 103/103 (0 skips), lint, `tsc --noEmit` y `pnpm build` en 0.
- **Ficha a la altura del hemiciclo (2026-12-04):** wrapper `lg:col-span-4` con `h-full`, `Card className="h-full"` y `CardContent className="flex-1"`; `<dl>` con `h-full grid-cols-2 content-between` reparte las 8 métricas en vertical. CDP 1440: hemiciclo 474 px = ficha 474 px (mismos `bottom`), `scrollWidth = innerWidth = 1440`; a 390 sigue natural (474 / 338 apiladas) y sin overflow. Capturas actualizadas `progress/layout/elections-13-{1440,390}.png`; `pnpm test` 103/103 (0 skips), lint, `tsc --noEmit` y `pnpm build` en 0.
