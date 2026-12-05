# Esquema gold: tabla calculada, vistas materializadas y contrato con la web

`gold` contiene relaciones de solo lectura: las cuatro de resultados son
**vistas materializadas** con índices, las dos de sondeos son **vistas** y
`gold.election_seat` es la única **tabla calculada** (la escribe el ingestor y
la web solo la lee). La web las consulta en servidor (Server Components) y
**no agrega hechos**: los totales, porcentajes y escaños vienen calculados por
las relaciones. Nunca se leen tablas `silver` desde la web, y la web no
redefine columnas ni semántica: si falta un dato para una pantalla, se añade
una relación en el ingestador (nueva migración + ERD + este documento).

Las relaciones se crean con `uv run alembic upgrade head`; el DDL de las
vistas vive en `ingestor/src/ingestor/gold.py` (`matview_ddl()`, `index_ddl()`
y `view_ddl()`), y la tabla `gold.election_seat` sale de la migración y de la
lógica de `ingestor/src/ingestor/elections/seats.py`, nunca a mano. El rol de
Postgres de solo lectura de la web se crea en la feature 16 y recibe `SELECT`
sobre la tabla nueva en su migración.

## Relaciones

| Relación | Tipo | Grano | Consulta |
| --- | --- | --- | --- |
| `election_summary` | materializada | una fila por elección, con sus totales | hechos agregados (censo, nulos, blancos, candidaturas, válidos, votantes, participación) |
| `result_by_area` | materializada | una fila por (elección, nivel, área, partido) | resultados agregados por nación, CCAA, provincia o municipio |
| `result_by_station` | materializada | una fila por (elección, mesa, partido) | votos y porcentaje de cada partido en una mesa |
| `station_turnout` | materializada | una fila por (elección, mesa) | censo, nulos, blancos, válidos, votantes y participación de la mesa |
| `election_seat` | tabla calculada | una fila por (elección, método, provincia, partido) con `seats` | escaños por provincia calculados con D'Hondt (`dhondt`) y su `method` |
| `poll_flat` | vista | una fila por (sondeo, partido) | tabla plana de sondeos: encuestadora, fechas, muestra, %, escaños |
| `poll_trend` | vista | una fila por (sondeo, partido), ordenada por trabajo de campo | serie temporal para el gráfico de tendencia |

Columnas exactas, tipos y nullabilidad: `ingestor/src/ingestor/models.py`
(sección `gold`) y la página «Gold» de [`schema.drawio`](schema.drawio).

### Índices

Nueve índices, alineados con los filtros del contrato y con el requisito de un
índice único por vista materializada para `REFRESH MATERIALIZED VIEW
CONCURRENTLY`:

| Índice | Relación | Columnas |
| --- | --- | --- |
| `uq_gold_election_summary_election_id` | `election_summary` | `election_id` (único) |
| `uq_gold_result_by_area_grain` | `result_by_area` | `election_id`, `level`, `community_ine_code`, `province_ine_code`, `municipality_id`, `party_id` (único, `NULLS NOT DISTINCT`) |
| `ix_gold_result_by_area_province` | `result_by_area` | `election_id`, `level`, `province_ine_code` |
| `uq_gold_result_by_station_grain` | `result_by_station` | `election_id`, `polling_station_id`, `party_id` (único) |
| `ix_gold_result_by_station_municipality` | `result_by_station` | `election_id`, `municipality_ine_code` |
| `uq_gold_station_turnout_grain` | `station_turnout` | `election_id`, `polling_station_id` (único) |
| `ix_gold_station_turnout_municipality` | `station_turnout` | `election_id`, `municipality_ine_code` |
| `uq_gold_election_seat_grain` | `election_seat` | `election_id`, `method`, `province_ine_code`, `party_id` (único) |
| `ix_gold_election_seat_election_method_party` | `election_seat` | `election_id`, `method`, `party_id` |

## Refresco

Las vistas materializadas son instantáneas: los hechos nuevos **no aparecen
hasta el siguiente refresco** (la web puede servir datos obsoletos entre
refrescos; es el precio de responder en milisegundos).

- `uv run ingestor ingest <ruta>` refresca las cuatro **una sola vez al final**,
  y solo si algún fichero quedó `processed`; una ejecución en la que todo se
  salta no refresca nada. Tras las vistas, recalcula también
  `gold.election_seat`.
- `uv run ingestor refresh-gold` refresca las cuatro y recalcula
  `gold.election_seat`; es idempotente (un segundo pase sobre los mismos hechos
  deja exactamente las mismas filas).
