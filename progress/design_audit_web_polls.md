# Auditoría de diseño — feature 25 `web_polls` (`/sondeos` y `/sondeos/[id]`)

Fecha: 2026-12-05 · Rama `feature/web-polls` (working tree sin commitear) · Auditoría **read-only**.

## 1. Alcance y método

- **Código inspeccionado**: `web/app/sondeos/page.tsx`, `web/app/sondeos/[id]/page.tsx`, `web/components/{index-table,scope-header,election-scope-view,seat-chart,scope-summary-card,results-table,polls-filters,polls-pagination,polls-attribution,app-shell,site-nav}.tsx`, `web/components/ui/{card,table,badge,button}.tsx`, `web/app/globals.css`, `web/lib/{polls,format,hemicycle,territory}.ts`, y comparación directa con `web/app/elecciones/page.tsx`, `web/app/elecciones/[id]/page.tsx`, `web/app/elecciones/[id]/ccaa/[code]/page.tsx` y `web/app/elecciones/[id]/provincia/[code]/page.tsx`.
- **Inspección en vivo** (`http://localhost:3000`, BD local con 588 sondeos en revisión `1383194971`):
  - `/sondeos` (por defecto, filtrado `?party=sumar&page=2`, página intermedia `?page=12`, página fuera de rango `?page=999`, filtro sin coincidencias `?pollster=invalida&page=999` y parámetros inválidos `?pollster=BAD!&page=0&pageSize=999`).
  - `/sondeos/4572` (escaños puntuales, `EM-Analytics/Electomanía`), `/sondeos/4574` (rangos `min–max` y `%` nulos), `/sondeos/4577` (rangos + participación + primera fuerza sin escaños), `/sondeos/4573` (sin proyección de escaños, con participación).
  - `/elecciones` y `/elecciones/13` como referencia del sistema visual.
  - Viewports medidos en navegador real: **1440×900** (desktop), **1024×900** (límite `lg` con sidebar), **768×1024** (tablet `md`) y **390×844** (móvil).
- **Contraste con captura previa**: captura adjunta del estado anterior de 8 métricas (`Resumen del sondeo` con `Elección`, `Revisión` y `"literal Wikipedia"`).
- **Marcos aplicados**: principios de `design-taste-frontend` (`references/app-screens.md` y `references/critique.md`) y `frontend-ui-engineering` (jerarquía, consistencia con el *Institutional Democracy System* de Stitch, densidad, estados, responsive y WCAG 2.1 AA), sin ejecutar bucles de edición.

---

## 2. Lo que ya funciona

- **Reutilización arquitectónica coherente**: `/sondeos` y `/sondeos/[id]` comparten los mismos tokens (`#00447c`, `#f8fafc`, `#ffffff`, `#0f172a`, `#475569`), tipografía `Inter` cargada y activa, tarjetas planas sin sombra y los bloques `ScopeHeader`, `IndexTable`, `ElectionScopeView`, `SeatChart` y `ResultsTable`.
- **Simplificación del resumen y atribución**: retirar `Elección`, `Revisión` y el detalle `"literal Wikipedia"` de `Resumen del sondeo` (frente a la captura previa de 8 métricas) elimina ruido de infraestructura y acerca la ficha al tono editorial de `/elecciones/[id]`.
- **Contraste base sólido**: las combinaciones principales cumplen sobradamente WCAG AA (`#0f172a` sobre `#ffffff`: `17,85:1`; `#475569` sobre `#ffffff`: `7,58:1`; `#00447c` sobre `#ffffff`: `9,92:1`).
- **Interacción y accesibilidad base bien encaminadas**: filtros nativos `GET` en URL (sin JS obligatorio), etiquetas `<label htmlFor>` asociadas a cada `<select>`, `aria-current="page"` en navegación activa, breadcrumbs y página actual de paginación, `scope="col"` en tablas y botón de menú móvil de `44×44 px` (`size-11`).
- **Hemiciclo y rangos en escritorio**: en sondeos completos de 350 escaños (`/sondeos/4572`), el hemiciclo de puntos, la leyenda con colores por partido y la tabla de resultados se leen con claridad y refuerzan la identidad de Votoscope.

---

## 3. Hallazgos priorizados

