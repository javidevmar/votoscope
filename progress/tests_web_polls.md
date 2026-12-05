# Test contract — feature 25 `web_polls` (corrección R29/T13, RED)

- **Feature:** `id 25` `web_polls` (epic `web-sections`), estado `in_progress`
  en `feature_list.json` tras la enmienda P0 (R28–R30).
- **Rama / checkout:** `feature/web-polls` en
  `/Users/javier/Developer/1poller`; working tree con T1–T13. Sin commits nuevos
  (el `test-generator` no commitea).
- **Spec aprobado:** `specs/025_web_polls/{requirements,design,tasks}.md` con las
  enmiendas del 2026-12-04, 2026-12-05 y P0 (`R1–R30`, aprobadas por el humano).
  No hay puerta abierta.
- **Origen:** `progress/review_web_polls.md` (CHANGES_REQUESTED final), required
  changes #1 (tests.md de T13 cerrado), #2 (R29) y #3 (nit de `max-sm:pr-6` en
  la cabecera).
- **Baseline de la corrección:** T13 GREEN **226 tests, 226 pass, 0 fail,
  exit 0**; `./init.sh` 0. Los 10 test files coinciden con la tabla final del
  contrato T13.
- **Alcance:** **solo tests** — cerrar la trazabilidad de T13 en
  `specs/025_web_polls/tests.md` y reforzar dos aserciones R29:
  `sondeos page: IndexTable rows link to /sondeos/[id] with the highlighted
  party` (estructura exacta del highlight en dos líneas) e
  `index-table: shadcn Card/Table, scoped headers and empty state`
  (`max-sm:pr-6` en la `<TableHead>` de la última columna de datos).
  **No** se toca producción, docs, BFF ni el resto de tests.
- **Archivos tocados por el `test-generator`:** `web/tests/structure.test.ts`,
  `specs/025_web_polls/tests.md` y este contrato. Sin dependencias, red ni
  commits.

## Comando, cwd y entorno

```sh
cd web && pnpm test
```

`pnpm test` = `node --env-file-if-exists=.env.local --test` (Node `v26.5.1`,
pnpm `10.28.0`). Tests herméticos (`node:fs` sobre el texto fuente); el live no
se altera.

Comprobaciones adicionales:

```sh
cd web && pnpm exec tsc --noEmit   # exit 0
cd web && pnpm lint                # exit 0 (ESLint limpio)
```

## RED real de esta corrección

### Antes de editar (T13 GREEN 226/226)

```text
cd web && pnpm test — exit code 0
ℹ tests 226
ℹ pass 226
ℹ fail 0
```

### Después de reforzar las aserciones R29

```text
cd web && pnpm test — exit code 1
ℹ tests 226
ℹ pass 224
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 504.646666
```

Salida completa: `/private/var/folders/q3/jvgndl9x3l563dsqp_c7gnc40000gn/T/opencode/web-polls-t13-correction-red.txt`.
Los **2 fallos son `AssertionError`** por R29 aún sin alinear (no hay errores
de sintaxis, imports ni entorno):

| Archivo | Test | Fallo |
| --- | --- | --- |
| `web/tests/structure.test.ts` | `sondeos page: IndexTable rows link to /sondeos/[id] with the highlighted party` | `AssertionError: la celda highlight debe incluir gap-0.5`: el código actual apila cuatro hijos flex (punto, partido, %, escaños) en vez de las dos líneas aprobadas |
| `web/tests/structure.test.ts` | `index-table: shadcn Card/Table, scoped headers and empty state` | `AssertionError: la cabecera conoce el índice de la última columna`: la `<TableHead>` de la última columna de datos no recibe `max-sm:pr-6` (la celda sí) |

Mensajes literales:

```text
✖ index-table: shadcn Card/Table, scoped headers and empty state
  AssertionError [ERR_ASSERTION]: la cabecera conoce el índice de la última columna

✖ sondeos page: IndexTable rows link to /sondeos/[id] with the highlighted party
  AssertionError [ERR_ASSERTION]: la celda highlight debe incluir gap-0.5
```

### Histórico T13

