# Contrato de tests — `poll_source_drift` (feature 20)

- **Feature**: 20 `poll_source_drift` (iniciativa `polls-wikipedia`), estado
  `in_progress`, `sdd: true`.
- **Spec aprobado**: [`specs/020_poll_source_drift/requirements.md`](../specs/020_poll_source_drift/requirements.md),
  [`design.md`](../specs/020_poll_source_drift/design.md) y
  [`tasks.md`](../specs/020_poll_source_drift/tasks.md). Trazabilidad
  requisito/tarea → test: [`specs/020_poll_source_drift/tests.md`](../specs/020_poll_source_drift/tests.md).
- **Alcance de este contrato**: todos los tests y fixtures de T1, T3, T5, T7,
  T9 y T11. Sin código de producción, `docs/`, `.agents/`, `models.py`,
  migraciones ni `web/`.
- **Fecha**: 2026-11-07. **Working directory de los comandos**: `ingestor/`
  (los tests leen el repo desde `Path(__file__).parents[2]`).

## Inventario de propiedad

### Añadidos

| Fichero | Contenido |
| --- | --- |
| `ingestor/tests/fixtures/wikipedia_polls/synthetic_colspan.wikitext` | Tabla sintética `2026 (with Broad Front)`: 4 columnas fijas + `PP`/`PSOE`/`FA`/`FV`/`Lead` (9 columnas); 3 filas de datos (`Alpha/Medio` con `colspan="2"` en `FA`+`FV`, `CIS (Target Point)` y `More in Common`), una fila vacía (`|-` seguido de `|-`) y una separadora (`| colspan="9" |` con texto vacío). |
| `specs/020_poll_source_drift/tests.md` | Tabla requisito/tarea → test. |
| `progress/tests_poll_source_drift.md` | Este contrato. |

### Modificados (solo tests)

| Fichero | Cambio |
| --- | --- |
| `ingestor/tests/test_wikitext.py` | Casos de `colspan` (R1/R2) y `test_docs_ingestor_agents` con `colspan`/`rowspan` (R12). |
| `ingestor/tests/test_wikipedia_polls.py` | `PARTY_LABELS` con `FA`/`FV`; `test_synthetic_columns_mapping` espera `fa`; nuevos `test_synthetic_colspan_row_expands_and_skips_empty` y `test_real_revision_1383194971_parses_588` (skip sin snapshot); `test_fixtures_present` incluye el fixture nuevo. |
| `ingestor/tests/test_polls_load.py` | Nuevos `test_load_synthetic_colspan_snapshot` (T1/T9) y `test_load_fa_fv_columns_catalog_colors` (T7); `test_unknown_label_creates_party_with_warning` usa `ZZ` en vez de `FA`. |
| `ingestor/tests/test_polls_run.py` | `test_completeness_arithmetic_no_lost_rows` usa `is_separator_row` y fija 603/588/15 con `1383194971`; needles de documentación de R10/R11 actualizados. |
| `ingestor/tests/test_parties.py` | `POLL_LABELS` con `FA`/`FV`; `test_catalog_poll_labels` comprueba sus nombres. |
| `ingestor/tests/test_gold.py` | `POLL_LABELS` con `FA`/`FV` (afecta a `test_catalog_poll_labels_have_colors` y `test_live_poll_brands_colored`); comentario a diecisiete. |

### Eliminados

Ninguno.

### Fuera de alcance (no tocado por el `test-generator`)

El working tree contiene cambios ajenos a este contrato (`.gitignore`,
`feature_list.json`, `progress/current.md`, `web/lib/` y una sección nueva en
`.agents/data-sources.md`). No los ha escrito este agente y no forman parte del
inventario de tests. En particular, `.agents/data-sources.md` ya contiene
`colspan`, `rowspan`, `FA` y `FV` por ese cambio ajeno; el test de R11 sigue en
rojo por `fila vacía`, `2026 (with Broad Front)` y
`2026 (before Broad Front)`.

## SHA-256 (bytes finales, tras RED)