### P0 — Bloqueantes visuales o de veracidad de datos

#### P0-1. `ScopeSummaryCard`: desbordamiento de `Fuente` fuera de la tarjeta (1440 / 1024 / 390 px), colisión en `1024 px` y espaciado vertical roto (`0 px` o `102–125 px`)
- **Evidencia**:
  - `web/components/scope-summary-card.tsx:25-37`: `<dl className="grid h-full grid-cols-2 content-between gap-x-4">` carece de `gap-y-*`, de `min-w-0` en los `<div>` hijos y de ajuste de corte en `<dd>`.
  - `web/components/election-scope-view.tsx:48-61`: cambia a `lg:grid-cols-12` (`lg:col-span-4`) en `1024 px`, exactamente cuando `AppShell` (`web/components/app-shell.tsx:9,19`) resta `272 px` de sidebar + `80 px` de padding horizontal.
  - **En vivo**:
    - `/sondeos/4572` a **1440 px**: `"EM-Analytics/Electomanía"` (sin espacios; afecta a **171 sondeos**, y con otras fuentes largas como `Hamalgama Métrica/Vozpópuli` o `Simple Lógica/elDiario.es` supera los **240 de 588 sondeos**, >40 %) sobresale físicamente del borde derecho de `Resumen del sondeo`. Además, al pasar de 8 métricas (4 filas, ~45 px de hueco en `/elecciones/13`) a 6 métricas (3 filas) dentro de una tarjeta estirada a la altura del hemiciclo (`474 px` en `/sondeos/4572`, `502 px` en `/sondeos/4574`), `content-between` abre huecos vacíos de **`102 px` a `~125 px`** entre filas.
    - `/sondeos/4572` a **1024 px (`lg`)**: la tarjeta se comprime a `208 px` (`71 px` por columna); `"Encuestadora"` (`91 px`) se superpone a `"Fuente"`, `"Participación"` (`86 px`) choca con `"Escaños estimados"` y `"EM-Analytics/Electomanía"` (`170 px`) sale fuera de la tarjeta y del viewport (`scrollWidth: 1043 > 1024`).
    - `/sondeos/4572` a **390 px** y **768 px**, `/sondeos/4573` a **1440 px** (y en la **captura previa de 8 métricas**): cuando la tarjeta no está estirada, la falta de `gap-y-*` deja **`0 px`** entre filas, pegando `"entrevistas"` o `"de Galicia"` directamente contra la etiqueta `<dt>` siguiente. En 390 px, `Fuente` vuelve a desbordar el borde derecho (`170 px` en celda de `139 px`).
- **Impacto**: Rotura visual grave visible en la primera pantalla de >40 % de las fichas en desktop y móvil, y colisión total de texto en portátiles/tablets de `1024 px`.
- **Recomendación concreta**:
  1. En `web/components/scope-summary-card.tsx`: reemplazar `content-between` por `content-start gap-y-5` (o `gap-y-4`), añadir `min-w-0` a cada `<div>` del `<dl>` y `break-words` (`[overflow-wrap:anywhere]`) a `<dd>`. Si `Fuente` es larga, valorar que ocupe `col-span-2` o hacer el `<dl>` responsive a su contenedor (`@container` en `CardContent`: `grid-cols-1 @[260px]:grid-cols-2`).
  2. En `web/components/election-scope-view.tsx`: pasar el reparto 8/4 a `xl:grid-cols-12` (o `lg:col-span-7` / `lg:col-span-5` combinado con `@container` en `ScopeSummaryCard`) para que la tarjeta resumen nunca baje de `~300 px` con 2 columnas.

