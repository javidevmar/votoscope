# Re-auditoría visual P0 — feature 25 `web_polls` (tras T13)

Fecha: 2026-12-05 · Rama `feature/web-polls` (working tree sin commitear) · BD local en revisión `1383194971` (`588` sondeos) · Auditoría **estrictamente read-only** sobre `http://localhost:3000`.

## Resumen ejecutivo

| Bloqueante | Requisitos | Veredicto | Motivo principal |
| --- | --- | --- | --- |
| **P0-1** (`ScopeSummaryCard` + `ElectionScopeView`) | `R28` | **PASS** | Sin desbordamientos, sin colisiones y con `gap-y-5` (`20 px`) uniforme en los 4 viewports (`1440`, `1024`, `768`, `390 px`) y en el límite `xl` (`1280 px`). Ancho completo en `1024 px` y `/elecciones/13` sin regresiones. |
| **P0-2** (`/sondeos`, `IndexTable`, `PollsPagination`) | `R29` | **FAIL** | El scroll horizontal (`0 px`) y la paginación móvil en `?page=12` pasan, pero `web/app/sondeos/page.tsx:141-160` rompe la celda `highlight` (4 líneas con punto de color huérfano en `390 px` y desalineación izquierda de `107 px` en `1440`/`1024 px` por omitir `sm:justify-end`) y `web/components/index-table.tsx:95-105` omite `max-sm:pr-6` en `<TableHead>` (desalineación de `16 px` en `< sm` en `/sondeos` y `/elecciones`). |
| **P0-3** (Veracidad hemiciclo/tabla y BFF) | `R30` | **PASS** | `4574` (`360`) muestra `176` (nunca `181`); `4577` (parcial `220`) oculta mayoría, avisa de proyección parcial y expone `PP` `33,10 %` fuera de «Otras candidaturas»; `4572` (completo `350`) muestra `176`; `4583` (inflado `364`) omite mayoría; `4573` conserva R13; API coherente con `Cache-Control: no-store`. |

**Veredicto global: FAIL (NO APTO para cerrar P0 hasta corregir los dos defectos visuales de P0-2).**

---

## 1. P0-1 — `ScopeSummaryCard` y `ElectionScopeView` (`R28`) → **PASS**

### Evidencia en vivo (navegador real + medición DOM y capturas visuales)

Probado en `/sondeos/4572` (`EM-Analytics/Electomanía`, fuente larga sin espacios), `/sondeos/4574` (`The Objective`, rangos, tarjeta estirada a `502 px`), `/sondeos/4573` (`Sondaxe/La Voz de Galicia`, sin escaños) y `/elecciones/13` (8 métricas, control de regresión):

