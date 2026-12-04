# Espaciado horizontal y alineación de tablas — `web`

Fecha: 2026-12-04 · Rama `feature/web-elections` · Servidor verificado: `http://localhost:3000` (Postgres local).

## 1. Diagnóstico (antes)

Mediciones reales en Chrome headless (1440×900 y 390×844, `getBoundingClientRect` / `getComputedStyle`) sobre `/`, `/elecciones` y `/elecciones/13`:

1. **Márgenes laterales rotos (8 px frente a 24 px del resto de tarjetas):**
   - Todas las tarjetas del sistema (`CardHeader` / `CardContent` en `web/components/ui/card.tsx`) usan `px-6` (**24 px**).
   - Las tres tablas envuelven `<Table>` en `<CardContent className="px-0">` para que los divisores de fila vayan de borde a borde, pero `TableHead` y `TableCell` en `web/components/ui/table.tsx` solo aplicaban `px-2` (**8 px**). El contenido de la primera y la última columna quedaba pegado al borde de la tarjeta (16 px desplazado respecto al borde izquierdo de las tarjetas KPI, el hemiciclo y el gráfico de barras).
   - En `/elecciones/13`, `<summary>` («Otras candidaturas (48)») tenía `px-4` (**16 px**), generando tres bordes izquierdos distintos en la misma página (24 px, 16 px y 8 px).
2. **Reparto desigual de anchos en «Resultados nacionales» (`table-layout: auto`):**
   - A 1440 px (`1086 px` útiles), la columna `%` absorbía **407,5 px (37,5 %)** —más que la columna de identidad `Candidatura` (**320,3 px / 29,5 %**)— por llevar la barra de 96 px + cifra, dejando un hueco vacío de ~240 px entre `Votos` y la barra de `%`.
   - En `<details>` abierto («Otras candidaturas (48)»), la segunda tabla calculaba anchos propios: `Candidatura` 467,2 px / `Escaños` 67,1 px / `Votos` 166,0 px / `%` 385,7 px. Las columnas numéricas quedaban desalineadas **51 px** en `Escaños` y **22 px** en `Votos` a 1440 px (y **15 px** en `Escaños` a 390 px) respecto a las filas con escaño.
3. **Deriva horizontal de la barra de `%`:**
   - El porcentaje (`33,06 %` vs `1,89 %`) se pintaba como nodo de texto sin ancho mínimo dentro de `flex justify-end gap-3`: las filas de una sola cifra entera desplazaban la pista gris de 96 px ~8,5 px hacia la derecha respecto a las de dos cifras.
4. **Jerarquía de cabecera y densidad de fila (`references/app-screens.md` §7):**
   - `TableHead` usaba 14 px en `text-foreground` (mismo peso y tinta que los datos) y las filas tenían `p-2` (37 px de altura), con el mismo color de borde `#e2e8f0` en cabecera y filas en lugar de aprovechar el token `--border-subtle` (`#f1f5f9`) de Stitch.
   - `Card` en `NationalResultsTable` mantenía `py-6`, dejando una banda blanca vacía de 24 px debajo de `<summary>` («Otras candidaturas»).

## 2. Cambios realizados y archivos tocados

Solo se editaron **2 archivos** (sin tocar `web/app/**`, `web/tests/**`, `specs/**`, `docs/**`, `package.json` ni la base de datos):

