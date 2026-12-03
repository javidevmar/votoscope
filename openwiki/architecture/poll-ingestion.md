---
type: "Referencia"
title: "Ingesta de sondeos desde Wikipedia"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-847035936fe32fba4469dbf7
    resource: repo://ingestor/src/ingestor/polls/adapters/wikipedia_polls.py
  - id: openwiki-source-630e253925be7463bfd7bdeb
    resource: repo://ingestor/src/ingestor/polls/fetch.py
  - id: openwiki-source-77879f848c97785466c9bb5c
    resource: repo://ingestor/src/ingestor/polls/loaders/polls.py
  - id: openwiki-source-eef21bebd5086e663d791410
    resource: repo://ingestor/src/ingestor/polls/loaders/silver.py
  - id: openwiki-source-f5377a001c2d823e491ec8ba
    resource: repo://ingestor/src/ingestor/polls/parsers/wikitext.py
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Ingesta de sondeos desde Wikipedia

Los sondeos son el único dato que Votoscope descarga por sí mismo. El contrato no es «los sondeos actuales», sino **el wikitexto de una revisión concreta**: cada snapshot queda en bronce con su `revision_id` y cada carga se puede auditar contra esa revisión.

## Captura del snapshot

`uv run ingestor fetch-polls [--page <título>]` hace dos llamadas a la API de Wikipedia usando solo `urllib`:

1. Resuelve la revisión actual de la página (`action=query`, `prop=revisions`, `rvprop=ids|timestamp`).
2. Descarga el wikitexto canónico de esa revisión (`index.php?oldid=…&action=raw`).

El destino es `data/raw/polls/wikipedia-en/2026-general/{revid}.wikitext` (o un slug del título para otras páginas). La escritura es atómica —fichero temporal junto al destino, `fsync` y `os.replace`— para no dejar nunca un snapshot parcial. Si el fichero ya existe, no se vuelve a descargar: el contrato del snapshot es inmutable. El cliente usa User-Agent identificable, timeout de 30 s y un reintento.

## Entrada en bronce y guard de revisión

`ingest-polls [ruta] [--force]` acepta un fichero o un directorio recursivo (por defecto `RAW_DIR/polls`). Antes de decidir qué está pendiente ejecuta el pase que enlaza sondeos con elecciones; después procesa los snapshots **de revisión más antigua a más nueva**, para que el guard no marque como viejo un snapshot que aún no se había cargado.

Para cada snapshot:

- El nombre debe ser `<revid>.wikitext`; el número es la revisión.
- Se registra en `bronze.ingestion` con fuente `wikipedia-en` y estado `registered`.
- Si ya está `processed`, se salta salvo `--force`.
- Si su revisión es menor que `max(poll.revision_id)`, se ignora con warning salvo `--force`: silver refleja siempre el snapshot más reciente.
- Un error de parseo o carga marca el fichero `failed` y no aborta los demás.

## Lexer genérico de wikitexto

`polls/parsers/wikitext.py` es agnóstico a la fuente: tokeniza bloques `{|…|}`, filas `|-` y celdas `|`/`!`, y devuelve tablas con atributos. Limpia referencias `<ref>`, plantillas `{{efn}}`, `{{smaller}}`, `{{font|text=…}}`, negritas y `<br>` hasta un punto fijo; expande `colspan` repitiendo la celda y `rowspan` reinyectándola en las filas siguientes, con relleno cuando una fila se queda corta. El separador de atributos y contenido es el primer `|` de nivel superior, ignorando los que están dentro de `{{…}}`, `[[…]]` y etiquetas.

## Reglas de la fuente

`polls/adapters/wikipedia_polls.py` traduce las tablas a `PollRow`:

- Busca la sección de nivel 4 `Voting intention estimates` y, dentro, las subsecciones de nivel 5 cuyo título empieza por un año; cada tabla de esas subsecciones es una tabla de sondeos.
- La fila de cabecera debe contener las cuatro columnas fijas (`Polling firm/Commissioner`, `Fieldwork date`, `Sample size`, `Turnout`). Las celdas se leen por el rol que les asigna el plan de columnas, nunca por posición; la columna `Lead` se ignora y las demás se mapean al catálogo de partidos.
- Se descartan filas de cabecera, filas separadoras (vacías con `colspan`), filas con el estilo de fila de resultado y filas cuyo número de celdas no coincide con la cabecera.
- Las fechas se interpretan con el año de la sección (`5–7 Mar`, `28 Feb–1 Mar`, día único); un rango que cruza el año resta uno al año inicial. Formatos desconocidos producen `NULL` y warning.
- La firma literal se separa en encuestadora, medio y reestimador: el paréntesis final es el reestimador (proyección alternativa), y el primer `/` del resto separa la firma del medio/comisionante. El literal original se guarda íntegro en `poll.source`.
- Cada celda de partido se lee como porcentaje en la primera línea y escaños en la segunda (`N` o `N/M`).

La tolerancia es deliberada: la deriva de la fuente degrada a warning y a valor nulo o fila saltada, nunca a excepción. Este comportamiento es el que absorbe los cambios de columnas y `colspan` del snapshot.

## Carga en silver

`load_polls` valida antes de tocar datos: al menos un sondeo, firma y encuestadora no vacías, al menos dos partidos con valor, porcentajes y participación entre 0 y 100, escaños entre 0 y 350 y `seats_min <= seats_max`. Después:

- Obtiene o crea encuestadoras por slug.
- Resuelve los partidos con el resolver compartido del catálogo.
- **Borra `poll_result` y `poll` completos** y los reinserta: silver refleja el último snapshot, mientras el historial de revisiones vive en bronce.
- Avisa (sin fallar) si los porcentajes de un sondeo suman más de 100,5, porque la página no publica una columna «otros».

## Enlace con elecciones

Al inicio de cada ejecución —también sin snapshots nuevos— `resolve_poll_elections` enlaza cada sondeo con `election_id` nulo a la **primera elección nacional del mismo tipo posterior al final de su trabajo de campo**. Solo considera elecciones sin CCAA ni municipio; un sondeo sin fecha de fin o sin elección posterior queda con `election_id = NULL`. El pase es idempotente y no recalcula los ya enlazados.