| Ruta | Viewport | `scrollWidth / innerWidth` | Ancho `Resumen` / sección | `rowGaps` (`<dl>`) | Colisiones (`dt`/`dd`) | `dd` overflow / distancia al borde derecho de `Card` | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/sondeos/4572` | `1440×900` | `1425 / 1440` (sin scroll) | `347 / 1073 px` (8/4 `xl`) | `20, 20 px` | `0` | `0 px` / `-25 px` (`Fuente` parte en 3 líneas, `h=72 px`) | OK |
| `/sondeos/4572` | `1280×900` | `1265 / 1280` (sin scroll) | `294 / 913 px` (límite `xl`) | `20, 20 px` | `0` | `0 px` / `-25 px` (`divW=114 px`, `dtOverflow=0`) | OK |
| `/sondeos/4572` | `1024×900` | `1009 / 1024` (sin scroll) | `657 / 657 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` (`Fuente` en 1 línea, `divW=296 px`) | OK |
| `/sondeos/4572` | `768×1024` | `753 / 768` (sin scroll) | `705 / 705 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` (`Fuente` en 1 línea, `divW=320 px`) | OK |
| `/sondeos/4572` | `390×844` | `375 / 390` (sin scroll) | `343 / 343 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` (`Fuente` en 3 líneas, `divW=139 px`) | OK |
| `/sondeos/4574` | `1440×900` | `1425 / 1440` | `347 / 1073 px` (`h=502 px`) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4574` | `1024×900` | `1009 / 1024` | `657 / 657 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4574` | `768×1024` | `753 / 768` | `705 / 705 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4574` | `390×844` | `375 / 390` | `343 / 343 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4573` | `1440×900` | `1425 / 1440` | `347 / 1073 px` (`h=326 px`) | `20, 20 px` | `0` | `0 px` / `-25 px` (`Sondaxe/La Voz de Galicia` en 2 líneas) | OK |
| `/sondeos/4573` | `1024×900` | `1009 / 1024` | `657 / 657 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4573` | `768×1024` | `753 / 768` | `705 / 705 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/sondeos/4573` | `390×844` | `375 / 390` | `343 / 343 px` (100 %) | `20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/elecciones/13` | `1440×900` | `1425 / 1440` | `347 / 1073 px` (`h=474 px`) | `20, 20, 20 px` | `0` | `0 px` / `-25 px` (8 métricas, sin regresión) | OK |
| `/elecciones/13` | `1024×900` | `1009 / 1024` | `657 / 657 px` (100 %) | `20, 20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/elecciones/13` | `768×1024` | `753 / 768` | `705 / 705 px` (100 %) | `20, 20, 20 px` | `0` | `0 px` / `-25 px` | OK |
| `/elecciones/13` | `390×844` | `375 / 390` | `343 / 343 px` (100 %) | `20, 20, 20 px` | `0` | `0 px` / `-25 px` | OK |

- **Verificación visual (capturas inspeccionadas)**: en `/sondeos/4572` (`1440`, `1024`, `768`, `390`), `/sondeos/4574` (`1440`), `/sondeos/4573` (`1440`) y `/elecciones/13` (`1440`), `Resumen del sondeo` / `Resumen` presenta espaciado vertical uniforme (`20 px`, sin huecos de `102–125 px` ni filas pegadas a `0 px`), `EM-Analytics/Electomanía` queda contenida con `25 px` de margen interior derecho y la rejilla `8/4` solo se activa desde `xl`.

---

## 2. P0-2 — `/sondeos`, `/sondeos?page=12`, `IndexTable` y `PollsPagination` (`R29`) → **FAIL**

### Lo que sí quedó corregido

| Ruta | Viewport | `scrollWidth / innerWidth` | `tableW / wrapperW` | Columnas visibles | Paginación (`<nav>`) | Estado parcial |
| --- | --- | --- | --- | --- | --- | --- |
| `/sondeos` | `1440×900` | `1425 / 1440` | `1071 / 1071 px` (`0 px` overflow) | Sondeo, Trabajo de campo, Muestra, Participación, Primera fuerza, `→` | `225 px`, `1 2 … 24 Siguiente` | Sin overflow, **alineación rota** |
| `/sondeos` | `1024×900` | `1009 / 1024` | `655 / 655 px` (`0 px` overflow; antes `+159 px`) | Sondeo, Trabajo de campo, Primera fuerza, `→` (`Muestra`/`Participación` ocultas hasta `xl`) | `—` | Sin recorte, **alineación rota** |
| `/sondeos` | `390×844` | `375 / 390` | `341 / 341 px` (`0 px` overflow; antes `+89 px`) | Sondeo, Primera fuerza (`→` oculta en `< sm`) | `—` | Sin recorte, **highlight roto en 4 líneas + cabecera desalineada** |
| `/sondeos?page=12` | `1024×900` | `1009 / 1024` | `655 / 655 px` (`0 px` overflow) | Sondeo, Trabajo de campo, Primera fuerza, `→` | `409 px`, `Anterior 1 … 11 12 13 … 24 Siguiente` | Paginación OK |
| `/sondeos?page=12` | `390×844` | `375 / 390` (antes `425 > 390`) | `341 / 341 px` (`0 px` overflow) | Sondeo, Primera fuerza | `294 px` en `343 px` (`flex-wrap: wrap`): `Anterior` (`80 px`) + `Página 12 de 24` (`109 px`) + `Siguiente` (`89 px`), sin cortar | Paginación **OK** |