Baseline que el `reviewer` debe comparar (no contra HEAD).

### Tests e infraestructura

| Fichero | SHA-256 final | SHA-256 en HEAD |
| --- | --- | --- |
| `ingestor/tests/test_wikitext.py` | `820c23b6c5902f7462ee92427e734183fa1661504887d46ce32e1300bf60f5d0` | `88d0a1d397520ee2372f8e2ee739a674d4d1be07e24fa978b8db99e903713f09` |
| `ingestor/tests/test_wikipedia_polls.py` | `3a8cb9e6649bd40eb3cf9c91413c86afe124b41f9ed0b8772e05b5605ff927cc` | `311f7c7ff34099bb5be51f9fcfc257a04a1c7adc7ce4ffb481149c877ecf478a` |
| `ingestor/tests/test_polls_load.py` | `c379b93d8b7fcbec64ade278fdf595521dfdaa76ef6f688d610c44bdfd7fab82` | `36227af0afd36e1c071db5f51e12808dad012e1799e798a5c120853d3b4b30e2` |
| `ingestor/tests/test_polls_run.py` | `215e5acb8eb7ac142b56558413c39a93f1d586fdf0e1796d4e7503e47ef37b64` | `97dcf25c2add4f0dfb67a042cb5b42e7bab84c3f6c4ac8d34cfa7a250aae80b7` |
| `ingestor/tests/test_parties.py` | `a2ca6061e595d9e22c5d670f4635ef08399ef50858a2364b88b03f815b853cf4` | `5a8d3479ddb8beed2eabe595b7b25f6d4a76f1497e0d83b136150be4a5dc9fd4` |
| `ingestor/tests/test_gold.py` | `24c4d2bfdd4b62344499da188b0eafee76aff8c671e0a4fa3bd980b159ef7341` | `7e3aef8e50672c87c83f39c556977287eea220373253dc0f5c86c78aea866c5a` |
| `ingestor/tests/conftest.py` (sin cambios) | `b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100` | igual |

### Fixtures de `ingestor/tests/fixtures/wikipedia_polls/` (inventario completo)

| Fichero | SHA-256 final |
| --- | --- |
| `api_missing.json` | `40ffa5091701e87be2d9276978f26ea8c67ee9ff55cf4574855a9890355946d3` |
| `api_revision.json` | `423e50159c560226b6dd20fe6c8b63762173ff78ed17ddc70ff5521071a0d5c3` |
| `load_other.wikitext` | `c9bbdfef8c07ea0b916ce7a1a0eb87fedc95654bbfd87ed491c6de5ded247ae4` |
| `load_small.wikitext` | `9266d4b2c6c7e5abfede035039ee08c4b2cc4fb254b61ca57910493994093f32` |
| `real_2023_tail.wikitext` | `2111316aa9f0278f25c9a7481040afe0fa0a1240e4bef6e244222587ae304373` |
| `real_2026_head.wikitext` | `0fd0c08bfec9aa38f7d3b73888b49a30015c6e58c37a22b17a4d178f9380b90b` |
| `synthetic_cells.wikitext` | `83187f0812fda7fb07a25c0884d8289f076538348a2dc657ea41f32c49530877` |
| `synthetic_colspan.wikitext` **(nuevo)** | `a6815c7952a4e0c090c5ba4f7546fe8a9c33273ee0f4b51d3c77e03ffbaaee5c` |
| `synthetic_columns.wikitext` | `adb91b21eeb509d12dd956532d8498903667763c965686e02237da88f2d09ab1` |
| `synthetic_dates.wikitext` | `7e29ecd8b9296a35172220c82a39445e08f39de5c8f95fc8836a29b84bb4d443` |
| `synthetic_out_of_scope.wikitext` | `4fe8d688fb46923c48f19c3e064441869c9381282d889fdc7f8a74182764b3e6` |

## Helpers y fixtures de test

