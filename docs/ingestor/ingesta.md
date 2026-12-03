# El ingestador: comandos y carga en `silver` y `gold`

Cómo funciona `ingestor/`: los comandos, el comportamiento de la ingesta y qué acaba en los esquemas `silver` y `gold`.
Para el formato de los ficheros fuente y sus rarezas, ver [`../../.agents/data-sources.md`](../../.agents/data-sources.md); para el modelo de datos, [`../../.agents/data-model.md`](../../.agents/data-model.md).

## Comandos

Script de consola `ingestor`, ejecutado con `uv run ingestor …` desde `ingestor/`.

### `ingestor load-geography`

Carga el gazetteer INE en `silver` (`autonomous_community`, `province` y `municipality`).

- Lee `INE_DIR` (por defecto `refs/ine/`): `comunidades.csv`, `provincias.csv` y `municipios.csv` (formato y procedencia en [data-sources.md](../../.agents/data-sources.md)).
- Es idempotente: inserta lo que falta y actualiza nombres y mapeos; **no borra nada** (los pseudo-municipios CERA y los municipios extintos que crea la ingesta se conservan).
- Hay que ejecutarlo antes de la primera ingesta: `ingest` falla si falta una provincia.

```sh
uv run ingestor load-geography
```

### `ingestor ingest <ruta> [--force]`

Ingiere una elección, o varias, desde ficheros locales.

- `<ruta>` puede ser una carpeta de elección (con los `.DAT` dentro) o una raíz con varias carpetas de elección; se recorren todas en orden alfabético.
- El adaptador se elige por el código de proceso del fichero `02*.DAT` (Congreso = `02`; el registro está en `elections/adapters/`).
- Ficheros requeridos: `02`, `03`, `09` y `10`; el `05` es opcional (solo se usa para nombrar municipios extintos).
- Los ficheros deben estar bajo `RAW_DIR` (por defecto `data/raw/`), porque `bronze.ingestion.file_path` es relativo a esa carpeta. La copia de trabajo es `data/raw/congreso/{código}/`.
- Si todos los ficheros de una elección ya están `processed` en bronce (mismo sha256), la elección **se salta**; con `--force` se recarga igualmente.
- Un error en una elección no aborta las demás: se registra y se sigue; el proceso sale con código 1 si alguna falló (0 si todo quedó `processed` o `skipped`).
- Al terminar, si algún fichero quedó `processed`, refresca las cuatro vistas materializadas de `gold` y recalcula `gold.election_seat` **una sola vez** (fuera del bucle de elecciones). Si todo se saltó, no refresca nada (ver «Esquema `gold`»).

```sh
uv run ingestor ingest ../data/raw/congreso/02202307        # una elección
uv run ingestor ingest ../data/raw/congreso                 # todas las que haya
uv run ingestor ingest ../data/raw/congreso/02202307 --force
```

### `ingestor fetch-polls [--page <título>]`

Descarga a bronce el wikitexto de una revisión **fija** de la página de sondeos de Wikipedia (por defecto, «Opinion polling for the 2026 Spanish general election»).

- Resuelve la revisión actual con la API (`action=query&prop=revisions&rvprop=ids|timestamp&redirects=1`) y descarga el wikitexto de esa revisión con `index.php?oldid={revid}&action=raw` (la revisión queda fijada por `oldid`).
- Escribe una fila en `bronze.poll_snapshot` con `revision_id`, el título (`page`), el wikitexto, su `sha256` y estado `registered`. **No crea ficheros**: el bronce de sondeos es la tabla, no `data/raw/`.
- Si esa revisión ya está en `bronze.poll_snapshot`, no descarga: el ciclo **sin novedades es una sola llamada a la API** y termina con exit 0.
- Si el `sha256` del contenido ya existe bajo otra revisión, no inserta una fila duplicada (avisa de la revisión que ya lo almacena) y sale con 0.
- Peticiones con `urllib` de la biblioteca estándar, User-Agent identificativo, timeout de 30 s y un reintento; si la petición falla tras el reintento, sale con exit 1, log de error y ninguna fila nueva.
- Necesita base de datos: el CLI inyecta `SessionLocal`.