### Hallazgos que provocan **FAIL** en P0-2 (evidencia en capturas y DOM)

#### 2.1. Celda `highlight` rota en móvil (`390×844`): 4 líneas verticales con punto de color huérfano (`web/app/sondeos/page.tsx:141-160`)
- **Esperado (`R29` y `specs/025_web_polls/design.md:585-598`)**: apilado en **2 líneas** bajo `sm` (`● PP` arriba y `31,50 % · 133` en `text-xs` abajo).
- **Real en vivo (`/sondeos` y `/sondeos?page=12` a `390×844`)**: el contenedor `<span className="flex flex-col items-end gap-2 tabular-nums sm:flex-row sm:items-center">` tiene **4 hijos directos** sin agrupar en 2 filas:
  - Hijo 1 (punto `8×8 px`): `x = 326..334, y = 521..529` — **el punto de color flota solo en la primera línea** encima de la sigla del partido.
  - Hijo 2 (`PP`): `x = 316..334, y = 537..557` (`14 px`, `h = 20 px`).
  - Hijo 3 (`31,50 %`): `x = 276..334, y = 565..585` (`14 px`, sin `text-xs`).
  - Hijo 4 (`133`): `x = 307..334, y = 593..613` (`14 px`, sin `text-xs`).
  - Con `gap-2` (`8 px`) entre cada uno de los 4 elementos, la celda ocupa `92 px` de alto (filas de `117–119 px`) y desvincula el círculo de color de la etiqueta del partido.

#### 2.2. Regresión visual en escritorio y tablet (`1440×900` y `1024×900`): `Primera fuerza` queda alineada a la izquierda bajo un encabezado alineado a la derecha (`web/app/sondeos/page.tsx:141`)
- **Causa**: al editar la celda `highlight` en T13 se eliminó `sm:justify-end` (`justify-content: normal` en el `flex-row` desde `sm`).
- **Evidencia medida en vivo**:
  - **`/sondeos` a `1440×900`**: la columna `Primera fuerza` abarca `x = 1054..1328` (`274 px`, `<TableHead>` con `text-align: right`, texto pegado a `x = 1312`). En cambio, el contenido `● PP 31,50 % 133` arranca en `x = 1070` y termina en `x = 1205`, dejando **`107 px` de vacío a la derecha** y pegándose visualmente a los valores de `Participación` (`right: 1054`).
  - **`/sondeos` a `1024×900`**: la columna abarca `x = 692..912` (`220 px`, cabecera pegada a `x = 896`), mientras `● PP 31,50 % 133` empieza en `x = 708` y acaba en `x = 843` (`53 px` desplazado a la izquierda respecto a su propio encabezado).

#### 2.3. Regresión menor compartida en `IndexTable` a `< sm` (`390×844`): desalineación de `16 px` entre `<TableHead>` y `<TableCell>` (`web/components/index-table.tsx:95-105` vs `141-150`)
- **Causa**: `index-table.tsx:148` aplica `index === columns.length - 1 && "max-sm:pr-6"` (`padding-right: 24 px`) solo a `<TableCell>`, olvidando aplicarlo en `<TableHead>` (`padding-right: 8 px`), frente a lo especificado en `specs/025_web_polls/design.md:569`.
- **Evidencia en vivo a `390×844`**:
  - En `/sondeos`: `<TableHead>` `"Primera fuerza"` tiene `pr: 8px` frente a `<TableCell>` `pr: 24px` (cabecera `16 px` más a la derecha que los datos).
  - **Regresión visible en `/elecciones` a `390×844`**: `<TableHead>` `"Participación"` tiene `pr: 8px` frente a `<TableCell>` `"66,60 %"` con `pr: 24px` (`16 px` desalineados en la vista de elecciones; en `1280×900` ambos tienen `pr: 16px` y no hay problema).