- `ingestor/tests/conftest.py` (sin cambios): `TEST_SCHEMAS`, fixture de sesión
  `polls_engine` (esquemas `polls_test_bronze`/`silver`/`gold`) y fixture `db`
  (factoría de sesiones vaciada por test; se salta sin Postgres).
- `ingestor/tests/test_wikitext.py`: `_only_cell(wikitext)` (única celda de una
  tabla de una fila) y `_texts(table)` (textos por fila).
- `ingestor/tests/test_wikipedia_polls.py`: `_fixture(name)` (lee
  `fixtures/wikipedia_polls/<name>`), `PARTY_LABELS`, `RAW_SUBDIR`.
- `ingestor/tests/test_polls_load.py`: `_write_snapshot(tmp_path, revid, wikitext)`,
  `_snapshot(tmp_path, revid, fixture)`, `_ingest(db, tmp_path, revid, fixture)`,
  `_results(session, poll_id)` (resultados por slug de partido) y
  `_table(*rows, parties=…)` (tabla mínima de sondeos).
- `ingestor/tests/test_polls_run.py`: `_newest_snapshot()`, `_real_session()`
  (skip sin Postgres), `_results(session, poll_id)`, `_report()` y
  `_data_sources()`.
- `ingestor/tests/test_gold.py`: `_real_engine()` (skip sin Postgres),
  `POLL_LABELS`, `_catalog(tmp_path, text)`.

## Tests por fichero y cobertura

### `ingestor/tests/test_wikitext.py` (T3, T11)

- `test_colspan_repeats_cell_in_data_row[2]` / `[3]` (R1): una celda
  `colspan="N"` se emite N veces consecutivas, conservando texto y atributos;
  la fila pasa de `["7.2", "3.1"]` a `["7.2"] * N + ["3.1"]`.
- `test_colspan_absent_one_or_invalid_is_single_cell[...]` (R2): ausente,
  `colspan="1"`, `"abc"`, `"0"` y `"-2"` → una sola celda, texto y atributos
  intactos. Guard: pasan ya antes de implementar; protegen contra
  sobreexpansión.
- `test_colspan_and_rowspan_combine` (R1): `rowspan="2" colspan="2"` produce
  `["A", "A", "B"]` y `["A", "A", "C"]`; exige expandir `colspan` antes que
  `rowspan`.
- `test_docs_ingestor_agents` (R12): `ingestor/AGENTS.md` contiene `colspan` y
  `rowspan` además de `wikitext.py` y `lexer genérico`.

### `ingestor/tests/test_wikipedia_polls.py` (T1, T5, T7)

- `test_party_labels_resolve_through_catalog` (R7): añade `FA → fa` y
  `FV → fv` al mapa de rótulos del adaptador.
- `test_synthetic_columns_mapping` (R7): la columna `FA` del fixture existente
  pasa a resolver a la clave `fa` (el catálogo es la fuente de identidad).
- `test_synthetic_colspan_row_expands_and_skips_empty` (R1, R3, R4): el fixture
  nuevo produce 3 sondeos; la celda combinada se repite en las dos marcas
  cubiertas (`fa`/`fv` o `FA`/`FV` antes de la ficha, con el mismo
  `PollResultRow(5.0, 5, 5)`); no hay `column count mismatch`; declaradas (6) =
  cargadas (3) + cabecera (1) + fila vacía (1) + separadora (1).
- `test_real_revision_1383194971_parses_588` (R1, R3, R4, R5): **se salta** si
  `data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext` no existe (no
  se descarga ni se fabrica); con el snapshot presente exige 588 filas, ninguna
  advertencia de desalineación y **5 filas con `fa == fv`** (las combinadas por
  `colspan="2"`). El snapshot real tiene 12 filas con `fa`: las 5 combinadas más
  7 con columnas `FA`/`FV` separadas y valores distintos; por eso el filtro
  exige también `row.results.get("fv") == row.results["fa"]` (corrección T6).
