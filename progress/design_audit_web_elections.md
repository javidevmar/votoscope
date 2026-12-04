# Auditoría de diseño — feature 23 `web_elections`

Fecha: 2026-12-04 · Rama `feature/web-elections` (working tree sin commitear)
Alcance: `/` (portada), `/elecciones` (índice) y `/elecciones/13` (detalle 2023),
a 1440, 768 y 390 px. App real en `http://localhost:3000` con Postgres local.

## Método y límites

- Skill `design-taste-frontend` (tasteskill v2, la «unslop»): casa de estilo,
  leyes de tipografía/color/espacio, rúbrica de `references/critique.md` y
  `references/app-screens.md` (esto es una app, no una landing).
- `lint.mjs` ejecutado sobre `web/app`, `web/components` y `web/lib`: **18 FAIL,
  5 WARN** (detalle al final).
- `inspect.mjs` **no se pudo ejecutar**: la copia de la skill en
  `.agents/skills/design-taste-frontend/` está incompleta (falta
  `scripts/lib/cdp.mjs`). Las capturas y medidas se tomaron con Chrome real vía
  MCP `browse` (1440×900, 390×844, full-page) y `getComputedStyle`/`getBBox`.
  No hay por tanto veredicto automático de `inspect.mjs`: el score es manual.

## Puntuación (rúbrica Awwwards, pesos 40/30/20/10)

| Criterio | Nota | Motivo |
| --- | --- | --- |
| Diseño (40%) | 6.5 | Sistema institucional coherente (navy `#00447c`, Inter, tarjetas planas, hemiciclo de puntos bien dibujado). Pero hay bloques repetidos, títulos duplicados y una tabla de 55 filas que aplana la jerarquía. |
| Usabilidad (30%) | 6.0 | El índice se entiende en 3 s y el detalle responde a las preguntas clave, pero en móvil la tabla se corta (550 px en 390), hay 8 tarjetas KPI apiladas antes del hemiciclo y un fallo de contraste 2.12:1. |
| Creatividad (20%) | 6.0 | El hemiciclo de puntos y el azul institucional son lo único específico del sujeto; el resto es un shell de admin convencional (sidebar + tarjetas + tabla). |
| Contenido (10%) | 7.0 | Datos reales y completos; sobra ruido (partidos con 0 escaños) y se repite «Congreso» tres veces en la ficha. |

**Overall = 0.4·6.5 + 0.3·6.0 + 0.2·6.0 + 0.1·7.0 = 6.3 / 10.**

Topes aplicados: sombra en tarjetas en reposo + «eyebrow» («Última elección») +
micro-label en mayúsculas (`not-found`) → el overall no puede pasar de 6.5, pero
6.3 ya está por debajo.

## Lo que funciona (no tocar)

- **Hemiciclo**: 350 puntos en 8 arcos, colores por partido con fallback, badge
  de mayoría y leyenda con escaños. Se lee de un vistazo e identifica la página.
- **Jerarquía del índice**: tabla limpia, fecha en `es-ES`, participación
  tabular a la derecha, fila completa enlazada. Es la pantalla más sólida.
- **Sistema**: un solo acento (azul + color de partido), dos superficies
  (`#f8fafc` / blanco), sin gradientes, sin glass, sin emojis, sin iconos en
  tarjetas. El «slop» típico está evitado.
- **Estados**: vacíos, `404`, `no-store`, 400/404 de API correctos.

## Hallazgos (por severidad)

### Alto

1. **Tablas rotas en móvil.** En 390 px la tabla del índice mide 413 px y la del
   detalle 550 px; el contenedor tiene `overflow-x: auto` pero sin ninguna señal
   visual, así que la columna «Participación» y el `%` aparecen cortados
   (`index-390.png`, `detail-390.png`). El pie del índice además queda a 15 px de
   alto por enlace.
   → En `<640px` convertir cada fila en una tarjeta de dos líneas (nombre +
   fecha / participación) o mostrar solo las columnas esenciales.

2. **Ocho tarjetas KPI iguales + bloque que las repite.** El detalle apila
   Censo, Votantes, Participación, Abstención, Válidos, Candidaturas, Blanco y
   Nulos; después, «Participación y abstención» vuelve a mostrar Censo, Votantes
   y Abstención (`page.tsx:64-101` y `:150-175`). En móvil son 8 pantallas de
   tarjetas antes del hemiciclo (detalle móvil = 5.365 px).
   → 2 columnas en móvil, 4 en escritorio, y eliminar el bloque duplicado (o
   reducirlo a la abstención, que es el dato que no está en las tarjetas).

3. **Título de sección duplicado.** «Resultados nacionales» aparece dos veces
   seguidas: en la tarjeta del gráfico de barras (`national-results-chart.tsx:38`)
   y como `h2` de la tabla (`[id]/page.tsx:191`). Dos bloques distintos con el
   mismo nombre parecen un error de maquetación.
   → «Votos por candidatura» para el gráfico y «Escaños y votos» (o similar)
   para la tabla; el subtítulo actual ya describe el gráfico.

### Medio

4. **«Congreso» tres veces en la ficha.** Badge de tipo + `h1` + subtítulo
   «Congreso · 23 de julio de 2023» (`[id]/page.tsx:113-126`). En el índice pasa
   lo mismo en cada fila: el nombre cae al tipo cuando `electionName` es `null`
   y el badge repite «Congreso» justo debajo.
   → Badge solo cuando el nombre no sea el tipo, o quitar el badge y dejar
   «Congreso · 23 de julio de 2023» como línea única.

