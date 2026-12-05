# Re-auditoría visual P0-2 — feature 25 `web_polls` (tras corrección R29)

Fecha: 2026-12-05 · Rama `feature/web-polls` (working tree sin commitear) · BD local en revisión `1383194971` (`588` sondeos) · Auditoría **estrictamente read-only** sobre `http://localhost:3000` en navegador real.

---

## Resumen ejecutivo

| Criterio | Rutas y viewports verificados | Veredicto | Evidencia principal |
| --- | --- | --- | --- |
| **1. Celda `highlight` móvil (2 líneas sin punto huérfano)** | `/sondeos` a `390×844` (+ borde `639×900`) | **PASS** | Las 25 filas renderizan `● <Partido>` en línea 1 (`h = 20 px`, punto `8×8 px` centrado con la sigla) y `% · escaños` en línea 2 (`text-xs` / `12 px`, `h = 16 px`, `gap = 2 px`). `0` puntos huérfanos, `0` anomalías, `scrollWidth 375 <= 390`, tabla `341 / 341 px` (`0 px` overflow). |
| **2. Alineación `sm:justify-end` y simetría `max-sm:pr-6`** | `/sondeos` a `1440×900`, `1024×900`, `390×844` (+ `639`/`640 px`) | **PASS** | `justify-content: flex-end` en `1440` y `1024` con `0 px` de desfase frente a `Primera fuerza` (antes `107 px` y `53 px`). `padding-right` simétrico entre `<TableHead>` y `<TableCell>`: `24 px` bajo `sm` (`390`/`639 px`) y `16 px` desde `sm` (`640`/`1024`/`1440 px`), eliminando la desalineación previa de `16 px`. |
| **3. Paginación compacta móvil sin recortes** | `/sondeos?page=12` a `390×844` | **PASS** | `<nav>` mide `294,1 px` dentro de `343 px` (`flex-wrap: wrap`): `Anterior` (`80,1 px`) + `Página 12 de 24` (`109,3 px`) + `Siguiente` (`88,7 px`, `right = 310,1 <= 375`). Lista numérica `<ul>` oculta (`display: none`), sin recortes ni scroll horizontal (`375 <= 390`). |
| **4. Sin regresión en `/elecciones`** | `/elecciones` a `390×844` y `1024×900` | **PASS** | Cabecera y celdas de `Participación` alineadas con `0 px` de desfase en `390` (`pr: 24px`, `innerRight: 334`, antes `16 px` desalineadas) y en `1024` (`pr: 16px`, `innerRight: 911`). Sin overflow ni regresiones visuales en las 13 filas. |

**Veredicto global P0-2: PASS.** Los tres defectos que provocaron el `FAIL` en `progress/design_audit_web_polls_p0_recheck.md` quedan resueltos y verificados en vivo (DOM + capturas).

---

## 1. `/sondeos` a `390×844` (y control de frontera `sm` a `639`/`640 px`) → **PASS**

### Evidencia en vivo (DOM + captura visual inspeccionada)

- **URL**: `http://localhost:3000/sondeos` (`390×844`) · **Captura inspeccionada**: tabla superior visible con cabecera `Sondeo | Primera fuerza` y filas `EM-Analytics`, `Sondaxe`, `The Objective`.
- **Contenedor y viewport**: `documentElement.scrollWidth = 375 <= innerWidth = 390` (`0 px` de scroll horizontal); `[data-slot="table-container"]` `clientWidth = 341`, `scrollWidth = 341` (`0 px` overflow); `table` ancho `341 px`.
- **Simetría `<TableHead>` vs `<TableCell>` bajo `sm`**:
  - `Sondeo`: `pl = 24px`, `pr = 8px` en cabecera y celda.
  - `Primera fuerza`: `<TableHead>` `pl = 8px`, `pr = 24px`, `innerRight = 334,0 px`; `<TableCell>` `pl = 8px`, `pr = 24px`, `innerRight = 334,0 px` (**desfase `0 px`**, antes `16 px`).
- **Estructura de 2 líneas de `highlight` (barrido automático de las 25 filas de la página 1 → `0` anomalías)**:

