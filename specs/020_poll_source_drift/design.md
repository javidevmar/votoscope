# Diseño — `poll_source_drift`

Feature 20 de [`feature_list.json`](../../feature_list.json) (iniciativa
`polls-wikipedia`). Corrige la deriva de la tabla de sondeos de Wikipedia:
`colspan` en celdas de partido de filas de datos, fila vacía que debe
clasificarse como separadora y fichas `FA`/`FV` en el catálogo. Sin cambios de
esquema ni de la CLI.

## Slice

- **Entry point**: `uv run ingestor ingest-polls <snapshot>` (el snapshot se
  obtiene con `fetch-polls`); el resultado observable son las filas de
  `silver.poll`/`silver.poll_result` y el conteo del snapshot cargado.
- **Layers**: CLI (`commands/polls.py`) → loader de bronce
  (`polls/loaders/polls.py`) → adaptador
  (`polls/adapters/wikipedia_polls.py`) → lexer
  (`polls/parsers/wikitext.py`) → catálogo de partidos
  (`data/party_catalog.toml` + `parties.py`) → plata
  (`polls/loaders/silver.py`).
- **Demo**: `cd ingestor && uv run ingestor ingest-polls
  ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext`, seguido de
  `select count(*) from silver.poll where revision_id = 1383194971` → **588**;
  `uv run pytest tests/test_wikitext.py tests/test_wikipedia_polls.py
  tests/test_polls_load.py -q`; y `./init.sh` en la raíz.
- **Enabler**: `no`. La acceptance es un corte vertical (tabla de la fuente →
  lexer → adaptador → catálogo → `silver`) demostrable por CLI; no es una sola
  capa ni un refactor indivisible.

## Estado observado (2026-11-07)

- Revisión de referencia: `1383194971` (2026-11-01). En el momento de redactar,
  la página publica una revisión más nueva (`1384277278`, 2026-11-07); la
  acceptance y el conteo de 588 se fijan sobre `1383194971`. La prueba
  end-to-end usa ese snapshot fijo, no la revisión actual.
- Conteo actual del parser sobre `1383194971`: **583** filas cargadas.
  Desglose: 603 filas declaradas = 583 cargadas + 10 cabeceras + 2 separadoras +
  2 resultados + **6 filas desalineadas** (5 con `colspan="2"` en una celda de
  partido + 1 fila vacía). Las 5 filas con `colspan` son de
  `2026 (with Broad Front)` y se pierden con el warning
  `column count mismatch: 18 != 19`.
- La fila vacía está entre `The Objective` y `PSOE` en
  `2026 (with Broad Front)` (`|-` seguido de `|-`); hoy también produce
  `column count mismatch: 0 != 19`.
- Tabla `2026 (with Broad Front)`: 19 columnas (4 fijas + 14 partidos + `Lead`);
  las celdas `colspan="2"` cubren las columnas `FA` y `FV`. Las otras tablas
  mantienen 20 (`2026 (before Broad Front)`), 19 (`2025`), 18 (`2024`) y 17
  (`2023`) columnas.
- Las filas separadoras de `2023` usan `colspan="17"` con texto vacío; la fila
  vacía de `2026` no tiene celdas. Ambas deben saltarse sin warning.
- `data/party_catalog.toml` no tiene `fa` ni `fv`; el adaptador emite
  `unknown party column: FA`/`FV` y el loader crearía filas sin color curado.
- `ingestor/src/ingestor/polls/parsers/wikitext.py` ya expande `rowspan`
  (`_expand_rowspans`), pero no `colspan`. El adaptador detecta la separadora
  con `len(row.cells) == 1 and "colspan" in row.cells[0].attrs`; esa condición
  deja de ser válida si el lexer expande la celda.
- Estado esperado tras la corrección: 603 declaradas = **588** cargadas + 10
  cabeceras + **3** separadoras (2 de `2023` + la vacía de `2026`) + 2
  resultados.