#### 2.4. Observación de borde (filtro por partido largo en `1024×900`)
- En `/sondeos?party=salf` (`Se Acabó La Fiesta`) a `1024×900`, el documento no desborda (`sw: 1009 <= 1024`), pero la tabla alcanza `672 px` en un contenedor de `655 px` (`tableOverflow: +17 px`). En `390×844` no hay overflow (`341 / 341 px`). Conviene verificar este caso al corregir `highlight`.

### Corrección mínima requerida para pasar P0-2
1. En `web/app/sondeos/page.tsx:140-161`, aplicar el marcado de 2 líneas + `sm:justify-end` ya documentado en `specs/025_web_polls/design.md:586-597` (agrupando punto+nombre en una primera línea `inline-flex items-center gap-1.5 sm:gap-2` y `%`+`·`+escaños en una segunda línea `inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-2 sm:text-sm`, dentro de `flex flex-col items-end gap-0.5 tabular-nums sm:flex-row sm:items-center sm:justify-end sm:gap-2`).
2. En `web/components/index-table.tsx:94-106`, añadir `index === columns.length - 1 && "max-sm:pr-6"` al `<TableHead>` para igualar `padding-right: 24 px` con `<TableCell>` bajo `sm` (resuelve tanto `/sondeos` como la regresión en `/elecciones`).

---

## 3. P0-3 — Veracidad del hemiciclo, tabla de resultados y BFF (`R30`) → **PASS**

> **Aclaración importante sobre IDs en la BD local (`revision_id = 1383194971`)**: en el brief de re-auditoría se citaba `/sondeos/4572` como «parcial» y `/api/gold/polls/4572` con `majorityThreshold: null`. En los datos reales de la revisión `1383194971`:
> - **`4572`** (`EM-Analytics/Electomanía`, 28–30 oct 2026) es una **proyección completa de `350` escaños** → `majorityThreshold: 176`.
> - **`4577`** (`NC Report/La Razón`, 22–24 oct 2026) es la **proyección parcial de `220` escaños** (`PP` con `33,10 %` y `seats = null`) → `majorityThreshold: null`.
> - **`4583`** (`IMOP`, verificado adicionalmente) es una **proyección inflada de `364` escaños** (`> 360`) → `majorityThreshold: null`.

### Evidencia en vivo (UI + API)