- `test_fixtures_present` (R28 de 008): incluye el fixture nuevo.
- `test_row_mismatch_warns_and_skips` (R13, existente sin cambios): una fila
  genuinamente desalineada sigue emitiendo `column count mismatch` y se omite.

### `ingestor/tests/test_polls_load.py` (T1, T7, T9)

- `test_load_synthetic_colspan_snapshot` (R1, R3, R4, R6): carga el fixture
  nuevo con `ingest_polls_path`; `status == "processed"`; los 3 sondeos llegan
  a `silver`; `Alpha/Medio` tiene resultados en `fa` y `fv` (mismo `pct` y
  escaños, el valor combinado duplicado); la fila vacía no rompe la carga ni
  emite `column count mismatch`. Roles de `parse_signature`:
  `Alpha/Medio → ("Medio", None)`, `CIS (Target Point) → (None, "Target Point")`,
  `More in Common → (None, None)`.
- `test_load_fa_fv_columns_catalog_colors` (R7): una tabla con columnas
  `PP`/`FA`/`FV` carga `silver.party` con `slug` `fa`/`fv`, `name` `FA`/`FV` y
  `color` `#F07901`/`#E84D00`; sin warning `unknown party column`.
- `test_unknown_label_creates_party_with_warning` (adaptado, R31 de 008): usa
  `ZZ` en vez de `FA`, que pasa a estar en el catálogo; conserva el alta con
  warning y la reutilización por slug.

### `ingestor/tests/test_polls_run.py` (T5, T11)

- `test_completeness_arithmetic_no_lost_rows` (R3, R4, R5): importa
  `is_separator_row` del adaptador y clasifica con él cabeceras, resultados y
  separadoras (vacía o con `colspan`); exige `declaradas == cargadas +
  saltadas` y, cuando el snapshot más reciente es `1383194971`, fija
  `603 == 588 + 15`. Con Postgres caído se salta en la comprobación de `silver`.
- `test_docs_polls_run_completeness` (R10): `docs/ingestor/polls-run.md`
  contiene `1383194971`, `588`, `603`, `colspan`, `FA`, `FV`,
  `select count(*)`, `fetch-polls`, `ingest-polls`, `Completitud`,
  `cabecera`, `separadora`, `resultado`, `Lead`, `Fuera de alcance`, `66–67`,
  `silver.poll`, `silver.poll_result`, `bronze.ingestion`, `revision_id` y
  `oldid=`.
- `test_docs_data_sources_quirks` (R11): `.agents/data-sources.md` contiene
  `rowspan`, `colspan`, `fila vacía`, `CIS`, `cabecera`,
  `2026 (with Broad Front)`, `2026 (before Broad Front)`, `separador`,
  `resultado`, `Lead`, `FA`, `FV`, `cruce de año`, `<2.0`,
  `fecha de publicación`, `participación`, `reestimador`,
  `Encuestadora/Medio` y `paréntesis`.
- `test_silver_matches_snapshot_parse` (revisado, sin cambios): compara el
  snapshot más reciente con `silver`; si el más reciente es `1383194971`,
  `len(rows) == 588` implica que la carga tiene 588.

### `ingestor/tests/test_parties.py` (T7)

- `test_catalog_poll_labels` (R7): los diecisiete rótulos resuelven a su slug y
  `fa`/`fv` tienen `name` `FA`/`FV`.

### `ingestor/tests/test_gold.py` (T7)

- `test_catalog_poll_labels_have_colors` (R7): las diecisiete fichas existen y
  su `color` cumple `^#[0-9a-fA-F]{6}$` (incluye `fa`/`fv`).
- `test_live_poll_brands_colored` (R8): con Postgres y `silver.poll_result`
  cargados, toda marca con resultados existe en el catálogo y su color es el
  curado; las diecisiete etiquetas, incluidas `FA`/`FV`, están presentes. Se
  salta sin Postgres, sin `silver.party`/`silver.poll_result` o sin sondeos.

## Comandos y RED actual

### Baseline previa a los tests