#### P0-2. Recorte horizontal silencioso en `/sondeos` (tabla en `1024 px` y `390 px`, paginación en `390 px`)
- **Evidencia**:
  - `web/app/sondeos/page.tsx:85-166` y `web/components/index-table.tsx:52-59`: la columna `Participación` usa `hideBelow: "lg"` (`hidden lg:table-cell`), activándose a `1024 px` cuando el sidebar reduce el ancho útil de la tabla de `703 px` (en `768 px`) a **`655 px`**.
  - **En vivo**:
    - `/sondeos` a **1024 px**: la tabla mide `814 px` dentro de `655 px` (`+159 px` de overflow); desaparece el encabezado `"Primera fuerza"`, se cortan los valores (`• PP 3`, `• PSOE 29,60`) y la flecha `→`.
    - `/sondeos` a **390 px**: aun con solo 2 columnas visibles + flecha, la tabla mide `430 px` dentro de `341 px` (`+89 px` de overflow); el encabezado se corta en `"Primera f"` y las filas recortan escaños y hasta el `%` (`• PP 29,20`).
    - `/sondeos?page=12` a **390 px**: `web/components/polls-pagination.tsx:52` usa `<nav className="flex items-center gap-2">` sin `flex-wrap`. Con `Anterior + 1 … 11 12 13 … 24 + Siguiente`, el `<nav>` mide `409 px` en un contenedor de `343 px`, cortando `"Siguiente"` (`"Sigu"`) y generando scroll horizontal en todo el documento (`scrollWidth: 425 > 390`).
- **Impacto**: En `1024 px` y `390 px` el dato principal del listado queda mutilado sin indicador de scroll, y la paginación móvil rompe el marco de la página.
- **Recomendación concreta**:
  1. Ampliar `IndexTableColumn["hideBelow"]` con `"xl"` (`hidden xl:table-cell`) y mover `Participación` (y opcionalmente `Muestra` si se mantiene el ancho actual) a `hideBelow: "xl"` para que a `1024 px` quepa la tabla entera en `655 px`.
  2. En móvil (`< sm`): compactar la celda `highlight` en dos líneas apiladas (`• PP` arriba, `31,50 % · 133` abajo en `text-xs`) y ocultar la celda de la flecha `→` en `< sm` (`hidden sm:table-cell`), logrando `0 px` de overflow horizontal en `390 px`.
  3. En `PollsPagination`: añadir `flex-wrap` o en `< sm` sustituir la lista `<ul>` de números por un indicador compacto `"Página 12 de 24"` entre `Anterior` y `Siguiente`.

#### P0-3. Hemiciclo y tabla engañosos en sondeos parciales o con suma de medias distinta de 350 (`Mayoría absoluta: 181 / 111` y primera fuerza oculta)
- **Evidencia**:
  - `web/lib/polls.ts:286-333`, `web/components/seat-chart.tsx:133-137,167-179` y `web/components/results-table.tsx:117,160-179`.
  - Consulta a `gold.poll_flat` (588 sondeos): **181 sondeos (30,8 %)** tienen una suma de medias redondeadas distinta de `350`, y **14 sondeos** tienen partidos con `≥ 5 %` de voto pero `seats = null` junto a otros partidos con escaños.
  - **En vivo**:
    - `/sondeos/4574` (The Objective, con rangos): la suma de medias redondeadas da `360` y el gráfico muestra **`Mayoría absoluta: 181`** en el badge y en la guía del arco, pese a ser Congreso (cuya mayoría absoluta es siempre `176`).
    - `/sondeos/4577` (NC Report/La Razón, 22–24 oct 2026): en `/sondeos` figura **PP** primero con `33,10 %`, pero en `/sondeos/4577` PP tiene `seats = null` → `buildPollStandings` lo relega al final y `splitSeatlessParties` lo **oculta dentro de `Otras candidaturas (1)`**. La ficha muestra solo `220` puntos con PSOE en primer lugar y declara **`Mayoría absoluta: 111`**.
- **Impacto**: Contradice datos básicos del sistema político español y oculta al partido ganador del sondeo, erosionando la confianza en toda la aplicación.
- **Recomendación concreta**:
  1. En `ResultsTable`: añadir un prop (p. ej. `collapseSeatless?: boolean`, `false` en `/sondeos/[id]`, o solo colapsar candidaturas cuando `seats === 0 && pct === null`) para no ocultar nunca partidos con porcentaje publicado (los sondeos tienen 6–14 filas, no 55).
  2. En `SeatChart` / `/sondeos/[id]`: no calcular una mayoría artificial `floor(totalSeats/2)+1` sobre sumas parciales o infladas por redondeo de rangos. Para Congreso, fijar la referencia en `176` solo si la proyección es completa (~340–360 escaños) y **ocultar el badge/guía de mayoría** (o mostrar aviso de proyección parcial) cuando la suma sea claramente incompleta como `220`; indicar en el centro `"escaños est."` cuando proceda.