| Tabla (año) | Declaradas | Cargadas | Saltadas |
| --- | --- | --- | --- |
| 2026 (with Broad Front) | 16 | 13 | 2 cabeceras + 1 separadora (fila vacía) |
| 2026 (before Broad Front) | 160 | 158 | 2 cabeceras |
| 2025 | 180 | 178 | 2 cabeceras |
| 2024 | 171 | 168 | 2 cabeceras + 1 resultado (europeas 2024) |
| 2023 | 76 | 71 | 2 cabeceras + 2 separadoras + 1 resultado (generales 2023) |
| **Total** | **603** | **588** | **15** |

## Decisión

### 1. El lexer expande `colspan` (no el adaptador)

`polls/parsers/wikitext.py` es el tokenizador genérico de tablas y ya expande
`rowspan`; `colspan` es la misma clase de estructura de tabla. Se añade una
pasada horizontal antes de la vertical:

```python
def _expand_colspans(rows: list[Row]) -> list[Row]:
    """Repeat each cell ``colspan`` times so every row has its covered columns."""
    expanded: list[Row] = []
    for row in rows:
        cells: list[Cell] = []
        for cell in row.cells:
            cells.extend(cell for _ in range(_colspan(cell)))
        expanded.append(Row(cells=cells, attrs=row.attrs))
    return expanded


def _colspan(cell: Cell) -> int:
    """``colspan`` attribute as an int (1 when absent, invalid or < 1)."""
    try:
        return max(int(cell.attrs.get("colspan", "1")), 1)
    except ValueError:
        return 1
```

`parse_tables` llama a `_expand_rowspans(_expand_colspans(rows))` al cerrar la
tabla (y en la tabla no terminada). La celda repetida conserva texto y
atributos, igual que la expansión de `rowspan`: una celda `colspan="2"` con
`7.2` produce dos celdas `7.2`, una por columna cubierta. En las columnas de
partido eso significa que el valor combinado se registra en las dos marcas
cubiertas (`FA` y `FV`); es una aproximación documentada (ver §Riesgos).

`colspan="1"`, ausente, no entero, cero o negativo → una sola celda. No se
añaden excepciones ni warnings nuevos: el lexer mantiene su contrato de degradar
sin abortar.

### 2. Predicado de fila separadora en el adaptador

Con la expansión, una fila separadora deja de tener una sola celda. El
adaptador expone un predicado único y lo usa en `_read_table` y en los tests de
completitud:

```python
def is_separator_row(row: Row) -> bool:
    """A row with no cells, or only empty cells and a colspan (separator)."""
    if not row.cells:
        return True
    return all(not cell.text for cell in row.cells) and any(
        "colspan" in cell.attrs for cell in row.cells
    )
```

`_read_table` mantiene el orden actual: cabecera (`cell.header`), resultado
(`RESULT_ROW_STYLE`), separadora (`is_separator_row`) y, por último, el guard de
columnas. El guard de `len(row.cells) != len(header)` se conserva para filas
genuinamente desalineadas (R13). Se elimina la condición antigua
`len(row.cells) == 1 and "colspan" in row.cells[0].attrs`.

### 3. Catálogo: fichas `fa` y `fv`

Se añaden a `data/party_catalog.toml`, con el color curado de la plantilla
`{{party color|…}}` de Wikipedia (consultado 2026-11-07):

```toml
[parties.fa]
# Polls-only brand (no file 03 yet): name and colour as the polls source publishes them.
name = "FA"
color = "#F07901"

[parties.fv]
# Polls-only brand (no file 03 yet): name and colour as the polls source publishes them.
name = "FV"
color = "#E84D00"
```

`Catalog.lookup("FA")`/`lookup("FV")` resuelven por nombre; el adaptador asigna
las claves `fa`/`fv` y el loader crea o reutiliza las filas de `silver.party`
con el color curado (mecanismo existente de `parties.py`). No hay cambios en el
loader.

### 4. Sin cambio de modelo de datos

`data/party_catalog.toml` es dato curado, no esquema. No se tocan
`ingestor/src/ingestor/models.py`, `docs/db/schema.drawio` ni
`ingestor/alembic/versions/`; `alembic check` debe seguir sin drift (R9). No hay
columnas nuevas: `poll_result` ya representa un resultado por partido y las
filas con `colspan` se reparten entre las dos marcas cubiertas.