- [`web/components/ui/table.tsx`](../web/components/ui/table.tsx)
  - `TableHead` y `TableCell`: padding lateral exterior `first:pl-6 last:pr-6 sm:first:pl-6 sm:last:pr-6` (**24 px** en ambos lados en todos los anchos, coincidiendo con `CardHeader`/`CardContent` `px-6`), padding interior `px-2 sm:px-4` (8 px en móvil, 16 px desde `sm`). Esto corrige automáticamente las **tres tablas** (`/`, `/elecciones` y `/elecciones/[id]`) sin tocar `web/app/elecciones/page.tsx`.
  - `TableHead`: `h-11 text-xs font-medium text-muted-foreground` (12 px en sentence case, `#475569` con contraste 7,58:1 sobre blanco, según `app-screens.md` §7.2).
  - `TableCell`: `py-3` (altura de fila de una línea de **45 px**, mediana de `app-screens.md` §7.1 y objetivo táctil ≥ 44 px).
  - `TableHeader` / `TableBody`: borde de cabecera `[&_tr]:border-border` (`#e2e8f0`) sin hover gris (`[&_tr]:hover:bg-transparent`), y divisores de cuerpo `[&_tr]:border-border-subtle` (`#f1f5f9`, token existente de Stitch).
- [`web/components/national-results-table.tsx`](../web/components/national-results-table.tsx)
  - `<Card className="overflow-hidden py-0">` para eliminar el espacio muerto sobre la cabecera y bajo `<details>`.
  - `<Table className="table-fixed">` con `<ResultsColGroup />` compartido en **ambas tablas** (con escaño y dentro de `<details>`):
    - `Candidatura`: fluido (`auto`, toma el resto del ancho).
    - `Escaños`: `w-20 sm:w-22 md:w-24 xl:w-36` (80 / 88 / 96 / 144 px).
    - `Votos`: `hidden sm:table-column sm:w-28 md:w-32 xl:w-44` (oculta en móvil; 112 / 128 / 176 px).
    - `%`: `w-26 sm:w-56 xl:w-72` (104 / 224 / 288 px).
  - `PartyRow`: punto de partido con `shrink-0`; nombre con `overflow-hidden font-medium text-ellipsis whitespace-nowrap` y `title={party.partyName}` para truncar nombres muy largos en 390 px sin desbordar ni empujar las columnas numéricas.
  - Celda `%`: barra con `w-24 shrink-0` (96 px fijos desde `sm`, oculta en móvil) + cifra envuelta en `<span className="shrink-0 text-right tabular-nums sm:w-18">` (72 px fijos desde `sm`, caben holgadamente hasta `100,00 %` = 67 px), fijando inicio/fin exacto de la barra en todas las filas.
  - `<details className="border-t border-border">` y `<summary className="cursor-pointer px-6 py-3.5 ...">` alineado a 24 px exactos con las filas superiores e inferiores.

## 3. Medidas antes / después (DOM real en Chrome headless)

### 3.1 Escritorio — 1440×900 (`cardWidth = 1088 px`, interior útil = `1086 px`)

| Pantalla / tabla | Métrica | Antes | Después |
| --- | --- | --- | --- |
| `/` y `/elecciones/13` (principal) | Padding lateral izq / der | `8 px` / `8 px` | **`24 px` / `24 px`** (= `CardHeader`) |
| `/` y `/elecciones/13` (principal) | Padding interior de celda | `8 px` | **`16 px`** (`sm:px-4`) |
| `/` y `/elecciones/13` (principal) | Ancho `Candidatura` | `320,3 px` (29,5 %) | **`478,0 px` (44,0 %)** |
| `/` y `/elecciones/13` (principal) | Ancho `Escaños` | `162,8 px` (15,0 %) | **`144,0 px` (13,3 %)** |
| `/` y `/elecciones/13` (principal) | Ancho `Votos` | `195,4 px` (18,0 %) | **`176,0 px` (16,2 %)** |
| `/` y `/elecciones/13` (principal) | Ancho `%` | `407,5 px` (37,5 %) | **`288,0 px` (26,5 %)** |
| `/` y `/elecciones/13` (principal) | Altura cabecera / fila | `40 px` / `37 px` | **`44 px` / `45 px`** |
| `/` y `/elecciones/13` (principal) | Barra `%` (`width`, `left`–`right`) | `96 px` (deriva ~8,5 px entre `33,06 %` y `1,89 %`) | **`96 px` exactos (`x = 1195..1291` en las 11+48 filas)** |
| `/elecciones/13` (`<details>` abierto) | `<summary>` padding izq / der | `16 px` / `16 px` | **`24 px` / `24 px`** |
| `/elecciones/13` (`<details>` abierto) | Anchos de columnas (48 filas) | `467,2 / 67,1 / 166,0 / 385,7 px` (desalineado) | **`478 / 144 / 176 / 288 px` (deriva 0,0 px)** |
| `/elecciones` (índice) | Padding lateral izq / der | `8 px` / `8 px` | **`24 px` / `24 px`** |
| `/elecciones` (índice) | Anchos `Elección / Fecha / Part. / →` | `227,3 / 528,6 / 290,2 / 40,0 px` | **`259,7 / 505,8 / 264,5 / 56,0 px`** |
| `/elecciones` (índice) | Altura cabecera / fila | `40 px` / `37 px` | **`44 px` / `45 px`** |