---

### P1 — Prioridad alta (consistencia, usabilidad, accesibilidad y estados)

#### P1-1. Sondeos sin proyección de escaños (`/sondeos/4573`, 122 sondeos = 20,7 %): badge `"0 escaños est."`, `ragged-row` de 192 px y columna muerta
- **Evidencia**:
  - `web/app/sondeos/[id]/page.tsx:66-69`: renderiza siempre el badge `"0 escaños est."`, contradiciendo el mensaje `"Este sondeo no incluye proyección de escaños."` y el valor `"—"` en `Resumen del sondeo`.
  - `web/components/seat-chart.tsx:57-66`: la `<Card>` vacía mide `94 px` junto a `Resumen del sondeo` (`286 px`), generando un hueco muerto de `710 × 192 px` en el primer pantallazo de `/sondeos/4573`.
  - `web/components/results-table.tsx:70-73`: 14 filas consecutivas con `—` en tinta oscura bajo `Escaños est.`.
- **Impacto**: Afecta a 1 de cada 5 sondeos; confunde `0` con dato ausente y desnivela la fila superior.
- **Recomendación concreta**:
  - Omitir el badge de escaños (o mostrar `"Sin proyección de escaños"`) cuando `seatSummary.totalSeats === 0`.
  - Añadir `h-full` al estado vacío de `SeatChart` (con cuerpo de aviso equilibrado) o, preferiblemente, cuando no haya proyección de escaños, desplegar `Resumen del sondeo` a ancho completo en una rejilla horizontal (`sm:grid-cols-3`) con una nota discreta de «Sin proyección de escaños».
  - Permitir ocultar la columna `Escaños est.` en `ResultsTable` (`showSeats?: boolean`) cuando ninguna candidatura tenga proyección.

#### P1-2. Bloque `Atribución` sobredimensionado y duplicado con el `<footer>` global
- **Evidencia**:
  - `web/components/polls-attribution.tsx:9-36` envuelve 1–2 frases legales en una `Card` blanca a ancho completo (`118 px` en `/sondeos`, `146 px` en `/sondeos/[id]`), justo `32 px` encima del `<footer>` de `web/components/app-shell.tsx:45-56`.
  - En `/sondeos`, la tarjeta dice `"Datos de encuestas publicados en Wikipedia bajo la licencia CC BY-SA 4.0."` y el pie inmediatamente debajo repite `"Datos de sondeos: Wikipedia, bajo licencia CC BY-SA."` (con versión `4.0` inconsistente). En `/sondeos/[id]`, repite además `Fuente: <source>` por tercera vez en la página.
- **Impacto**: Da a un pie legal el mismo peso visual que una tarjeta de datos y rompe el cierre limpio de `/elecciones`.
- **Recomendación concreta**:
  - Sustituir la `Card` de `PollsAttribution` por una nota ligera de colofón (`<aside className="border-t border-border pt-4 text-xs text-muted-foreground">`, sin fondo blanco ni título `CardTitle`), armonizar `CC BY-SA 4.0` en `app-shell.tsx:53` y, en `/sondeos`, valorar si la atribución global del pie ya cubre la licencia sin duplicarla dos veces seguidas.

#### P1-3. Alineación numérica, formato de muestra inconsistente y falta de jerarquía en valores `—` en `/sondeos`
- **Evidencia**:
  - `web/components/index-table.tsx:140-150` y `web/app/sondeos/page.tsx:64`: `Trabajo de campo`, `Muestra` y `Participación` renderizan con `font-variant-numeric: normal` (sin `tabular-nums`).
  - `web/app/sondeos/page.tsx:123` formatea `sampleSize` con `formatInteger` (`1527`, `1200`, `1000`), mientras `web/lib/polls.ts:350-352,371` fuerza `useGrouping: "always"` (`1.527`, `1.200`, `1.000`): el mismo sondeo cambia de formato al entrar en su ficha.
  - `web/app/sondeos/page.tsx:141-160`: en `Primera fuerza` / `Partido filtrado`, partido + `%` + escaños comparten un `flex justify-end gap-2` sin anchos fijos; el `%` baila hasta `47 px` horizontalmente entre filas (`x=1219` en fila 1, `x=1232` en fila 2, `x=1185` en fila 3).
  - Los valores ausentes `"—"` en `Muestra`, `Participación` y `ResultsTable` usan `#0f172a` pleno, mientras en `highlight` usan `text-muted-foreground` (inconsistente dentro de la misma fila).