```sh
uv run ingestor fetch-polls
uv run ingestor fetch-polls --page "Opinion polling for the 2027 Spanish general election"
```

### `ingestor ingest-polls [ruta | --from-bronze] [--force]`

Carga en `silver` los sondeos de un snapshot de Wikipedia, desde `bronze.poll_snapshot` o desde un fichero local.

- `--from-bronze` lee las filas de `bronze.poll_snapshot` que no estén `processed`, en orden ascendente de `revision_id`, sin leer ningún fichero local; es la vía del ciclo 2×/día. La ruta posicional se ignora.
- Sin `--from-bronze`, `<ruta>` puede ser un fichero de snapshot o un directorio; sin ruta se procesan los `.wikitext` bajo `RAW_DIR/polls/` (recursivo). El nombre debe ser `{revision_id}.wikitext` y el fichero debe estar bajo `RAW_DIR`.
- En la ruta local, la primera vez inserta la fila de `bronze.poll_snapshot` con `page` nulo (el fichero no lleva el título), el `sha256` del contenido y estado `registered`; si la revisión ya existe **no la modifica** (se carga su wikitexto de bronce). Si el `sha256` ya está bajo otra revisión (un fichero copiado), reutiliza esa fila con un warning.
- El estado vive en `bronze.poll_snapshot` (`registered` → `processed` | `failed`); `bronze.ingestion` no se toca para los sondeos.
- **Guard de revisión**: un snapshot con `revision_id` anterior al máximo ya cargado (`max(poll.revision_id)`) se ignora con warning y sale con 0; `--force` reprocesa tanto los `processed` como los anteriores.
- Antes de decidir qué snapshots están pendientes corre el **pase de resolución de elección** (ver «Comportamiento de `ingest-polls`»); también cuando no hay ningún snapshot nuevo.
- Un error en un snapshot no aborta los demás: se registra y se sigue; sale con código 1 si alguno falla (0 si todo queda `processed`/`skipped`, también sin snapshots pendientes).
- No refresca las vistas materializadas de resultados: los sondeos son vistas normales y reflejan `silver` al instante.

```sh
uv run ingestor ingest-polls --from-bronze                     # ciclo 2×/día (sin ficheros)
uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext
uv run ingestor ingest-polls ../data/raw/polls --force
```

### `ingestor refresh-gold [--concurrently]`

Refresca las cuatro **vistas materializadas** de resultados de `gold`
(`election_summary`, `result_by_area`, `result_by_station`, `station_turnout`)
y recalcula la tabla calculada `gold.election_seat`.

- Sin opciones, refresca las cuatro en una transacción y actualiza estadísticas
  (`ANALYZE`): los lectores ven el cambio de golpe; después reescribe
  `gold.election_seat` en su propia transacción.
- `--concurrently` usa `REFRESH MATERIALIZED VIEW CONCURRENTLY`: no bloquea a
  los lectores (algo más lento) y exige los índices únicos, que crea la
  migración. El recálculo de `gold.election_seat` es un `DELETE`/upsert por
  `method` en una transacción, invisible a medias para los lectores.
- `election_seat` se calcula con el D'Hondt registrado (`dhondt`) y los escaños
  provinciales oficiales de `ingestor/src/ingestor/data/congress_seats.toml`;
  solo se reemplazan los métodos pedidos (por defecto `dhondt`).
- Es idempotente: ejecutarlo dos veces con los mismos datos deja el mismo
  contenido y los mismos ids. Sale con código 0; los errores de SQL suben como
  cualquier loader.
- No toca `silver` ni bronce: solo recalcula las instantáneas de `gold`.
- Las dos vistas de sondeos (`poll_flat`, `poll_trend`) no se refrescan: son
  vistas normales.

```sh
uv run ingestor refresh-gold
uv run ingestor refresh-gold --concurrently
```

## Configuración (entorno)