| Caso / URL | `totalSeats` | `majorityThreshold` (API) | `Cache-Control` (API) | Badge / guía SVG en UI | Descripción en `SeatChart` | `ResultsTable` (`<details>` / filas) | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/sondeos/4574` + `/api/gold/polls/4574` (The Objective, rangos) | `360` | `176` | `no-store` (`200`) | Badge `Mayoría absoluta: 176` + línea/texto SVG `176` (**0** apariciones de `181`) | «Escaños estimados con la media redondeada de los rangos publicados.» | `14` filas directas (incluye `Se Acabó La Fiesta` `0` `1,10 %`); **0** `<details>` | **OK** |
| `/sondeos/4577` + `/api/gold/polls/4577` (NC Report, **parcial**) | `220` | `null` | `no-store` (`200`) | **Sin** badge ni guía SVG (`svgLines: 0`, `svgTexts: []`, **0** apariciones de `111` ni «Mayoría absoluta») | «Proyección parcial de 220 escaños estimados: se omite la mayoría absoluta.» | `13` filas directas; **`PP` (`—`, `33,10 %` con barra azul) visible fuera de «Otras candidaturas»**; **0** `<details>` | **OK** |
| `/sondeos/4572` + `/api/gold/polls/4572` (EM-Analytics, **completo**) | `350` | `176` | `no-store` (`200`) | Badge `Mayoría absoluta: 176` + línea/texto SVG `176` | «Escaños estimados publicados por la encuestadora.» | `14` filas directas (incluye `Se Acabó La Fiesta` `0` y `CCa` `0`); **0** `<details>` | **OK** |
| `/sondeos/4583` + `/api/gold/polls/4583` (IMOP, **inflado > 360**) | `364` | `null` | `no-store` (`200`) | **Sin** badge ni guía SVG (`svgLines: 0`, sin `183`) | «364 escaños estimados: no corresponde al reparto estándar de 350 escaños del Congreso; se omite la mayoría absoluta.» | Sin `<details>` | **OK** |
| `/sondeos/4573` + `/api/gold/polls/4573` (Sondaxe, **sin escaños**) | `0` | `null` | `no-store` (`200`) | **Sin** badge ni SVG (`svgCount: 0`, sin «Mayoría absoluta») | Conserva literal R13: «Este sondeo no incluye proyección de escaños.» | `14` filas directas; **0** `<details>` | **OK** |
| `/elecciones/13` (regresión elecciones) | `350` | `176` (vía layout por defecto) | — | Badge `Mayoría absoluta: 176` + línea/texto SVG `176` | «350 escaños repartidos» | Conserva `<details>` «Otras candidaturas (48)» (`collapseSeatless = true` por defecto) | **OK** |

*(Nota menor no bloqueante sobre `/sondeos/4577`: al mantener `buildPollStandings` el orden `seats DESC, pct DESC` exigido por R14, `PP` `33,10 %` queda en la fila 13 al final de la tabla principal en lugar de primero, pero es directamente visible y nunca oculto tras `<details>`).*

---

## 4. Regresiones detectadas

1. **Nueva regresión visual (P0-2 / `web/app/sondeos/page.tsx:141`)**: la columna `Primera fuerza` / `Partido filtrado` perdió `sm:justify-end`, quedando los valores alineados a la izquierda bajo una cabecera alineada a la derecha en `1440×900` (`107 px` de desfase) y `1024×900` (`53 px` de desfase).
2. **Nueva regresión visual compartida con `/elecciones` (P0-2 / `web/components/index-table.tsx:95-105`)**: en `< sm` (`390×844`), al aplicar `max-sm:pr-6` solo a `<TableCell>` y no a `<TableHead>`, el encabezado de la última columna queda `16 px` más a la derecha que sus valores tanto en `/sondeos` (`Primera fuerza`) como en `/elecciones` (`Participación`).
3. **Sin regresiones en `/elecciones/13`**: `ScopeSummaryCard` (8 métricas, `rowGaps: [20, 20, 20]` en los 4 viewports), `SeatChart` (`Mayoría absoluta: 176`) y `ResultsTable` (`Otras candidaturas (48)`) funcionan correctamente.
4. *(Fuera de alcance T13, preexistentes)*: se mantienen los P1/P2 ya registrados en `progress/design_audit_web_polls.md` (incluido el aviso de hidratación de React en consola en las fichas con hemiciclo SVG `P2-3`, y el `ragged-row` / badge `0 escaños est.` en `/sondeos/4573` `P1-1`).

---

## 5. Veredicto global

**FAIL** — **P0-1 (PASS)** y **P0-3 (PASS)** quedan verificados en vivo y cerrados; **P0-2 (FAIL)** requiere un ajuste pequeño y directo en `web/app/sondeos/page.tsx` (agrupar `highlight` en 2 líneas bajo `sm` y restaurar `sm:justify-end`) y `web/components/index-table.tsx` (añadir `max-sm:pr-6` también al último `<TableHead>`). Una vez aplicado, conviene re-verificar `/sondeos`, `/sondeos?page=12` y `/elecciones` a `1440`, `1024` y `390 px` antes de commitear.