- El `leader` reportó `./init.sh` en verde antes de esta fase.
- Comprobación local previa a editar (solo los cuatro ficheros núcleo):
  `cd ingestor && uv run pytest -q tests/test_wikitext.py tests/test_wikipedia_polls.py tests/test_polls_run.py tests/test_parties.py`
  → **147 passed**, exit 0.
- `ruff check` y `ruff format --check` sobre `tests/` → exit 0 tras los tests.

### RED canónico (bytes finales)

```sh
cd ingestor
uv run pytest -q -rs
```

Resultado real: **exit 1**, `15 failed, 303 passed, 1 skipped in 32.37s`.

Skip esperado:

```text
SKIPPED [1] tests/test_wikipedia_polls.py:203: snapshot 1383194971 not in data/raw/ (local run only)
```

Fallos reales (15), todos por comportamiento faltante de la feature:

| Test | Mensaje real (resumen) |
| --- | --- |
| `test_wikitext.py::test_colspan_repeats_cell_in_data_row[2]` | `assert ['7.2', '3.1'] == ['7.2', '7.2', '3.1']` |
| `test_wikitext.py::test_colspan_repeats_cell_in_data_row[3]` | `assert ['7.2', '3.1'] == ['7.2', '7.2', '7.2', '3.1']` |
| `test_wikitext.py::test_colspan_and_rowspan_combine` | `assert ['A', 'B'] == ['A', 'A', 'B']` |
| `test_wikitext.py::test_docs_ingestor_agents` | `AssertionError: assert 'colspan' in <ingestor/AGENTS.md>` |
| `test_wikipedia_polls.py::test_party_labels_resolve_through_catalog` | `AssertionError: FA` (`catalog.lookup("FA") is None`) |
| `test_wikipedia_polls.py::test_synthetic_columns_mapping` | `['vox', …, 'FA'] == ['vox', …, 'fa']` |
| `test_wikipedia_polls.py::test_synthetic_colspan_row_expands_and_skips_empty` | `['CIS (Target Point)', 'More in Common'] == ['Alpha/Medio', 'CIS (Target Point)', 'More in Common']`; logs `column count mismatch: 8 != 9` y `0 != 9` |
| `test_polls_load.py::test_load_synthetic_colspan_snapshot` | `AssertionError: assert 'column count mismatch' not in …` (logs `8 != 9` y `0 != 9`) |
| `test_polls_load.py::test_load_fa_fv_columns_catalog_colors` | `AssertionError: assert 'unknown party column' not in …` |
| `test_polls_run.py::test_completeness_arithmetic_no_lost_rows` | `ImportError: cannot import name 'is_separator_row' from 'ingestor.polls.adapters.wikipedia_polls'` |
| `test_polls_run.py::test_docs_polls_run_completeness` | `AssertionError: assert '1383194971' in <docs/ingestor/polls-run.md>` |
| `test_polls_run.py::test_docs_data_sources_quirks` | `AssertionError: assert 'fila vacía' in <.agents/data-sources.md>` |
| `test_parties.py::test_catalog_poll_labels` | `AssertionError: FA` (`catalog.lookup("FA") is None`) |
| `test_gold.py::test_catalog_poll_labels_have_colors` | `AssertionError: FA` |
| `test_gold.py::test_live_poll_brands_colored` | `AssertionError: FA` (catálogo sin la ficha; con Postgres local cargado) |

RED de soporte del walking skeleton (mismo estado, ejecución dirigida):

```sh
uv run pytest -q --tb=line tests/test_wikitext.py::test_colspan_repeats_cell_in_data_row \
  tests/test_wikitext.py::test_colspan_and_rowspan_combine \
  tests/test_wikipedia_polls.py::test_synthetic_colspan_row_expands_and_skips_empty \
  tests/test_polls_load.py::test_load_synthetic_colspan_snapshot \
  tests/test_wikipedia_polls.py::test_real_revision_1383194971_parses_588 -rs
```

→ **exit 1**, `5 failed, 1 skipped`; el skip es el snapshot real ausente.

### Fallos esperados que NO son RED de la feature