El ciclo T13 original quedó cerrado en GREEN 226/226 tras su RED
**226/210/16** (`ScopeSummaryCard`, `ElectionScopeView`, `IndexTable`/`/sondeos`,
`PollsPagination`, `ResultsTable`, `SeatChart`, mayoría y BFF). Esta corrección
solo refuerza R29; no reabre esos contratos.

## Contrato por archivo

### `web/tests/structure.test.ts` (67 tests; 2 actualizados, sin altas)

1. `sondeos page: IndexTable rows link to /sondeos/[id] with the highlighted
   party` (R29):
   - extrae el bloque `highlight: highlight ? (…` y exige el contenedor
     `flex flex-col items-end gap-0.5 tabular-nums sm:flex-row sm:items-center
     sm:justify-end sm:gap-2`;
   - fila superior: grupo `inline-flex … max-w-full` con punto (`size-2`,
     `PARTY_FALLBACK_COLOR`) + `highlight.partyName`;
   - fila inferior: grupo `text-xs … text-muted-foreground … sm:text-sm` con
     `formatPercent(…)` y `formatSeatsRange(…)`, separador
     `<span aria-hidden className="sm:hidden">·</span>` entre ambos;
   - el partido aparece antes del `%` en el bloque.
2. `index-table: shadcn Card/Table, scoped headers and empty state` (R29):
   - la `<TableHead>` de la última columna de datos conoce su índice
     (`index === columns.length - 1`);
   - lleva `max-sm:pr-6` (además de la `<TableCell>`, que ya lo tenía);
   - conserva el 100 % de `scope="col"` y el resto del contrato de T4/T13.

### `specs/025_web_polls/tests.md` (trazabilidad)

- Cabecera, fila T13 y notas pasan a **T13 RED 226/210/16 → GREEN 226/226**,
  `./init.sh` 0, T13 `[x]`, sin «RED actual»/«RED pendiente».
- La fila R29 documenta la estructura exacta del highlight en dos líneas y
  `max-sm:pr-6` en cabecera **y** celda.
- Se conservan las tablas R1–R30 y T1–T13.

### Resto de la suite (intacto)

- `web/tests/{bff,docs,format,gold_contract,gold_live,hemicycle,logging,polls,territory}.test.ts`
  sin cambios (SHA T13).
- Sin fixtures, snapshots ni assets.

## Trazabilidad `R<n>` → tests de este ciclo

- **R29** → `sondeos page: IndexTable rows…` y `index-table: shadcn
  Card/Table…` (`web/tests/structure.test.ts`).
- R28/R30 y el resto de R1–R27 se mantienen cubiertos por T13 sin cambios.
  La tabla completa vive en `specs/025_web_polls/tests.md`.

## Inventario de propiedad — baselines y estado final

No existen fixtures, snapshots ni assets de test. SHA-256 calculado con
`shasum -a 256` sobre los bytes reales. Baseline = cierre T13 (226/226).

### Baseline de la corrección = T13 final

| Path | Bytes | SHA-256 baseline |
| --- | --- | --- |
| `web/tests/bff.test.ts` | 87979 | `3ec8e7f7f062b4880cc76ff678ee72d93443af13e03d2a7a2b766f28d5e74a50` |
| `web/tests/docs.test.ts` | 18282 | `23456b047769efb495f91ee0214ee0db1ae6dfc0e2394bf6a77e4f39f4b8ecc9` |
| `web/tests/format.test.ts` | 5258 | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` |
| `web/tests/gold_contract.test.ts` | 21796 | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` |
| `web/tests/gold_live.test.ts` | 23558 | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` |
| `web/tests/hemicycle.test.ts` | 20423 | `6d42cc13e11c3b498b1ba4ba41b997c19bf01653d5baab3546b7f188479b5ead` |
| `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| `web/tests/polls.test.ts` | 37282 | `f3b4a82bb4f8e985146e2b4ff4a3ffa3b1c06527f424f2dcdca0efd8ab31b0bb` |
| `web/tests/structure.test.ts` | 103510 | `1795596bb43a74a014e8fd3b59272df4a99da536f99625063aa1ed1ac9492643` |
| `web/tests/territory.test.ts` | 22818 | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

### Estado FINAL de este ciclo (bytes escritos por el `test-generator`)

