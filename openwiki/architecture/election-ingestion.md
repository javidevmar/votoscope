---
type: "Referencia"
title: "Ingesta de elecciones (ficheros .DAT)"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-49d031f76efa63ad2eda72ae
    resource: repo://ingestor/src/ingestor/bronze.py
  - id: openwiki-source-b66146a4bebae9d1056bbbaa
    resource: repo://ingestor/src/ingestor/commands/elections.py
  - id: openwiki-source-9d4301ab7d3812e9f17a6726
    resource: repo://ingestor/src/ingestor/elections/adapters/__init__.py
  - id: openwiki-source-ec91d4fe52d8d4b0e2107af4
    resource: repo://ingestor/src/ingestor/elections/adapters/congreso.py
  - id: openwiki-source-a54c2fa3d1e4eda2ee5c515a
    resource: repo://ingestor/src/ingestor/elections/loaders/election.py
  - id: openwiki-source-2492afd54c2dcb36bbd2f310
    resource: repo://ingestor/src/ingestor/elections/loaders/silver.py
  - id: openwiki-source-a5879806c3a31b3a40e0a0e7
    resource: repo://ingestor/src/ingestor/elections/parsers/common.py
  - id: openwiki-source-7846888ac5e7ff07fa362b8e
    resource: repo://ingestor/src/ingestor/elections/parsers/file03.py
  - id: openwiki-source-d0658e326ab8961ac978a3ff
    resource: repo://ingestor/src/ingestor/elections/parsers/file09.py
  - id: openwiki-source-5cf8db24b5308e639e39f3da
    resource: repo://ingestor/src/ingestor/elections/parsers/file10.py
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Ingesta de elecciones (ficheros .DAT)

El comando `uv run ingestor ingest <ruta>` convierte una carpeta de elección —o una raíz con varias— en filas normalizadas de `silver` y, al final, refresca `gold`. El punto de entrada es fino: `commands/elections.py` delega en `ingest_path` y solo añade el refresco de las vistas materializadas cuando alguna elección quedó `processed`.

## Descubrimiento y selección del adaptador

`ingest_path` acepta un directorio con `.DAT` o una raíz cuyos hijos contienen `.DAT`; si no encuentra ninguno, aborta con `IngestError`. Cada directorio se identifica leyendo el primer registro del fichero `02*.DAT` y despachando por su código de proceso (los dos primeros caracteres) contra el registro de adaptadores. Hoy solo existe `02` → `CongresoAdapter`; Senado, autonómicas o municipales añadirían un módulo y una entrada sin tocar los parsers ni el loader.

El adaptador decide qué ficheros forman una elección: `02`, `03`, `05`, `09` y `10`, de los que `05` es opcional. Antes de registrar nada se comprueba que estén los obligatorios y que cada ruta resida bajo `RAW_DIR` (el bronce no acepta ficheros de fuera).

## Bronce: registro idempotente por contenido

Cada fichero se hashea con sha256 y se consulta `bronze.ingestion`. Las filas nuevas se insertan como `registered` con ruta relativa a `RAW_DIR`, tamaño y fuente (`infoelectoral`). Si todos los ficheros de la elección ya están `processed`, el directorio se salta salvo `--force`; un fichero corregido tiene otro sha256 y entra como registro nuevo. El registro es compartido con los sondeos y no conoce ningún formato de fuente.

## Carga en silver

`load_election` trabaja en una sola sesión:

1. Obtiene o crea la `silver.election` nacional por tipo y fecha.
2. Borra los hechos (`vote`, `turnout`) y las candidaturas (`party_election`) de esa elección: una recarga sustituye la elección completa, no mezcla versiones.
3. Parsea el `03` y crea una `party_election` por candidatura, agrupando la identidad de partido por su **cabecera nacional** mediante el resolver compartido de `parties.py`.
4. Lee el `09` para censo, blancos, nulos y el total publicado de candidaturas por mesa; resuelve municipios y mesas.
5. Lee el `10` para los votos por candidatura y mesa, normaliza el código de candidatura y acumula los totales por mesa.
6. Inserta participaciones y votos en lotes de 20 000 filas; las filas con cero votos no generan hecho.

Los parsers son independientes del proceso: leen registros de longitud fija en latin-1 y extraen campos por posición. El `02` da la identificación y fecha; el `03`, códigos, siglas, denominación y cabeceras provincial/regional/nacional; el `09` y el `10` comparten la cabecera de mesa (CCAA, provincia, municipio, distrito, sección y código). El `05` solo aporta nombres de municipios que ya no están en el gazetteer.

## Geografía y mesas

`load-geography` debe haberse ejecutado antes: si una provincia del fichero no existe en `silver.province`, la carga falla. Los municipios desconocidos se crean al vuelo con el nombre del `05` de esa elección o, si tampoco aparece, con `name = NULL` y un warning; los códigos `999` se crean como pseudo-municipio CERA. Las mesas se obtienen o crean por la clave natural `(municipio, distrito, sección, código)`, de modo que la misma mesa se reutiliza entre elecciones.

## Validaciones e invariantes

La carga falla si:

- el `03` tiene códigos de candidatura duplicados;
- el `10` referencia candidaturas que no están en el `03`, o mesas que no están en el `09`;
- la suma de votos del `10` por mesa no coincide con el campo «votos a candidaturas» del `09`.

La última comprobación se degrada a warning en los procesos donde los propios ficheros del ministerio no cuadran (`RELAXED_STATION_TOTALS`: 1986, 1989, 1993, 1996, 2000, 2004 y 2015). El adaptador también absorbe dos rarezas conocidas: normaliza los códigos `9xxxxx` del `10` de 2015 a `0xxxxx` cuando existen en el `03`, y descarta las filas agregadas de provincia `99` (totales CERA, no hechos de mesa).

Si algo falla después de registrar los ficheros, se marcan como `failed` y la excepción se propaga; el comando devuelve código 1. Si todo va bien, se marcan `processed`.

## Refresco de gold

<!-- openwiki: broken internal link [/openwiki/data/gold-contract.md] link "/openwiki/data/gold-contract.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`ingest` no refresca por elección: al terminar, y solo si algún resultado fue `processed`, llama una vez a `refresh_gold`. Una ejecución en la que todo se salta no invalida las vistas materializadas. El refresco y su contrato se detallan en [la capa gold](/openwiki/data/gold-contract.md).