- `test_gold.py::test_alembic_check_has_no_drift` puede fallar si se ejecuta
  `test_gold.py` después de ficheros que crean los esquemas de test en la misma
  base (`test_polls_load.py`, etc.): `alembic check` ve `polls_test_*`. En la
  suite canónica (`uv run pytest -q`, orden alfabético) `test_gold.py` corre
  antes y **no** falla. No es un fallo de esta feature ni se ha modificado.
- `test_live_poll_brands_colored` falla hoy por dos motivos encadenados: el
  catálogo aún no tiene `fa`/`fv` (T8) y la base local tiene cargada la revisión
  `1380859635`, sin resultados de `FA`/`FV`. Pasa tras T8 + la recarga de
  `1383194971` de T13; se salta limpiamente sin Postgres o sin sondeos.
- `test_real_revision_1383194971_parses_588` se saltaba en la fase RED inicial
  porque el snapshot real no estaba en `data/raw/`; ahora está presente y pasa
  (ver «Corrección del defecto de test (T6)»).

### Corrección del defecto de test (T6)

- **Defecto**: `test_real_revision_1383194971_parses_588` filtraba solo
  `[row for row in rows if "fa" in row.results]` y esperaba 5. Con el snapshot
  `1383194971` presente hay **12** filas con `fa`: las 5 combinadas por
  `colspan="2"` (donde `fa == fv`) más 7 filas de la misma tabla con columnas
  `FA`/`FV` separadas y valores distintos (p. ej. `EM-Analytics/Electomanía`
  6.2 / 1.4). El contrato/diseño dice 5 filas con `fa == fv`.
- **Corrección**: el filtro exige ambas condiciones,
  `"fa" in row.results and row.results.get("fv") == row.results["fa"]`, y se
  conserva `len(covered) == 5`, el bucle de igualdad, `len(rows) == 588` y la
  ausencia de `column count mismatch`. No se ha debilitado ninguna aserción.
- **Resultado real con el snapshot presente**:

  ```sh
  cd ingestor
  uv run pytest -q tests/test_wikipedia_polls.py::test_real_revision_1383194971_parses_588 -rs
  ```

  → **exit 0**, `1 passed in 0.16s`.

- Fichero completo tras la corrección:

  ```sh
  uv run pytest -q tests/test_wikipedia_polls.py -rs
  ```

  → **exit 0**, `74 passed in 0.17s`.

- Nuevo SHA-256 de `ingestor/tests/test_wikipedia_polls.py`:
  `3a8cb9e6649bd40eb3cf9c91413c86afe124b41f9ed0b8772e05b5605ff927cc`
  (actualizado en la tabla de arriba). El resto de tests y fixtures no cambia.
- Estado de la suite en este punto (T6, antes de T12/T13): `cd ingestor &&
  uv run pytest -q` → **exit 1**, `8 failed, 311 passed`. Los 8 fallos son los
  tests live que esperan la recarga de `1383194971` en `silver` (T13) y los de
  documentación (T12); ninguno corresponde al test corregido.

## Notas para el implementer

- No editar tests, fixtures, `tests.md` ni este contrato. Si falta cobertura o
  un test es incorrecto, parar y reportar `tests_requested` al `leader`.
- Producción esperada por el diseño: `_expand_colspans`/`_colspan` en
  `polls/parsers/wikitext.py`, encadenado antes de `_expand_rowspans`;
  `is_separator_row` público en `polls/adapters/wikipedia_polls.py` usado por
  `_read_table`; fichas `fa`/`fv` en `party_catalog.toml`; documentación de
  T12. Sin cambios de esquema ni del loader.
- El fixture nuevo es sintético; no sustituye al snapshot real. El snapshot
  `1383194971.wikitext` ya está en `data/raw/` (T6); para R8 sigue haciendo
  falta recargarlo en `silver` en T13.
- Tras el GREEN, `uv run pytest -q` debe dar **0 failed** y `./init.sh` verde
  (R9).