- **Impacto**: Dificulta la lectura comparativa vertical en el listado y crea fricción visual entre listado y ficha.
- **Recomendación concreta**:
  - Añadir `tabular-nums` a las columnas numéricas de `IndexTable` (y al contenedor de `/sondeos/page.tsx` y `/elecciones/page.tsx`).
  - Extraer un único formateador `formatSampleSize` (con `useGrouping: "always"`) en `web/lib/format.ts` y usarlo en ambos sitios.
  - Dar anchos fijos en desktop a `%` (`sm:w-16 text-right`) y escaños (`sm:w-16 text-right`) dentro de la celda `highlight`.
  - Aplicar `text-muted-foreground` de forma uniforme a todo `"—"` de dato ausente.

#### P1-4. Contraste WCAG AA insuficiente en la guía del hemiciclo (`2,56:1`) y bordes de controles (`1,23:1`), foco y objetivos táctiles móviles
- **Evidencia**:
  - `web/components/seat-chart.tsx:161,173`: la línea discontinua y la etiqueta `176`/`181` (12 px) usan `var(--text-muted)` (`#94a3b8`) sobre `#ffffff` → **`2,56:1`** (falla AA `4,5:1` en texto y `3:1` en gráficos), y la etiqueta roza el límite superior del `viewBox` (`y = 8`).
  - `web/components/polls-filters.tsx:18`: los `<select>` usan `border-border` (`#e2e8f0`) sobre `#ffffff`/`#f8fafc` → **`1,23:1` / `1,18:1`** (por debajo del `3:1` de WCAG 1.4.11 para bordes de controles).
  - En `390 px`, los enlaces numéricos de `PollsPagination` (`web/components/polls-pagination.tsx:73,82`) miden **`32×32 px`**, `Anterior`/`Siguiente` y `Todos los sondeos` `32 px` de alto y los controles de filtro `36 px` (todos < `44 px`).
  - Los `<Link>` de `PollsPagination` (`polls-pagination.tsx:80-85`) y `<summary>` de `ResultsTable` (`results-table.tsx:162`) no declaran `focus-visible:ring-2 focus-visible:ring-ring`.
- **Impacto**: Fallo de accesibilidad AA en lectura de la guía de mayoría, identificación de controles y precisión táctil en móvil.
- **Recomendación concreta**:
  - Cambiar `stroke` y `fill` de la guía de mayoría en `seat-chart.tsx` a `var(--muted-foreground)` (`#475569`, `7,58:1`) y dar holgura superior al texto (`y ≥ 12` o `viewBox` con margen superior).
  - Oscurecer el borde de los `<select>` en `polls-filters.tsx` a un tono ≥ `3:1` sobre blanco (p. ej. `#94a3b8` / token dedicado `--control-border`) y usar `h-11 sm:h-9` en móvil.
  - Asegurar objetivos táctiles ≥ `44 px` en móvil para paginación (`min-h-11 min-w-11 sm:size-8`) y añadir estilos `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring` a los enlaces de paginación y al `<summary>`.

#### P1-5. Cabecera de `/sondeos/[id]`: doble navegación a `/sondeos`, eje izquierdo desalineado y pérdida de paridad de badges con `/elecciones/[id]`
- **Evidencia**:
  - `web/app/sondeos/[id]/page.tsx:52-71` frente a `web/app/elecciones/[id]/page.tsx:67-84`:
    - Muestra a la vez `← Todos los sondeos` y el breadcrumb `Sondeos > …`, dos enlaces al mismo `/sondeos` separados `12 px` (`/elecciones/[id]`, misma profundidad 2, usa solo `← Todas las elecciones`).
    - El botón `ghost` de `ScopeHeader` (`web/components/scope-header.tsx:39`) conserva `px-3`, desplazando el icono `←` `12 px` a la derecha del eje izquierdo común de la página.
    - Los badges son `outline` + `secondary`, mientras todas las fichas de `/elecciones` reservan el badge `default` (azul `#00447c`) como ancla visual de los escaños.
    - Cuando `poll.source === poll.pollsterName` (`/sondeos/4574`, `The Objective`), el subtítulo imprime `"Congreso · The Objective"` repitiendo el `<h1>`.
