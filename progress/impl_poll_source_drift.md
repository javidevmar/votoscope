# Implementación — `poll_source_drift` (feature 20)

- **Estado**: **GREEN** — `uv run pytest -q` en `ingestor/` → **319 passed,
  0 failed**; `./init.sh` en la raíz → **verde**.
- **Contrato leído completo**: [`progress/tests_poll_source_drift.md`](tests_poll_source_drift.md)
  (incluida la §«Corrección del defecto de test (T6)»).
- **Spec**: [`specs/020_poll_source_drift/`](../specs/020_poll_source_drift/).
- **Fecha**: 2026-11-07. **Working directory de los comandos**: `ingestor/`
  salvo `./init.sh` (raíz del repo).
- **Rama**: `main` (el usuario autorizó trabajar directamente en `main`; sin
  rama de feature ni PR, ver `design.md` §«Autorización de rama»). Sin
  commits, pushes ni cambios de estado de git por mi parte.

## RED reproducido (antes de tocar producción)

```sh
cd ingestor
uv run pytest -q -rs
```

- **exit 1**, `15 failed, 303 passed, 1 skipped in 32.41s` (el contrato
  registra 32.37s; mismos 15 fallos y mismo skip).
- Skip: `tests/test_wikipedia_polls.py:203: snapshot 1383194971 not in data/raw/`.
- Fallos: los 15 de la tabla del contrato (colspan del lexer, `is_separator_row`
  ausente, `FA`/`FV` sin ficha, docs de R10–R12).

## SHA-256 verificados contra el baseline del contrato (no contra HEAD)

Todos coinciden con el contrato refrescado (incluido el nuevo hash del test
corregido):

| Fichero | SHA-256 |
| --- | --- |
| `ingestor/tests/test_wikitext.py` | `820c23b6c5902f7462ee92427e734183fa1661504887d46ce32e1300bf60f5d0` |
| `ingestor/tests/test_wikipedia_polls.py` | `3a8cb9e6649bd40eb3cf9c91413c86afe124b41f9ed0b8772e05b5605ff927cc` |
| `ingestor/tests/test_polls_load.py` | `c379b93d8b7fcbec64ade278fdf595521dfdaa76ef6f688d610c44bdfd7fab82` |
| `ingestor/tests/test_polls_run.py` | `215e5acb8eb7ac142b56558413c39a93f1d586fdf0e1796d4e7503e47ef37b64` |
| `ingestor/tests/test_parties.py` | `a2ca6061e595d9e22c5d670f4635ef08399ef50858a2364b88b03f815b853cf4` |
| `ingestor/tests/test_gold.py` | `24c4d2bfdd4b62344499da188b0eafee76aff8c671e0a4fa3bd980b159ef7341` |
| `ingestor/tests/conftest.py` | `b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100` |
| `ingestor/tests/fixtures/wikipedia_polls/synthetic_colspan.wikitext` | `a6815c7952a4e0c090c5ba4f7546fe8a9c33273ee0f4b51d3c77e03ffbaaee5c` |

Revalidados después de implementar: sin cambios. No he editado ni creado tests,
fixtures, `tests.md` ni el contrato.

## Cambios de producción (mínimos)

- `ingestor/src/ingestor/polls/parsers/wikitext.py`
  - `_colspan(cell)`: `colspan` como entero; ausente/no entero/≤ 0 → `1`.
  - `_expand_colspans(rows)`: repite cada celda `colspan` veces conservando
    texto y atributos (mismo objeto `Cell`).
  - Ambas rutas de cierre de tabla llaman a
    `_expand_rowspans(_expand_colspans(rows))` (colspan antes que rowspan).
- `ingestor/src/ingestor/polls/adapters/wikipedia_polls.py`
  - `is_separator_row(row)` pública: sin celdas, o todas vacías con al menos un
    `colspan`.
  - `_read_table` usa el predicado antes del guard de columnas; se elimina la
    condición antigua `len(row.cells) == 1 and "colspan" in row.cells[0].attrs`.
    El guard `column count mismatch` se conserva (R13).
- `ingestor/src/ingestor/data/party_catalog.toml`
  - `[parties.fa]` (`name = "FA"`, `color = "#F07901"`) y `[parties.fv]`
    (`name = "FV"`, `color = "#E84D00"`), con el comentario de las fichas
    solo-sondeos.
- **Sin cambios** en el loader, `models.py`, migraciones, ERD, `web/` ni
  dependencias. T10 confirmado: `silver.py` ya escribe `media`/`reestimator` y
  el catálogo resuelve `fa`/`fv`.

## Documentación (T12)

- `docs/ingestor/polls-run.md`: ejecución end-to-end de `1383194971` (comandos
  `fetch-polls`/`ingest-polls` + `oldid=`), tabla de completitud
  `603 = 588 + 15`, desglose por anualidad, SQL de conteo (poll, poll_result,
  media, reestimator, `bronze.ingestion`, colores `fa`/`fv`), avisos esperados y
  `## Cotejo` con 6 filas verificadas contra el wikitexto.
- `.agents/data-sources.md`: rarezas estructurales actualizadas (`colspan` en
  filas de datos con `FA`/`FV`, `fila vacía`, nombres de sección
  `2026 (with Broad Front)`/`2026 (before Broad Front)`, separadoras sin celdas)
  y enlace de licencia a la revisión `1383194971`. La subsección «Referencia
  rápida de wikitables» se conserva intacta.
- `ingestor/AGENTS.md`: el bullet del lexer indica que expande `rowspan` y
  `colspan`.

