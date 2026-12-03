---
type: concept
title: Fuentes externas y sus rarezas
description: Contratos reales de los ficheros .DAT de infoelectoral, el gazetteer INE y los snapshots de Wikipedia, con las trampas que el código ya tolera y las que obligan a revisar antes de añadir un proceso.
tags: [sources, infoelectoral, ine, wikipedia, formats, quirks]
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-a3f8d83c683d662b4dcc232f
    resource: repo://.agents/data-sources.md
  - id: openwiki-source-ec91d4fe52d8d4b0e2107af4
    resource: repo://ingestor/src/ingestor/elections/adapters/congreso.py
  - id: openwiki-source-2492afd54c2dcb36bbd2f310
    resource: repo://ingestor/src/ingestor/elections/loaders/silver.py
  - id: openwiki-source-a5879806c3a31b3a40e0a0e7
    resource: repo://ingestor/src/ingestor/elections/parsers/common.py
  - id: openwiki-source-d0658e326ab8961ac978a3ff
    resource: repo://ingestor/src/ingestor/elections/parsers/file09.py
  - id: openwiki-source-5cf8db24b5308e639e39f3da
    resource: repo://ingestor/src/ingestor/elections/parsers/file10.py
  - id: openwiki-source-847035936fe32fba4469dbf7
    resource: repo://ingestor/src/ingestor/polls/adapters/wikipedia_polls.py
  - id: openwiki-source-f5377a001c2d823e491ec8ba
    resource: repo://ingestor/src/ingestor/polls/parsers/wikitext.py
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---

# Fuentes externas y sus rarezas

Votoscope trabaja con tres fuentes muy distintas. Esta página recoge lo que hay que saber antes de tocar un parser: no el catálogo completo de ficheros, sino los contratos y las trampas que ya han costado una depuración.

## infoelectoral: ficheros de longitud fija

La fuente primaria de resultados es el portal infoelectoral del Ministerio del Interior. Publica ZIP por proceso y nivel de agregación; el nivel `MESA` es un superconjunto de `MUNI` y `TOTA`, y sus ficheros son idénticos byte a byte en los tres niveles, así que para el MVP basta `MESA`. La copia local de referencia vive en `refs/congreso/` (no versionada) y el bronce del pipeline en `data/raw/congreso/{código}/`.

Los registros son de longitud fija, uno por línea, codificados en **ANSI/Windows-1252**: se leen en latin-1, nunca en UTF-8. Los numéricos van a la derecha con ceros y los alfanuméricos a la izquierda con espacios. El fin de línea es LF en toda la serie salvo el `04` de 2023, que usa CRLF.

Del catálogo solo se cargan `02` (identificación), `03` (candidaturas), `09` (censo y votos por mesa), `10` (votos por candidatura y mesa) y, opcionalmente, `05` como fuente de nombres. El `04` (candidatos con DNI) queda fuera del MVP; los agregados `06`–`08` no se usan porque son derivables y, además, el ministerio publica recuentos que no cuadran con `09`/`10` en varios procesos.

### 09 y 10: la unidad de mesa

El `09` trae `tipo2 · año4 · mes2 · vuelta1 · ccaa2 · provincia2 · municipio3 · distrito2 · sección4 · mesa1`, luego censo INE, censo de escrutinio, campos CERE (a cero en generales), avances, blancos, nulos y «votos a candidaturas». **No hay campo de votantes**: se derivan como candidaturas + blancos + nulos. El `10` repite la cabecera y añade `candidatura6 · votos7`; su orden no está garantizado por mesa, así que el loader agrupa por clave.

La sección se publica con cuatro dígitos hasta 1993 y con tres dígitos más espacio o letra desde 1996; silver la guarda sin ceros a la izquierda (`1`, `11C`) para que una misma sección sea una fila entre elecciones. La mesa es una letra A–U; `U` es mesa única, no CERA.

### CERA

`09` incluye 72 filas CERA por proceso: 52 provinciales, 19 de CCAA y 1 nacional. Las de provincia `99` son sumas de las provinciales: ingerirlas triplicaría el voto exterior, así que el adaptador **solo carga las 52 provinciales** (municipio `<provincia>999`, distrito 09, sección 0000, mesa U). El nivel CCAA y nación se obtiene sumando en `gold`.

### Validaciones que no siempre cuadran