## Firmas nuevas

- `polls/parsers/wikitext.py`:
  - `_expand_colspans(rows: list[Row]) -> list[Row]` (privada).
  - `_colspan(cell: Cell) -> int` (privada).
- `polls/adapters/wikipedia_polls.py`:
  - `is_separator_row(row: Row) -> bool` (pública; la importan los tests de
    completitud).
- Sin excepciones nuevas. Se reutilizan `IngestError` (loader) y los warnings
  existentes del lexer/adaptador.

## Ficheros

**Producción**

- `ingestor/src/ingestor/polls/parsers/wikitext.py` — expansión de `colspan`.
- `ingestor/src/ingestor/polls/adapters/wikipedia_polls.py` — predicado
  `is_separator_row` y su uso en `_read_table`.
- `ingestor/src/ingestor/data/party_catalog.toml` — fichas `fa`/`fv`.

**Tests y fixtures** (los escribe `test-generator`; el `implementer` no los
edita)

- `ingestor/tests/test_wikitext.py` — casos sintéticos de `colspan`.
- `ingestor/tests/test_wikipedia_polls.py` — `colspan` en fila de datos, fila
  vacía, separadora, catálogo `FA`/`FV` y caso real de `1383194971` (skip sin
  snapshot).
- `ingestor/tests/test_polls_load.py` — carga de un snapshot con `colspan` y
  roles `media`/`reestimator`.
- `ingestor/tests/test_polls_run.py` — completitud con
  `is_separator_row` y `1383194971`; tests de documentación.
- `ingestor/tests/test_parties.py` y `ingestor/tests/test_gold.py` — `FA`/`FV`
  en `POLL_LABELS` y colores curados; `test_live_poll_brands_colored`.
  `test_unknown_label_creates_party_with_warning` (en `test_polls_load.py`) usa
  hoy `FA` como rótulo desconocido: debe pasar a un rótulo sintético que no esté
  en el catálogo (p. ej. `ZZ`) para seguir probando el alta con warning sin
  chocar con la ficha nueva. `test_synthetic_columns_mapping` (en
  `test_wikipedia_polls.py`) espera la clave cruda `FA`: con la ficha en el
  catálogo pasa a esperar `fa` (y `fv` si el fixture la incluye).
- `ingestor/tests/fixtures/wikipedia_polls/` — recorte sintético
  `synthetic_colspan.wikitext` con `colspan` y fila vacía; el caso real se
  cubre con el snapshot completo de `data/raw/` cuando está presente.

**Documentación**

- `docs/ingestor/polls-run.md` — ejecución end-to-end de `1383194971`.
- `.agents/data-sources.md` — rarezas estructurales (`colspan`, fila vacía,
  `FA`/`FV`).
- `ingestor/AGENTS.md` — bullet del lexer.

**Sin cambios**: `models.py`, `alembic/`, `docs/db/schema.drawio`,
`polls/loaders/silver.py`, `web/`, dependencias.

## Prueba end-to-end (método aprobado en la acceptance)

La acceptance autoriza la verificación documentada; no es un test de CI porque
`data/raw/` y Postgres no están en CI.

1. `cd ingestor && uv run ingestor fetch-polls`. Documenta la revisión actual
   (hoy `1384277278`); el snapshot de referencia `1383194971.wikitext` se
   conserva/obtiene con el `oldid` fijo (`index.php?oldid=1383194971&action=raw`)
   bajo `data/raw/polls/wikipedia-en/2026-general/`. Para que los tests live que
   usan el snapshot más reciente sean coherentes, durante la comprobación de 588
   `1383194971` debe ser el más reciente del directorio (la revisión actual se
   aparta o se recarga al final); el informe deja constancia de ambas.
2. `uv run ingestor ingest-polls
   ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext` (exit 0,
   `processed revision 1383194971 (588 polls)`).