| Acción | Path | Bytes | SHA-256 final |
| --- | --- | --- | --- |
| sin cambios | `web/tests/bff.test.ts` | 87979 | `3ec8e7f7f062b4880cc76ff678ee72d93443af13e03d2a7a2b766f28d5e74a50` |
| sin cambios | `web/tests/docs.test.ts` | 18282 | `23456b047769efb495f91ee0214ee0db1ae6dfc0e2394bf6a77e4f39f4b8ecc9` |
| sin cambios | `web/tests/format.test.ts` | 5258 | `dce45db38947cd8b79787a78ba75b62410ac84341e716cf2a1a31e77eec4d1ec` |
| sin cambios | `web/tests/gold_contract.test.ts` | 21796 | `769d3219a461be565e25a00e6e553957e325c0e268f19efefbc6b5bd57dc49ab` |
| sin cambios | `web/tests/gold_live.test.ts` | 23558 | `11a8f49274d03510b7fb8bab2e4afd60330b1766c1016592b82d597ba1f26314` |
| sin cambios | `web/tests/hemicycle.test.ts` | 20423 | `6d42cc13e11c3b498b1ba4ba41b997c19bf01653d5baab3546b7f188479b5ead` |
| sin cambios | `web/tests/logging.test.ts` | 3172 | `c6ff8c542a9c22a8907471dfc6561f37cada2b702f38d0fd94da28d40ddbac10` |
| sin cambios | `web/tests/polls.test.ts` | 37282 | `f3b4a82bb4f8e985146e2b4ff4a3ffa3b1c06527f424f2dcdca0efd8ab31b0bb` |
| modificar | `web/tests/structure.test.ts` | 106130 | `4b1ff20479c6787a8e40bb26a55416ae5e95d14a0627b7e617797266a2a20565` |
| sin cambios | `web/tests/territory.test.ts` | 22818 | `6dea22b60805160a830738f1a53acd0e08d35f0e917e985cd212041f2c946f3e` |

- **Altas de ficheros:** ninguna. **Bajas:** ninguna. Sin fixtures/snapshots/
  assets.
- **Altas/bajas dentro de ficheros:** ninguna; se refuerzan 2 aserciones.
  Total 226 tests antes y después; 2 en rojo en esta corrección.
- Los nueve ficheros sin cambios conservan exactamente el SHA baseline.
- `specs/025_web_polls/tests.md` (refrescado para T13 cerrado) mide **23916**
  bytes con SHA-256
  `51891ac9aa7cb07ee52daf9332c575e0deca4c9207deb78a526dbf48e52f48d3`.
- Cualquier corrección futura debe refrescar la tabla final y la evidencia.

## Fallos esperados para el implementer (corrección R29)

Debe tocar **solo producción** hasta GREEN (sin tocar tests ni este contrato):

1. `web/app/sondeos/page.tsx`: alinear `highlight` con la estructura aprobada de
   dos líneas:
   ```tsx
   <span className="flex flex-col items-end gap-0.5 tabular-nums sm:flex-row sm:items-center sm:justify-end sm:gap-2">
     <span className="inline-flex max-w-full items-center gap-1.5 sm:gap-2">
       <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: highlight.partyColor ?? PARTY_FALLBACK_COLOR }} />
       <span className="truncate">{highlight.partyName}</span>
     </span>
     <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-2 sm:text-sm">
       <span>{formatPercent(highlight.pct)}</span>
       <span aria-hidden className="sm:hidden">·</span>
       <span>{formatSeatsRange(highlight.seatsMin, highlight.seatsMax)}</span>
     </span>
   </span>
   ```
2. `web/components/index-table.tsx`: la `<TableHead>` de la última columna de
   datos añade `(column, index)` y `index === columns.length - 1 && "max-sm:pr-6"`
   (simétrico con la `<TableCell>`).
3. Reproducir este RED (226/224/2) antes de editar, aplicar el mínimo y ejecutar
   `cd web && pnpm test` → **226/226**, `pnpm lint`/`tsc --noEmit`/`build` y
   `./init.sh` en `0`.

## Cobertura y límites

- **Cubierto:** estructura exacta del highlight móvil de `/sondeos` y
  `max-sm:pr-6` en la cabecera de la última columna de `IndexTable`.
- **No cubierto:** la implementación GREEN de esta corrección; el resto de T13
  queda cerrado y sin cambios.