- `uv run ingestor refresh-gold --concurrently` usa `REFRESH MATERIALIZED VIEW
  CONCURRENTLY`: no bloquea a los lectores y exige los índices únicos de arriba.
  El recálculo de `gold.election_seat` va en su propia transacción con
  `DELETE`/`INSERT`/upsert por `method`, así que los lectores nunca ven la tabla
  vacía ni a medias.
- El refresco de `election_seat` reemplaza **solo los métodos pedidos**
  (`dhondt` por defecto); un método registrado con `register_method()` conserva
  sus filas si no se incluye en `methods`.
- `uv run ingestor ingest-polls` **no** refresca nada: los sondeos son vistas y
  reflejan `silver` al instante; tampoco toca `gold.election_seat`.

## Contrato gold ↔ front

| Pantalla | Vista(s) | Filtro / orden |
| --- | --- | --- |
| Elecciones — índice (`/elecciones`) | `election_summary` | todas las elecciones, `order by election_date desc, election_id desc` |
| Elecciones — ficha (`/elecciones/[id]`) | `election_summary` + `result_by_area` + `election_seat` | `election_id = …`; resultados `level = 'national'`; escaños `method = 'dhondt'` con `sum(seats)` agrupado por `party_id` |
| Elecciones — desglose por CCAA (`/elecciones/[id]` y `/elecciones/[id]/ccaa/[code]`) | `result_by_area` + `election_seat` + `station_turnout` | `election_id = $1 and level = 'community'` (`order by community_ine_code asc, votes desc, party_id asc`); escaños por CCAA sumando `election_seat.seats` (`election_id = $1 and method = $2`, `'dhondt'` por defecto) vía `join gold.result_by_area` (`level = 'province'`, `province_ine_code`, `party_id`) agrupado por `(community_ine_code, party_id)`; resumen de participación y votos sumando `station_turnout` (`election_id = $1 and community_ine_code = $2 group by community_ine_code`) (BFF `GET /api/gold/elections/[id]/territory?level=community`) |
| Elecciones — desglose provincial (`/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]`) | `result_by_area` + `election_seat` + `station_turnout` | `election_id = $1 and level = 'province' and community_ine_code = $2` (provincias de una CCAA) o `election_id = $1 and level = 'province' and province_ine_code = $2` (ficha provincial); escaños desde `election_seat` (`election_id = $1 and method = $2`) filtrado por `community_ine_code` vía `join gold.result_by_area` (`level = 'province'`) o directo por `province_ine_code`; resumen de participación y votos sumando `station_turnout` (`election_id = $1 and province_ine_code = $2 group by province_ine_code`) (BFF `GET /api/gold/elections/[id]/territory?level=province&community=…\|province=…`) |
| Resultados — portada (última general) | `election_summary` | `order by election_date desc limit 1` |
| Resultados — nacional | `result_by_area` | `election_id = … and level = 'national'` |
| Resultados — mapa de CCAA | `result_by_area` | `election_id = … and level = 'community'` |
| Resultados — provincia | `result_by_area` | `election_id = … and level = 'province' and community_ine_code = …` |
| Resultados — municipio | `result_by_area` | `election_id = … and level = 'municipality' and province_ine_code = …` |
| Resultados — escaños nacionales | `election_seat` | `election_id = … and method = 'dhondt'`, `sum(seats)` agrupado por `party_id` |
| Resultados — escaños por provincia | `election_seat` + `result_by_area` | `election_id = … and method = 'dhondt'` y `province_ine_code = …` (nivel `province`) |
| Resultados — mesas del municipio | `station_turnout` + `result_by_station` | `election_id = … and municipality_ine_code = …` |
| Resultados — detalle de mesa | `station_turnout` + `result_by_station` | `election_id = … and polling_station_id = …` |
| Sondeos — tendencia | `poll_trend` | series por `party_slug`, x = `poll_date` (ya ordenada) |
| Sondeos — tabla (`/sondeos`) | `poll_flat` | filtros opcionales por `pollster_slug` y `party_slug`; agrupación por `poll_id` con paginación en servidor (`GROUP BY poll_id, fieldwork_end, fieldwork_start ORDER BY COALESCE(fieldwork_end, fieldwork_start) DESC NULLS LAST, poll_id DESC LIMIT $3 OFFSET $4` + `WHERE poll_id = ANY($1::int[])`); fechas de trabajo de campo, muestra, participación, partido destacado, enlace a `/sondeos/[id]` y atribución de la UI con licencia CC BY-SA y `Fuente: <source>`; el JSON del BFF conserva `source`/`revision_id` (BFF `GET /api/gold/polls`) |
| Sondeos — ficha (`/sondeos/[id]`) | `poll_flat` | `WHERE poll_id = $1` ordenado por `pct DESC NULLS LAST, seats_max DESC NULLS LAST, seats_min DESC NULLS LAST, party_name ASC, party_slug ASC`; hemiciclo de escaños estimados por la media redondeada de los rangos, resumen de 6 métricas, tabla con mini barras adaptativas `0–50%`, `%` y rangos `min–max` preservados y atribución de la UI con licencia CC BY-SA y `Fuente: <source>`; el JSON del BFF conserva `source`/`revision_id` (BFF `GET /api/gold/polls/[id]`) |