Variables de entorno (pydantic-settings; un `.env` en `ingestor/` las sobrescribe):

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `DATABASE_URL` | Postgres de `docker-compose.yml` (`localhost:5434`) | conexión a la base de datos |
| `RAW_DIR` | `data/raw/` (raíz del repo) | bronce: ficheros fuente inmutables |
| `INE_DIR` | `refs/ine/` | gazetteer INE en CSV |
| `LOG_LEVEL` | `INFO` | nivel de log (`DEBUG`…`CRITICAL`) |

## Comportamiento de `ingest`

Por cada carpeta de elección, todo el trabajo de plata va en **una transacción**; el registro en bronce y los cambios de estado van en transacciones aparte:

1. **Identificación**: se localizan los ficheros, se comprueba que están bajo `RAW_DIR` y se parsea el `02` (tipo de proceso y fecha de celebración).
2. **Bronce**: se calcula el sha256 de cada fichero. Los sha nuevos se registran en `bronze.ingestion` (`registered`, ruta relativa, tamaño, fuente `infoelectoral`). Si todos los ficheros de la elección ya están `processed`, se salta (salvo `--force`).
3. **Recarga**: se busca o crea la fila de `silver.election` y se **borran** los hechos y candidaturas previos de esa elección (`vote`, `turnout` y `party_election`). Reingerir una elección = borrar y recargar; `party` (identidad) y la geografía no se tocan.
4. **Candidaturas** (`03`): cada **cabecera nacional** se resuelve con la resolución
   compartida de `parties.py` sobre el catálogo `data/party_catalog.toml` (catálogo →
   nombre existente → alta con warning): las grafías de la misma marca (`B.N.G.`/`BNG`)
   acaban en una sola fila de `party`, con el slug canónico del catálogo (si el slug
   choca, lleva el código de cabecera). Cada fila del `03` se inserta como
   `party_election`, con su código, siglas y denominación.
5. **Mesas y participación** (`09`): se descartan las filas agregadas de CERA (provincia `99`) y, por cada mesa:
   - el municipio se resuelve contra la geografía; si no existe, se crea: pseudo-municipio CERA (`<provincia>999`, nombre «CERA») o municipio extinto con el nombre del `05` de esa misma elección (si no hay nombre en ninguna fuente, queda `NULL` y se avisa por log);
   - la mesa (`polling_station`) se busca o crea por (municipio, distrito, sección, código): es agnóstica a la elección;
   - se inserta el `turnout` (censo INE, blancos y nulos).
6. **Votos** (`10`): se descartan los agregados de CERA, se normalizan los códigos `9xxxxx` de 2015, se comprueba que cada candidatura existe en el `03` y cada mesa en el `09` (si no, error y rollback) y se insertan los `vote` por candidatura y mesa. Las filas con 0 votos no se guardan.
7. **Validación**: la suma de votos del `10` debe cuadrar con el campo «votos a candidaturas» del `09` de cada mesa. En los procesos donde los ficheros del ministerio no cuadran entre sí (1986, 1989, 1993, 1996, 2000, 2004 y 2015; ver [data-sources.md](../../.agents/data-sources.md)) se degrada a warning; en el resto, una diferencia aborta la elección.
8. **Estados**: si todo va bien, el commit deja los hechos en `silver` y los ficheros pasan a `processed`; si algo falla, la transacción se deshace y los ficheros de esa ejecución quedan `failed` (la próxima ejecución la reintenta).

## Comportamiento de `ingest-polls`

Por cada snapshot, todo el trabajo de plata va en **una transacción**; el estado en `bronze.poll_snapshot` va en transacciones aparte (igual que en `ingest`):