La comprobación de que la suma del `10` coincide con «votos a candidaturas» del `09` falla en los propios ficheros del ministerio en 1986, 1989, 1993, 1996, 2000, 2004 y 2015. Por eso `RELAXED_STATION_TOTALS` degrada esa validación a warning en esos años; en el resto sigue siendo un error. En 2015 el inconsistente es el campo del `09`, y los códigos CERA del `10` usan `9xxxxx` donde el `03` publica `0xxxxx`: el adaptador reescribe el código solo cuando el `0xxxxx` existe en el `03`.

Otras rarezas que el loader ya absorbe: el `09` de hasta 2004 marca «datos oficiales = N» en las mesas (no se usa para filtrar), hay mesas con censo pero sin votos (se cargan con votos a cero), y en 2015 el `03` lista 673 filas con 68 cabeceras `9xxxxx` que se agrupan por cabecera nacional.

## Gazetteer INE

Los nombres de CCAA, provincia y municipio salen de la relación oficial de municipios del INE, descargada a `refs/ine/` y convertida a tres CSV UTF-8: `comunidades.csv` (19 filas), `provincias.csv` (52) y `municipios.csv` (8.132). `load-geography` los carga de forma idempotente y los nombres actuales ganan.

Dos avisos: la CCAA 08 se llama literalmente `Castilla - La Mancha` en la fuente, y 184 municipios usan códigos de municipio `9xx` que son asignaciones reales del INE, no CERA —solo `999` es CERA—. Los municipios extintos que no están en el gazetteer se crean al ingerir con el nombre del `05` de su elección (13 códigos de 1986); si tampoco aparece, quedan sin nombre.

## Wikipedia: snapshot de revisión fija

La fuente de sondeos es la página «Opinion polling for the 2026 Spanish general election» de Wikipedia en inglés. No se guarda «lo que hay ahora», sino el wikitexto de una revisión concreta en `data/raw/polls/wikipedia-en/2026-general/{revid}.wikitext`. El texto es **CC BY-SA**: al reutilizarlo hay que citar la fuente y enlazar la revisión usada.

Estructura real de la página:

- Sección de nivel 4 `Voting intention estimates`, con subsecciones de nivel 5 por año. Un mismo año puede partirse en varias tablas (`2026 (with Broad Front)` y `2026 (before Broad Front)`).
- Cabecera a dos filas físicas: la primera declara columnas fijas y partidos con `rowspan="2"`; la segunda solo trae celdas de color. Sin expandir `rowspan`, las filas no cuadran.
- `rowspan` en datos: los bloques del CIS y sus reestimaciones comparten fecha y muestra y se cargan como filas propias con el literal completo en `poll.source`.
- `colspan` en datos: en `2026 (with Broad Front)`, una celda de partido con `colspan="2"` cubre `FA` y `FV`; el lexer la repite en ambas columnas y el valor se registra en las dos marcas. El loader avisa si la suma de porcentajes supera 100,5.
- Filas separadoras (vacías o con `colspan` sin texto) y filas de resultado de una elección (`style="background:#EFEFEF"`) se saltan; la columna `Lead` se ignora; referencias y notas al pie se descartan.

La página usa una celda por línea: el lexer tokeniza `|`/`!` al inicio de línea y no soporta la forma inline `||`/`!!`. Si alguna revisión futura la introduce, hay que ampliar el lexer.

### Valores y firma

- Fechas: día único, rango en el mismo mes o entre meses. El año sale de la sección; un rango que cruza el año resta uno al inicio. Si la página no conoce el trabajo de campo, usa la fecha de publicación.
- `?`, `–` y `<2.0` producen porcentaje nulo; una participación no numérica (`66–67`) produce `turnout` nulo con warning; una celda que solo lleva nota no genera resultado.
- La firma mezcla papeles: `Encuestadora/Medio` separa encuestadora y `poll.media`; `CIS (Reestimador)` guarda la proyección alternativa en `poll.reestimator`; un literal sin separadores solo tiene encuestadora. No se inventan papeles ni se fusionan literales como `CIS (JM)` y `CIS (Jaime Miquel)`.

## Antes de añadir otro proceso

<!-- openwiki: broken internal link [/openwiki/architecture/election-ingestion.md] link "/openwiki/architecture/election-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/poll-ingestion.md] link "/openwiki/architecture/poll-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Descargar el ZIP `MESA`, descomprimirlo en su carpeta, revisar `FICHEROS.doc` y las longitudes de registro del proceso, y comparar con lo anterior antes de dar por hecho que el layout no cambió. Los detalles de ejecución y cotejo están en `docs/ingestor/polls-run.md` y los flujos en [ingesta de elecciones](/openwiki/architecture/election-ingestion.md) e [ingesta de sondeos](/openwiki/architecture/poll-ingestion.md).