### 3.2 Móvil — 390×844 (`cardWidth = 358 px`, interior útil = `356 px`)

| Pantalla / tabla | `scrollWidth === innerWidth` | Overflow contenedor tabla | Padding lateral izq / der | Anchos columnas visibles |
| --- | --- | --- | --- | --- |
| `/` | **`390 === 390` (OK)** | `false` (`356 / 356`) | **`24 px` / `24 px`** | `172 / 80 / 104 px` (`Candidatura / Escaños / %`) |
| `/elecciones` | **`390 === 390` (OK)** | `false` (`356 / 356`) | **`24 px` / `24 px`** | `213,2 / 94,8 / 48,0 px` (`Elección / Participación / →`) |
| `/elecciones/13` (cerrado) | **`390 === 390` (OK)** | `false` (`356 / 356`) | **`24 px` / `24 px`** | `172 / 80 / 104 px` |
| `/elecciones/13` (`<details>` abierto) | **`390 === 390` (OK)** | `false` (`356 / 356`) | **`24 px` / `24 px`** | **`172 / 80 / 104 px` en ambas tablas (deriva 0,0 px)** |

### 3.3 Comprobación en breakpoints intermedios (`/elecciones/13` con `<details>` abierto)

| Ancho viewport | `scrollWidth ≤ innerWidth` | Overflow tabla | Columnas principal === Columnas `<details>` |
| --- | --- | --- | --- |
| `390 px` | `390 / 390` (OK) | `false` | `[172, 80, 104]` (alineación exacta) |
| `640 px` | `625 / 640` (OK) | `false` | `[151, 88, 112, 224]` (alineación exacta) |
| `768 px` | `753 / 768` (OK) | `false` | `[255, 96, 128, 224]` (alineación exacta) |
| `1024 px` | `1009 / 1024` (OK) | `false` | `[207, 96, 128, 224]` (alineación exacta) |
| `1280 px` | `1265 / 1280` (OK) | `false` | `[303, 144, 176, 288]` (alineación exacta) |
| `1440 px` | `1425 / 1440` (OK) | `false` | `[463, 144, 176, 288]` (alineación exacta) |

*(Los 15 px de diferencia en los anchos de escritorio corresponden al ancho reservado de barra de scroll clásica cuando se ejecuta sin `--hide-scrollbars`; las capturas de `progress/table_spacing/` se tomaron con `--hide-scrollbars`, dando `1086 px` útiles exactos.)*

## 4. Capturas (antes / después)

Todas en `progress/table_spacing/` junto con los volcados de medidas (`before-metrics.json`, `after-metrics.json`):