| Fila | Sondeo | Línea 1 (`● Partido`) | Línea 2 (`% · escaños`) | `gap` vertical | Alto celda `highlight` | Desfase derecho (`innerRight - maxRight`) | Punto alineado con sigla |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `EM-Analytics` | `● PP` (`x=302,1..334,0`, `h=20 px`, `14 px`, dot `8×8` en `y=563,5`) | `31,50 % · 133` (`x=245,8..334,0`, `h=16 px`, `12 px`) | `2 px` (`gap-0.5`) | `38 px` (antes `92 px`) | `0 px` | Sí (`Δy_center = 0 px`) |
| 2 | `Sondaxe` | `● PP` (`x=302,1..334,0`, `h=20 px`, `14 px`) | `29,20 % · —` (`x=257,2..334,0`, `h=16 px`, `12 px`) | `2 px` | `38 px` | `0 px` | Sí |
| 3 | `The Objective` | `● PSOE` (`x=283,0..334,0`, `h=20 px`, `14 px`) | `29,60 % · 117–121` (`x=216,5..334,0`, `h=16 px`, `12 px`) | `2 px` | `38 px` | `0 px` | Sí |
| 4 | `SocioMétrica` | `● PP` (`x=302,1..334,0`, `h=20 px`, `14 px`) | `32,40 % · —` (`x=257,2..334,0`, `h=16 px`, `12 px`) | `2 px` | `38 px` | `0 px` | Sí |

- **Verificación visual (captura)**: `● PP` y `● PSOE` aparecen en una única primera línea con el punto coloreado pegado a la sigla (`gap-1.5` = `6 px`), nunca huérfano; la segunda línea muestra porcentaje, separador `·` visible (`sm:hidden`) y escaños/rango/guion en `text-xs` (`12 px`) atenuado, alineado a la derecha exactamente bajo la «a» final de `Primera fuerza`. Fuentes largas sin espacios (`EM-Analytics/Electomanía`) parten de forma limpia sin desbordar ni pisar la columna derecha.
- **Control en frontera `sm`**:
  - `639×900` (`< sm`): `flexDirection: column`, 2 líneas, `pr = 24px` en `<TableHead>` y `<TableCell>` (`innerRight = 583,0 px`, `rightGap = 0 px`), tabla `590 / 590 px`, `docSw = 624 <= 639`.
  - `640×900` (`>= sm`): `flexDirection: row`, `justifyContent: flex-end`, 1 línea, `pr = 16px` en `<TableHead>` y `<TableCell>` (`innerRight = 580,8 px`, `rightGap = 0 px`), aparece la columna de flecha (`pr = 24px`), `docSw = 625 <= 640`.

---

## 2. `/sondeos` a `1440×900` y `1024×900` (`sm:justify-end` y cabecera/celda) → **PASS**

### Evidencia en vivo (DOM + capturas visuales inspeccionadas)

| Viewport | `scrollWidth / innerWidth` | `tableW / containerW` | Columnas visibles | `Primera fuerza` `<TableHead>` (`pr`, `innerRight`) | `highlight` `<TableCell>` (`pr`, `flexDir`, `justify`, `gap`, `c2 fs`, separador `·`) | Rango X fila 1 (`● PP 31,50 % 133`) | Desfase respecto al borde derecho interior | Anomalías (25 filas) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `1440×900` | `1425 / 1440` (`0 px` scroll) | `1071 / 1071 px` (`0 px` overflow) | Sondeo, Trabajo de campo, Muestra, Participación, Primera fuerza, `→` | `16 px`, `1312,0 px` | `16 px`, `row`, `flex-end`, `8 px`, `14 px`, `display: none` | `1177,3..1312,0 px` (`139,5 px` libres desde `Participación`) | **`0 px`** (antes `107 px`) | `0 / 25` |
| `1024×900` | `1009 / 1024` (`0 px` scroll) | `655 / 655 px` (`0 px` overflow) | Sondeo, Trabajo de campo, Primera fuerza, `→` (`Muestra` y `Participación` ocultas hasta `xl`) | `16 px`, `896,0 px` | `16 px`, `row`, `flex-end`, `8 px`, `14 px`, `display: none` | `761,3..896,0 px` | **`0 px`** (antes `53 px`) | `0 / 25` |

- **Verificación visual (capturas `1440×900` y `1024×900`)**: la columna `Primera fuerza` queda completamente anclada a la derecha bajo su encabezado en todas las filas (`● PP 31,50 % 133`, `● PP 29,20 % —`, `● PSOE 29,60 % 117–121`, etc.), separada visualmente de `Participación` en `1440` (`86,1–152,7 px` de aire según ancho del partido/rango) y de `Trabajo de campo` en `1024`. El separador móvil `·` desaparece limpiamente (`display: none`) y el tamaño de fuente unifica a `14 px` (`sm:text-sm`).

---

## 3. `/sondeos?page=12` a `390×844` (paginación compacta móvil) → **PASS**

### Evidencia en vivo (DOM + captura visual al pie de página)