## Semántica

- **`level`** es vocabulario cerrado: `national`, `community`, `province` o
  `municipality`. Cada fila de `result_by_area` lleva solo las columnas de
  área de su nivel (las demás son `NULL`); la de provincia incluye además su
  CCAA para colorear y enlazar sin joins.
- **Votos válidos** = votos a candidaturas + votos en blanco. **Votantes** =
  válidos + nulos.
- **`pct`** (en `result_by_area` y `result_by_station`) = votos del partido /
  votos válidos del área o mesa × 100, redondeado a 2 decimales; `NULL` si el
  denominador es 0.
- **`turnout_pct`** = votantes / censo × 100, redondeado a 2 decimales; `NULL`
  si el censo es 0. El turnout de una comunidad autónoma o provincia se agrega
  desde `gold.station_turnout` sumando por mesa (`SUM(census)`, `SUM(voters)`,
  `SUM(valid_votes)`, etc.) filtrado por `community_ine_code` o
  `province_ine_code`, no desde las filas de `result_by_area`.
- **`party_color`** puede ser `NULL` (la web usa su color por defecto para esa
  marca); `municipality_name` también puede ser `NULL` (municipios extintos sin
  nombre en la fuente).
- **Sondeos**: `poll_date` = `coalesce(fieldwork_end, fieldwork_start)`; la
  vista no filtra, así que `pct` y `seats_min`/`seats_max` pueden llegar
  `NULL` (la web deja el hueco en la serie). `source` y `revision_id`
  identifican el snapshot de Wikipedia y alimentan la atribución (feature 17).
- **Escaños**: `gold.election_seat` es la única tabla calculada de `gold`.
  Guarda solo partidos con `seats > 0` (grano `(election_id, method,
  province_ine_code, party_id)`, `CHECK (seats > 0)`); el total nacional de un
  partido es la suma de sus provincias y todas las provincias de una elección
  suman `350`. El total de una comunidad autónoma se obtiene sumando
  `gold.election_seat.seats` sobre sus provincias mediante su relación 1 a 1 con
  `gold.result_by_area` (`level = 'province'`), sin añadir columnas ni vistas
  nuevas.
- **`method`**: columna de vocabulario extensible; `'dhondt'` es el método por
  defecto (LOREG Art. 163: umbral del 3% por provincia, cocientes exactos y
  desempate por más votos). Otros métodos se registran con `register_method()`
  y conviven en la misma tabla bajo su propio `method`.
- **Datos de referencia**: los escaños por provincia de cada general
  (`congress_seats.toml`, 1986–2023) son datos oficiales versionados
  (`0702aamm.DAT` / BOE Real Decreto). No se derivan del `censo` electoral:
  LOREG Art. 162 reparte los 350 escaños por población de derecho (Barcelona
  oficial `32` frente a `30` que daría el censo).

## Aplicación y verificación

1. `uv run alembic upgrade head` — crea el esquema `gold` con las cuatro vistas
   materializadas (pobladas, con sus índices), las dos vistas y la tabla
   calculada `election_seat` con su grano y su `GRANT SELECT` para
   `votoscope_web` (idempotente con el resto de migraciones).
2. La web consulta `gold.*` con `SELECT` en servidor, con un rol de solo
   lectura. Nunca escribe, nunca lee `silver`, nunca mueve credenciales al
   cliente.
3. `uv run alembic check` no detecta drift de tablas; los tests del ingestador
   comparan las columnas de las relaciones desplegadas con `models.py`,
   comprueban los índices, ejercitan el SQL y el refresco en esquemas de test y
   miden las consultas del contrato.