| Vista | Antes | Después |
| --- | --- | --- |
| `/` 1440 | `progress/table_spacing/before-home-1440.png` | `progress/table_spacing/after-home-1440.png` |
| `/` 390 | `progress/table_spacing/before-home-390.png` | `progress/table_spacing/after-home-390.png` |
| `/elecciones` 1440 | `progress/table_spacing/before-elecciones-1440.png` | `progress/table_spacing/after-elecciones-1440.png` |
| `/elecciones` 390 | `progress/table_spacing/before-elecciones-390.png` | `progress/table_spacing/after-elecciones-390.png` |
| `/elecciones/13` 1440 (completa) | `progress/table_spacing/before-elecciones-13-1440.png` | `progress/table_spacing/after-elecciones-13-1440.png` |
| `/elecciones/13` 1440 (tabla) | `progress/table_spacing/before-elecciones-13-table-1440.png` | `progress/table_spacing/after-elecciones-13-table-1440.png` |
| `/elecciones/13` 1440 (`<details>` abierto) | `progress/table_spacing/before-elecciones-13-details-1440.png` | `progress/table_spacing/after-elecciones-13-details-1440.png` |
| `/elecciones/13` 390 (completa) | `progress/table_spacing/before-elecciones-13-390.png` | `progress/table_spacing/after-elecciones-13-390.png` |
| `/elecciones/13` 390 (tabla) | `progress/table_spacing/before-elecciones-13-table-390.png` | `progress/table_spacing/after-elecciones-13-table-390.png` |
| `/elecciones/13` 390 (`<details>` abierto) | `progress/table_spacing/before-elecciones-13-details-390.png` | `progress/table_spacing/after-elecciones-13-details-390.png` |

## 5. Verificaciones ejecutadas

| Comprobación | Resultado |
| --- | --- |
| `cd web && pnpm test` | **PASS** — 101/101 tests en verde (0 editados). |
| `cd web && pnpm lint` | **PASS** — ESLint sin errores ni avisos. |
| `node .agents/skills/design-taste-frontend/scripts/lint.mjs --app web/components/national-results-table.tsx web/components/ui/table.tsx` | **PASS** — `0 FAIL, 0 WARN`. |
| `node .agents/skills/design-taste-frontend/scripts/lint.mjs web/components/national-results-table.tsx web/components/ui/table.tsx` | `4 FAIL [hairline], 0 WARN` (solo las 4 líneas legítimas de tabla: `border-t` en `<details>` y `border-b`/`border-t` en la primitiva shadcn `table.tsx`). |
| `./init.sh` | **PASS** — `[OK] harness ready` (`ruff check`, `ruff format`, `pytest` 381 passed, `web tests` 101 passed, `web lint`, `alembic check`). |

## 6. Excepciones y notas técnicas

1. **Líneas de tabla en `lint.mjs` (modo página):** los 4 `[hairline]` que reporta `lint.mjs` sin `--app` corresponden únicamente a divisores de tabla reales (`web/components/ui/table.tsx` líneas 26, 52, 65 y `web/components/national-results-table.tsx` línea 121). En modo app (`--app`, el aplicable según `references/app-screens.md` §13) el resultado es `0 FAIL, 0 WARN`.
2. **`overflow-hidden text-ellipsis whitespace-nowrap` en lugar de `truncate`:** el test hermético de frontera BFF (`web/tests/structure.test.ts:43`) comprueba ausencia de SQL con la regex `/\btruncate\s+/i`, que coincide con la clase Tailwind `truncate ` seguida de otra clase. Usar las tres utilidades atómicas equivalentes genera exactamente el mismo CSS sin tocar `web/tests/**`.
3. **Padding vertical de `/elecciones`:** por restricción de alcance no se editó `web/app/elecciones/page.tsx`, por lo que su `<Card>` conserva el `py-6` estándar mientras `NationalResultsTable` usa `py-0` para eliminar la banda blanca bajo `<summary>`; en los laterales las tres tablas comparten exactamente los mismos 24 px (`first:pl-6 last:pr-6`).
4. **Insignia `1 Issue` en capturas de `/elecciones/13`:** es el indicador de Next.js dev preexistente del gráfico Recharts (ya presente en las capturas `before-elecciones-13-*.png`), ajeno a las tablas editadas.