- **Impacto**: Cabecera `32 px` más alta que `/elecciones/13` (`186 px` vs `154 px`) con redundancia, desalineación sutil del borde izquierdo y menor coherencia entre secciones.
- **Recomendación concreta**:
  - Mantener solo `← Todos los sondeos` (sin breadcrumb en profundidad 2, igual que `/elecciones/[id]`) o solo el breadcrumb, y añadir `-ml-3` al botón `ghost` de `ScopeHeader` para alinear el borde izquierdo.
  - Usar `variant: "default"` para el badge de escaños estimados (cuando `totalSeats > 0`).
  - Omitir `· ${poll.source}` en el subtítulo cuando `poll.source === poll.pollsterName`.

#### P1-6. Filtros, estados límite y paginación fuera de rango en `/sondeos`
- **Evidencia**:
  - `web/components/polls-filters.tsx:36-37`: en `?pollster=BAD!&page=0&pageSize=999` muestra nombres internos de query en inglés (`"…valor por defecto: pollster, page, pageSize."`).
  - `web/components/polls-filters.tsx:103-105`: `"Limpiar filtros"` está siempre visible incluso sin filtros activos y, en `1024 px` y `768 px`, cae solo a una segunda línea con sangría visual (`ghost` + `px-4`). En `390 px`, el formulario se apila en **3 filas (`180 px`)**, desplazando la primera fila de sondeos por debajo del 60 % de la pantalla (`y = 507 px`).
  - `web/components/polls-pagination.tsx:53-57`: en `?page=999`, `"Anterior"` apunta a `/sondeos?page=998` (otra página vacía) y la barra de paginación se muestra debajo de la tarjeta `"Sin datos"`.
  - En `?pollster=invalida&page=999` (slug válido pero inexistente), el `<select>` muestra `"Todas"` mientras el listado dice `"0 sondeos" / "Sin datos"`, ocultando qué filtro está activo.
- **Impacto**: Experiencia confusa en URLs editadas/compartidas y demasiada fricción vertical antes del contenido en móvil.
- **Recomendación concreta**:
  - Traducir `invalidParams` a etiquetas en español (`Encuestadora`, `Partido`, `Página`, `Por página`).
  - Renderizar `"Limpiar filtros"` solo cuando haya filtros activos o `pageSize !== 25`, y usar `grid grid-cols-2 sm:flex sm:flex-wrap` con `w-full` en los `<select>` en móvil (2 filas limpias).
  - Ocultar `PollsPagination` cuando `pageOutOfRange` (o apuntar `Anterior` a `Math.min(page - 1, totalPages)`).
  - Si el slug filtrado no existe entre las opciones disponibles, mostrar una `<option>` seleccionada o un indicador de filtro activo junto al estado vacío.

---

### P2 — Pulido visual, densidad y semántica

#### P2-1. Densidad de filas en `/sondeos`: badge `"Congreso"` repetido en las 588 filas y subtítulo redundante
- **Evidencia**: `web/app/sondeos/page.tsx:129-135` frente a `web/app/elecciones/page.tsx:40-46`. Todas las filas muestran un pill `"Congreso"`, duplicando la altura respecto a `/elecciones` (`95 px` en desktop y `159 px` en móvil frente a `45 px` en `/elecciones`) y haciendo que filas con y sin subtítulo alternen entre `71 px` y `95 px`. Además, `source` repite casi siempre la encuestadora (`EM-Analytics` / `EM-Analytics/Electomanía`) y en `390 px` `mobileMeta` corta dejando un `·` colgante (`28–30 oct 2026 ·` / `1527`).
- **Impacto**: Solo caben ~6 sondeos sobre el pliegue en 1440×900 (2 en móvil) y el patrón de pills idénticos añade ruido visual sin diferenciar filas.
- **Recomendación concreta**:
  - Mostrar el badge de tipo solo cuando coexistan varios tipos de elección en el listado (mientras sea solo Congreso, indicarlo en el subtítulo de `ScopeHeader`).
  - Cuando `poll.source` empiece por `${poll.pollsterName}/`, mostrar solo el medio en el subtítulo de la fila (p. ej. `Electomanía`).
  - En `mobileMeta`, aplicar `whitespace-nowrap` a fecha y muestra por separado para evitar el `·` al final de línea.