5. **Ruido de candidaturas sin escaño.** La portada y el detalle listan 45-55
   partidos con `—` en escaños y 0,0x % (hasta «FUERZA CÍVICA, 115 votos»). Es
   honesto pero entierra lo que importa en las dos pantallas.
   → Agrupar en una fila expandible «Otras candidaturas (N)» y dejar la tabla
   completa accesible; la portada debería quedarse con las que tienen escaño.

6. **Guía de mayoría invisible.** La línea discontinua de R11 existe
   (`seat-hemicycle.tsx:107`), pero se dibuja como un radio vertical de 1,5 px
   bajo los puntos: en la captura se ve como una costura entre partidos, no como
   el umbral de 176. La propia R11 la exige, así que conviene que se lea.
   → Línea discontinua por fuera del arco (del borde superior al centro, más
   gruesa) con la etiqueta «176» o un tick en el borde.

7. **Contraste insuficiente en la barra lateral.** «Resultados electorales de
   España» va a 12 px con `text-sidebar-foreground/60` sobre `#00447c`:
   **2.12:1** (mínimo AA 4.5:1). Es además un texto que duplica la atribución
   del pie.
   → Eliminarlo (el pie ya atribuye las fuentes) o subirlo a blanco pleno.

8. **El gráfico tarda ~1,5 s en existir.** Recharts anima las barras desde 0; en
   la primera pintura la tarjeta es un rectángulo blanco con las etiquetas de
   partido. Es lo que captura cualquier screenshot y lo que ve el usuario al
   llegar con scroll.
   → `isAnimationActive={false}` o animación ≤300 ms.

### Bajo

9. **«Última elección» sobre el `h1`** (`app/page.tsx`): es exactamente el
   «eyebrow» que la casa de estilo prohíbe. Integrarlo en el subtítulo.
10. **Sombras y hairlines en superficies en reposo**: `Card` con `shadow-sm` y
    `border` en tarjetas, `h-px` en `Separator`, `border-b/t` en cabecera y pie.
    La casa de estilo pide separar por escalón de tono, no por línea/sombra.
    (Las líneas de tabla y los campos de formulario sí están permitidos; las
    primitivas shadcn se pueden exceptuar una a una con `taste-skill-ignore`.)
11. **Micro-label en mayúsculas** en `not-found.tsx:9`
    (`uppercase tracking-widest`) — prohibido por la casa de estilo.
12. **Símbolo genérico**: `Landmark` (edificio clásico) + «Votoscope» sirve para
    cualquier web institucional. Un monograma propio (la «V» o el hemiciclo)
    daría identidad.
13. **`th` sin `scope`** en las tablas (4/4) y sin `<caption>`; ayuda a lectores
    de pantalla y es barato.
14. **Objetivos táctiles**: menú móvil 36×36, «Votoscope» 79×24, «Todas las
    elecciones» 181×32; por debajo de 44×44 en móvil.

## Los tres cambios con más impacto

1. **Tablas y KPIs en móvil** (hallazgos 1 y 2): es donde la app se rompe, no se
   ve «fea»: la participación queda fuera de pantalla y el hemiciclo aparece tras
   8 tarjetas.
2. **Una sola vez cada cosa** (3, 4 y 5): un único «Resultados nacionales»,
   «Congreso» una vez y las candidaturas sin escaño agrupadas. Sube jerarquía y
   contenido sin tocar el sistema visual.
3. **Cerrar la casa de estilo** (6, 7, 9, 10, 11): guía de mayoría legible,
   contraste del sidebar, fuera el «eyebrow», superficies por tono y no por
   sombra/línea, y la micro-label del 404.

## Anexo — `lint.mjs` (web/app + web/components + web/lib)

```
FAIL  [micro-label] web/app/not-found.tsx:9  uppercase tracking-widest
FAIL  [hairline] 13× (app-shell border-b/t, card border, separator h-px, …)
FAIL  [shadow]   3× (card shadow-sm, chart shadow-xl, sheet shadow-lg)
FAIL  [mono]     web/components/ui/chart.tsx:255  font-mono
WARN  [default-font] web/app/layout.tsx:8  Inter   ← es la fuente del spec de Stitch: excepción deliberada
WARN  [h-screen] 2× app-shell  → usar min-h-svh
WARN  [transition-all] button.tsx:7 → nombrar transform/opacity
WARN  [numbering] format.ts:35 padStart(2,"0") ← es una fecha: falso positivo
```

Los `FAIL` de `card`, `separator`, `sheet` y `chart` vienen de las primitivas
shadcn instaladas tal cual; los de tabla y campos son excepciones legítimas de
la casa de estilo. `Inter` está aprobada por el spec (Stitch), no es un default
accidental.

## Conclusión

El sistema visual está bien y evita el slop genérico, pero la pantalla de
detalle acumula repetición y el móvil no está resuelto. **No hay defecto
funcional**: el gráfico de barras renderiza correctamente (la primera captura lo
pilló en el frame 0 de su animación); R14 se cumple. Los tres cambios de arriba
son de diseño/UX y no exigen tocar el modelo de datos ni la API.