- **URL**: `http://localhost:3000/sondeos?page=12` (`390×844`).
- **Contenedor y tabla**: `documentElement.scrollWidth = 375 <= innerWidth = 390` (`0 px` de scroll horizontal); tabla `341 / 341 px` (`0 px` overflow). Barrido completo de las 25 filas de la página 12: **`0` anomalías** (`pr = 24px` simétrico en `<TableHead>` y `<TableCell>`, `innerRight = 334,0 px`, 2 líneas con `text-xs` en línea 2 y punto alineado con la sigla).
- **Paginación (`<nav aria-label="Paginación de sondeos">`)**:
  - Contenedor envolvente: `w = 343 px` (`x = 16..359`), texto resumen `«276–300 de 588 sondeos»`.
  - `<nav>`: `flex-wrap: wrap`, `w = 294,1 px` (`x = 16,0..310,1`, `h = 32 px`, `scrollWidth = 294 = clientWidth`).
  - `Anterior`: `x = 16,0..96,1` (`80,1×32 px`), `clipped: false`.
  - `Página 12 de 24`: `x = 104,1..213,4` (`109,3×20 px`), `clipped: false`.
  - Lista numérica `<ul>`: `display: none` (`sm:flex`).
  - `Siguiente`: `x = 221,4..310,1` (`88,7×32 px`), `clipped: false` (`64,9 px` de margen interior restante hasta el borde de `375 px`).
- **Verificación visual (captura desplazada al pie)**: los controles `Anterior`, `Página 12 de 24` y `Siguiente` caben en una sola línea limpia, con aire a la derecha y sin ningún recorte.

---

## 4. Control de regresión en `/elecciones` a `390×844` y `1024×900` → **PASS**

### Evidencia en vivo (DOM + capturas visuales inspeccionadas)

| URL | Viewport | `scrollWidth / innerWidth` | `tableW / containerW` | Columnas visibles | Cabecera `Participación` (`pr`, `innerRight`) | Celdas `Participación` (`pr`, `innerRight`, 13 filas) | Desfase cabecera/datos | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/elecciones` | `390×844` | `375 / 390` (`0 px` scroll) | `341 / 341 px` (`0 px` overflow) | Elección, Participación | `24 px`, `334,0 px` | `24 px`, `334,0 px` (`66,60 %` .. `70,99 %`) | **`0 px`** (antes `16 px`) | **OK** |
| `/elecciones` | `1024×900` | `1024 / 1024` (`0 px` scroll) | `670 / 670 px` (`0 px` overflow) | Elección, Fecha, Participación, `→` | `16 px`, `911,0 px` | `16 px`, `911,0 px` (`66,60 %` .. `70,99 %`) | **`0 px`** | **OK** |

- **Verificación visual (capturas `390×844` y `1024×900`)**: la adición de `max-sm:pr-6` en `<TableHead>` de `web/components/index-table.tsx:102` corrige también la regresión previa de `16 px` en `/elecciones` móvil; `Elección` (`pl: 24px`) y `Participación` (`pr: 24px`) son simétricos bajo `sm` y mantienen el diseño intacto en `1024×900` con la columna de fecha y la flecha visibles.

---

## 5. Observaciones de borde (no bloqueantes)

1. **Filtro por partido con nombre largo (`/sondeos?party=salf`, «Se Acabó La Fiesta»)**:
   - A `390×844`: sin scroll horizontal del documento (`docSw = 375 <= 390`), 2 líneas intactas (`● Se Acabó La Fiesta` arriba; `1,60 % · 0` abajo en `12 px`), `pr = 24px` simétrico y `rightGap = 0 px`; el ancho mínimo intrínseco de la tabla llega a `350,7 px` dentro de `341 px` (`+10 px` de scroll interno absorbido por `[data-slot="table-container"]` `overflow-x-auto`), sin cortar ningún texto en la captura inspeccionada.
   - A `1024×900`: sin scroll horizontal del documento (`docSw = 1009 <= 1024`), `justify-content: flex-end` (`rightGap = 0 px`, 1 línea); se mantiene el mismo `+17 px` interno (`672,3 / 655 px`) ya documentado en la auditoría anterior.
2. **Consola y red**: `0` errores de consola y `0` avisos de hidratación en `/sondeos`, `/sondeos?page=12`, `/sondeos?party=salf` y `/elecciones`.

---

## 6. Veredicto global

**PASS** — **P0-2 (`R29`) queda completamente verificado y cerrado** en `390×844`, `1024×900` y `1440×900` (incluyendo `/sondeos?page=12` y control de regresión en `/elecciones`), sin defectos bloqueantes restantes. Junto con **P0-1 (PASS)** y **P0-3 (PASS)** de `progress/design_audit_web_polls_p0_recheck.md`, todos los bloqueantes P0 de la feature 25 `web_polls` pasan la verificación visual en vivo.