## Snapshot real `1383194971` y recarga (T13)

- Snapshot local (gitignored):
  `data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext`, obtenido con
  `https://en.wikipedia.org/w/index.php?oldid=1383194971&action=raw` y el
  User-Agent de `fetch.py`. **674.932 bytes**, sha256
  `75870f5b32c0a7eebb51d5f2e7cc65e6fb11c52fcfab6220376acca1b74015c5`.
- Revisión actual de la página (API, 2026-11-07T13:26:49Z): **1384277278**
  (distinta de la de referencia; el informe de `polls-run.md` lo distingue).
- Recarga:

  ```sh
  cd ingestor
  uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext
  ```

  → **exit 0**, `processed revision 1383194971 (588 polls)`.
- SQL verificado en local:

  | Consulta | Resultado |
  | --- | --- |
  | `select count(*) from silver.poll where revision_id = 1383194971` | **588** |
  | `... and media is not null` | **490** |
  | `... and reestimator is not null` | **54** |
  | `silver.poll_result` de la revisión | **6.285** |
  | `bronze.ingestion` del snapshot | `processed` |
  | `silver.party` `fa`/`fv` | `FA` `#F07901`, `FV` `#E84D00` |
  | Desglose por año (`fieldwork_end`) | 2023 71, 2024 168, 2025 178, 2026 171 |

- Completitud del parseo: **603** declaradas = **588** cargadas + **15**
  saltadas (10 cabeceras + 3 separadoras + 2 resultados), sin
  `column count mismatch`.
- Avisos esperados: 3 de suma > 100.5 (`Sondaxe/La Voz de Galicia` 103.5,
  `NC Report/La Razón` 102.3, `IMOP/El Confidencial` 103.9) y 1 de turnout
  `66–67`. Además, 15 `unparseable seats` por comentarios HTML (`<!-- … -->`)
  en celdas de escaños de la revisión nueva; no afectan al conteo ni a R1–R13
  (fuera del alcance, no se toca el limpiador).

## Verificación final

```sh
cd ingestor
uv run pytest -q tests/test_wikipedia_polls.py::test_real_revision_1383194971_parses_588 \
  tests/test_polls_run.py::test_completeness_arithmetic_no_lost_rows \
  tests/test_polls_run.py::test_silver_matches_snapshot_parse
# 3 passed

uv run pytest -q tests/test_gold.py::test_live_poll_brands_colored -rs
# 1 passed

uv run pytest -q -rs
# 319 passed in 34.43s

cd ..
./init.sh
# [OK] harness ready
```

`./init.sh` ejecuta además `ruff check`, `ruff format --check`, los tests de
`web/`, `web lint` y `alembic check` (sin drift). Los únicos avisos del arnés
son los preexistentes (features antiguas sin `MUST` en EARS y el formato de
`progress/current.md`, ya corregido a «Feature in progress»).

## Trazabilidad R<n> → test

- R1 → `test_colspan_repeats_cell_in_data_row` (verde),
  `test_colspan_and_rowspan_combine` (verde),
  `test_synthetic_colspan_row_expands_and_skips_empty` (verde),
  `test_load_synthetic_colspan_snapshot` (verde),
  `test_real_revision_1383194971_parses_588` (verde).
- R2 → `test_colspan_absent_one_or_invalid_is_single_cell` (verde),
  `test_colspan_and_rowspan_combine` (verde).
- R3 → `test_synthetic_colspan_row_expands_and_skips_empty` (verde),
  `test_load_synthetic_colspan_snapshot` (verde),
  `test_completeness_arithmetic_no_lost_rows` (verde: 603 = 588 + 15).
- R4 → `test_synthetic_colspan_row_expands_and_skips_empty` (verde),
  `test_completeness_arithmetic_no_lost_rows` (verde).
- R5 → `test_real_revision_1383194971_parses_588` (verde),
  `test_completeness_arithmetic_no_lost_rows` (verde),
  `test_silver_matches_snapshot_parse` (verde) y recarga E2E de T13
  (`silver.poll` = 588).
- R6 → `test_load_synthetic_colspan_snapshot` (verde; `media`/`reestimator` en
  `silver`) y recarga real (490 / 54 no nulos).
- R7 → `test_party_labels_resolve_through_catalog` (verde),
  `test_synthetic_columns_mapping` (verde),
  `test_load_fa_fv_columns_catalog_colors` (verde),
  `test_catalog_poll_labels` (verde),
  `test_catalog_poll_labels_have_colors` (verde).
- R8 → `test_live_poll_brands_colored` (verde con `1383194971` cargada).
- R9 → `./init.sh` (verde).
- R10 → `test_docs_polls_run_completeness` y `test_docs_polls_run_cotejo`
  (verde).
- R11 → `test_docs_data_sources_quirks` (verde).
- R12 → `test_docs_ingestor_agents` (verde).
- R13 → `test_row_mismatch_warns_and_skips` (verde).

## Tareas marcadas

`[x]` T2, T4, T6, T8, T10, T12 y T13 (todas las tareas de implementación). Las
tareas de test (T1, T3, T5, T7, T9, T11) las refleja el `leader` desde el
handoff del `test-generator`; no las marco.

## Handoff

Cambios en el working tree, sin commit. Listo para `reviewer` y para la
revisión del usuario. El snapshot `data/raw/.../1383194971.wikitext` es local y
gitignored; `1383194971` es el snapshot más reciente del directorio para que los
tests live sigan siendo coherentes.