#### P2-2. Proporciones y detalles de `ResultsTable` en `/sondeos/[id]`
- **Evidencia**:
  - `web/components/results-table.tsx:29-40,79-94`: con `showVotes={false}`, `Candidatura` ocupa **`639 px`** de `1071 px` en 1440 px, dejando casi `600 px` de vacío blanco entre el nombre y los escaños, mientras la mini-barra sigue fija en `96 px` (`w-24`) dentro de una celda de `288 px`.
  - En `/sondeos/4574`, las filas con `pct === null` (`ERC`, `EH Bildu`, `JxCAT`, `EAJ-PNV`, `BNG`, `CCa`) pintan igualmente el carril gris vacío (`bg-surface-container`) junto a `—`, pareciendo un `0 %`.
  - En `390 px` (`/sondeos/4574`), `"Escaños est."` mide `81 px` en una columna `w-20` (`80 px`), y `%` reserva `w-26` (`104 px`) sin barra, truncando `JxCAT - JUNTS` (`JxCAT - JUN...`) y `ADELANTE ANDALUCÍA` (`ADELANTE A...`).
- **Impacto**: Peor escaneo horizontal en desktop, ambigüedad entre `0 %` y sin dato, y truncados evitables en móvil.
- **Recomendación concreta**:
  - No renderizar la pista de la mini-barra cuando `party.pct === null`.
  - Ajustar `ResultsColGroup` para `showVotes={false}` (barra más generosa en desktop, p. ej. `sm:w-36 lg:w-44`, y en `< sm` usar `w-24` en `Escaños est.` y `w-20` en `%` para dar más espacio a `Candidatura`).

#### P2-3. Consistencia fina de sombras, jerarquía de encabezados, `<title>` y aviso de hidratación
- **Evidencia**:
  - **Sombra puntual**: `Button variant="outline"` (`web/components/ui/button.tsx:15`) conserva `shadow-xs` en los botones `Anterior`/`Siguiente` de paginación y `Ver todos los sondeos` sobre `bg-background` (`#f8fafc`), rompiendo la superficie plana sin sombra de tarjetas y filtros (`bg-surface`).
  - **Encabezados semánticos**: `CardTitle` (`web/components/ui/card.tsx:30-38`) renderiza `<div>`; en `/sondeos` solo hay `<h1>` y en `/sondeos/[id]` se salta de `<h1>` a `<h2> Resultados del sondeo` sin exponer `Hemiciclo estimado` ni `Resumen del sondeo` como `<h2>`.
  - **Título de documento (WCAG 2.4.2)**: `/sondeos` y `/sondeos/[id]` mantienen el título genérico `"Votoscope — Resultados electorales"` de `web/app/layout.tsx:16`.
  - **Consola en fichas con hemiciclo**: en `/sondeos/4572`, `/sondeos/4574`, `/sondeos/4577` y `/elecciones/13` (no en `/sondeos/4573`, `/sondeos` ni `/elecciones`) se registra un error de hidratación de React en consola (`1 Issue` en Next.js DevTools) cuando `SeatChart` renderiza el SVG de puntos (`mode === "circles"`).
- **Impacto**: Detalles de acabado institucional, navegación por lectores de pantalla/pestañas y ruido en desarrollo.
- **Recomendación concreta**:
  - Quitar `shadow-xs` en botones `outline` (o usar `bg-surface shadow-none` en paginación/recuperación), permitir `<h2>` en `CardTitle` para bloques principales, exportar `metadata` / `generateMetadata` en ambas páginas de sondeos e investigar/corregir el mismatch de hidratación de `SeatChart`.

---

## Nota final

Esta auditoría se ha realizado en modo **estrictamente read-only**: no se ha modificado código fuente, estilos, tests, documentación ni el estado de git; el único archivo generado es `progress/design_audit_web_polls.md`.