3. SQL de conteo y roles:
   ```sql
   select count(*) from silver.poll where revision_id = 1383194971; -- 588
   select count(*) from silver.poll where revision_id = 1383194971 and media is not null;
   select count(*) from silver.poll where revision_id = 1383194971 and reestimator is not null;
   select p.slug, p.color from silver.party p
     join silver.poll_result pr on pr.party_id = p.id
     where p.slug in ('fa', 'fv') group by 1, 2; -- fa/#F07901, fv/#E84D00
   ```
4. `uv run pytest tests/test_gold.py::test_live_poll_brands_colored -q` con esa
   base cargada (pasa; se salta sin Postgres).
5. `./init.sh` en la raíz, verde.

La tabla de completitud del informe debe reproducir el desglose de §«Estado
observado»: 603 declaradas = 588 cargadas + 10 cabeceras + 3 separadoras + 2
resultados, sin filas sin explicación. Los 3 avisos de suma de porcentajes
> 100.5 que aparecen al duplicar el valor combinado de `FA`/`FV` se documentan
como esperados (el loader solo avisa).

## Alternativas descartadas

1. **Rellenar las filas en el adaptador** (`_read_table`) detectando `colspan` y
   añadiendo celdas vacías hasta cuadrar la cabecera. Descartada: el `colspan`
   es estructura de tabla y el lexer ya es el dueño de `rowspan`; el adaptador
   tendría que replicar la aritmética de columnas y seguiría sin clasificar la
   fila vacía. La expansión en el lexer es una sola pasada y mantiene el
   contrato genérico.
2. **Expandir `colspan` solo en filas de más de una celda**, dejando intactas
   las separadoras de una celda. Descartada: especializa el lexer por forma de
   fila, no resuelve la fila vacía y deja dos representaciones de la misma
   estructura. El predicado `is_separator_row` es más simple y cubre ambos
   casos.
3. **Poner el texto solo en la primera columna cubierta y dejar vacías las
   demás**. Descartada: inventa ausencia de dato; la semántica de `colspan` es
   que el contenido cubre las columnas, y la expansión de `rowspan` ya repite la
   celda. Se documenta la duplicación del valor combinado y el warning de suma.
4. **Lista blanca de columnas o caso especial `FA`/`FV` en el adaptador**.
   Descartada: el catálogo `party_catalog.toml` es la única fuente de identidad
   de partido (features 12–14); las marcas nuevas entran como fichas, no como
   código.
5. **Modelar la celda combinada como una coalición o un resultado conjunto en
   `poll_result`**. Descartada para esta feature: exige cambio de esquema y de
   contrato de `gold`, y la acceptance solo pide no perder sondeos. Queda como
   limitación conocida si el producto necesita distinguir el valor combinado.

## Riesgos y notas

- **Valor duplicado `FA`/`FV`**: las 5 filas con `colspan="2"` registran el
  mismo porcentaje/escaños en ambas marcas; 3 de ellas superan el límite de suma
  100.5 y el loader emite su warning habitual. No aborta la carga. Si se
  necesita el valor combinado como una sola fila, es una feature de modelo
  aparte.
- **Revisión actual más nueva**: `fetch-polls` hoy resuelve `1384277278`; el
  conteo de 588 es de `1383194971`. El informe debe distinguir ambos y no
  atribuir 588 a la revisión actual.
- **Datos locales**: `data/raw/` y Postgres no están en CI; los tests reales se
  saltan sin ellos. La evidencia es el informe end-to-end y el test live.
- **Sin dependencias nuevas**: solo `re`, `logging`, `dataclasses` y la stdlib
  ya usada; el catálogo se lee con `tomllib` (stdlib).
- **Sin cambios en `web/`**: `gold.poll_flat`/`poll_trend` siguen exponiendo
  `party.color`; las nuevas fichas aparecen solas al recargar `silver`.

## Autorización de rama

El usuario autorizó explícitamente al `leader` a trabajar **directamente sobre
`main`** sin rama de feature para esta feature. No se requiere evidencia de
branch-preparation ni la creación de `feature/poll_source_drift`; los cambios
quedan en el working tree de `main` hasta la revisión y el OK del usuario.