1. **Resolución de elección**: al inicio de cada ejecución, cada sondeo con `election_id` nulo se enlaza a la primera elección del mismo `election_type`, de ámbito nacional (sin CCAA ni municipio) y fecha estrictamente posterior a su `fieldwork_end`. Sin candidata o sin `fieldwork_end`, queda nulo. Es idempotente (solo mira los nulos), así que un sondeo cargado en una ejecución queda enlazado en la siguiente; también corre sin snapshots pendientes.
2. **Bronce**: el snapshot se lee de `bronze.poll_snapshot` (vía `--from-bronze`) o se inserta desde un `.wikitext` local (`page` nulo, `sha256` del fichero, `registered`). Una revisión existente no se modifica: su wikitexto, `sha256` y `page` son inmutables; solo cambia `status`. Si un fichero local repite el `sha256` de otra revisión, se reutiliza esa fila con un warning (el `sha256` es único). `bronze.ingestion` no se usa para sondeos.
3. **Guard de revisión**: si el `revision_id` es anterior a `max(poll.revision_id)`, el snapshot se omite con warning (salvo `--force`); no se inserta ni se modifica bronce.
4. **Parseo**: el wikitexto **de bronce** se convierte en filas de sondeo con el adaptador de la fuente (`polls/adapters/wikipedia_polls.py`).
5. **Validaciones** (antes de tocar `silver`): cada fila necesita firma (literal y nombre de encuestadora) y al menos dos partidos con valor; porcentajes 0–100, escaños 0–350 y `seats_min ≤ seats_max`; un snapshot sin sondeos es error (protege el borrado total de `silver`). La suma de porcentajes de un sondeo por encima de 100.5 solo avisa (la página no publica «otros»).
6. **Plata (una transacción)**: get-or-create de `pollster` (por el slug de la firma) y de
   `party`: el adaptador resuelve cada rótulo de columna contra el catálogo
   `data/party_catalog.toml` y el loader convierte cada clave en fila con la resolución
   compartida de `parties.py` (catálogo → nombre existente → alta con warning); un rótulo
   sin ficha se conserva con su literal y el resolver lo da de alta con un warning.
   El adaptador separa además los papeles del literal de firma —encuestadora, medio y
   reestimador— y el loader los escribe en `poll.source` (literal completo),
   `poll.media` y `poll.reestimator` (nulos cuando el literal no los distingue).
   **Borrado total** de `poll`/`poll_result` e inserción de las filas del snapshot, con
   `poll.revision_id` = la revisión del snapshot de bronce (FK a
   `bronze.poll_snapshot.revision_id`). `silver` refleja el último snapshot ingerido;
   el histórico de revisiones vive en bronce y el linaje se consulta con un `JOIN` por
   `revision_id`.
   La recarga (`--force`) es idempotente: reemplaza `poll`/`poll_result` enteros, así que
   el mismo snapshot deja el mismo contenido sin duplicar filas.
7. **Estados**: si todo va bien, los sondeos quedan en `silver` y la fila de `bronze.poll_snapshot` pasa a `processed`; si algo falla, la transacción de `silver` se deshace, la fila queda `failed` y la próxima ejecución la reintenta. Un fallo no aborta el resto de snapshots.

- Las filas de `poll` cargadas antes de la migración de `media`/`reestimator` quedan con esas columnas nulas hasta recargar el snapshot con `uv run ingestor ingest-polls --from-bronze --force`; sin `--force`, el estado `processed` y el guard de revisión saltan el snapshot.

## Qué queda en `silver`

| Tabla | Contenido |
| --- | --- |
| `autonomous_community`, `province`, `municipality` | geografía INE; los municipios CERA y los extintos los crea la ingesta; `name` solo es `NULL` si no hay nombre en ninguna fuente |
| `election` | una fila por proceso (tipo `congress`, fecha; ámbito nulo = nacional) |
| `party` | identidad del partido (catálogo `data/party_catalog.toml` vía `parties.py`; `slug` único) |
| `party_election` | candidatura por elección, tal y como la publica el `03` |
| `polling_station` | mesa (municipio, distrito, sección, código), compartida entre elecciones |
| `turnout` | censo INE, blancos y nulos por mesa y elección |
| `vote` | votos por candidatura y mesa (las filas con 0 votos no se guardan) |
| `pollster` | encuestadora que firma el sondeo (slug único; se crea al vuelo desde la firma) |
| `poll` | un sondeo por fila del snapshot: `source` (literal de cabecera), `media` y `reestimator` (medio/comisionante y autor de la proyección alternativa extraídos del literal; nulos si no los distingue), `election_type` (`congress`), `election_id` (nulo hasta que el pase de resolución encuentra elección), fechas de trabajo de campo, muestra, participación y `revision_id` de procedencia |
| `poll_result` | porcentaje y proyección de escaños (`seats_min`/`seats_max`) por partido y sondeo |

- Los votantes no se almacenan: se derivan como `sum(vote.votes) + blank_votes + null_votes`.
- Los sondeos (`pollster`, `poll`, `poll_result`) los carga `ingest-polls` y se reemplazan enteros en cada carga: `silver` refleja el último snapshot ingerido, no un histórico; recargar el mismo snapshot (`--force`) es idempotente y deja el mismo contenido.
- No se cargan: el `04` (candidatos), los agregados `05`–`08` (el `05` solo se usa como fuente de nombres) ni las filas agregadas de CERA (CCAA y nacional: son sumas de las provinciales).
- `bronze.ingestion` guarda una fila por fichero leído de elecciones (ruta, sha256, tamaño, fuente y estado); los snapshots de sondeos viven en `bronze.poll_snapshot`.

## Esquema `gold`

`gold` no se carga a mano: son **relaciones de solo lectura** construidas sobre
`silver`. El DDL de las vistas vive en `ingestor/src/ingestor/gold.py`
(`matview_ddl()`, `index_ddl()` y `view_ddl()`), única fuente que consumen la
migración y los tests; `gold.election_seat` la calcula
`ingestor/src/ingestor/elections/seats.py` con los escaños oficiales de
`data/congress_seats.toml`. Los agregados, porcentajes y escaños solo existen
aquí (la web no los recalcula).

- Las cuatro de resultados son **vistas materializadas** con índices: son
  instantáneas y se refrescan con `ingestor refresh-gold [--concurrently]` y al
  final de `ingest` cuando algún fichero quedó `processed`.
- `gold.election_seat` es una **tabla calculada** de escaños por provincia,
  partido y `method` (`dhondt` por defecto), poblada por el mismo refresco; solo
  guarda partidos con escaños y es idempotente.
- Las dos de sondeos son **vistas** normales: reflejan `silver` al instante y
  no se refrescan (además `poll_trend` conserva su `ORDER BY` contractual).

| Relación | Tipo | Grano |
| --- | --- | --- |
| `gold.election_summary` | materializada | una fila por elección con censo, nulos, blancos, candidaturas, válidos, votantes y participación |
| `gold.result_by_area` | materializada | una fila por (elección, nivel, área, partido); `level` = `national`, `community`, `province` o `municipality` |
| `gold.result_by_station` | materializada | una fila por (elección, mesa, partido) con la identidad y geografía de la mesa |
| `gold.station_turnout` | materializada | una fila por (elección, mesa) con censo, nulos, blancos, válidos, votantes y participación |
| `gold.election_seat` | tabla calculada | una fila por (elección, `method`, provincia, partido) con sus escaños; `dhondt` reparte los escaños oficiales de `congress_seats.toml` |
| `gold.poll_flat` | vista | una fila por (sondeo, partido): encuestadora, fechas, muestra, `pct`, escaños y snapshot (`source`/`revision_id`) |
| `gold.poll_trend` | vista | la misma fila con `poll_date` = fin (o inicio) del trabajo de campo, ordenada para la tendencia |

- Se aplican con `uv run alembic upgrade head` (la migración crea el esquema,
  las cuatro vistas materializadas —pobladas y con sus índices—, las dos vistas
  y la tabla `gold.election_seat` con su `GRANT SELECT`). `alembic check`
  excluye las vistas del autogenerate con `include_object` en `alembic/env.py`
  (`info["view"]` y `info["matview"]`), pero vigila `election_seat` como tabla.
- Un cambio de columnas o de SQL de una vista es **otra migración** con
  `matview_ddl()`, `index_ddl()` o `view_ddl()` actualizados; un cambio de
  `gold.election_seat` pasa por `models.py` y una migración autogenerada.
  Nunca se edita una relación a mano ni se duplica su SQL.
- Contrato pantalla ↔ vista, índices y refresco:
  [`../db/gold.md`](../db/gold.md).
