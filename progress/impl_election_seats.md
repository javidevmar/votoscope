# Implementación — feature 22 `election_seats`

- **Feature:** `id 22` `election_seats` (epic `web-sections`), `in_progress`.
- **Rama:** `feature/election-seats`, checkout compartido
  `/Users/javier/Developer/1poller`, HEAD `97bdab6`
  (`Bronce de sondeos en Postgres y linaje hasta silver.poll (feature 21)`).
  Verificada la rama; no se hizo checkout/reset/stash ni operaciones git/gh.
- **Spec aprobada:** `specs/022_election_seats/{requirements,design,tasks}.md`.
- **Contrato persistente:** `progress/tests_election_seats.md`, leído entero,
  SHA-256 `114e1628d03fabd963542b4106de88234fdc536e388f4b4e728de8e6d42e8517`
  (sin cambios al terminar).
- **Owner de tests:** solo `test-generator`. No se editó ningún test, fixture,
  snapshot, `specs/022_election_seats/tests.md` ni el contrato.

## RED reproducido (antes de producción)

Desde `ingestor/`:

```sh
uv run pytest tests/test_gold.py tests/test_seats.py tests/test_web_role.py -q --no-header
```

Resultado: **exit 1**, `51 failed, 49 passed, 1 skipped in 31.92s`. Coincide
exactamente con el baseline del contrato (KeyError `gold.election_seat`,
`ImportError ingestor.elections.seats`, migración/ERD/docs ausentes; el
`test_live_2023_seat_vector` se saltó porque la tabla no existía).

## Producción implementada

| Archivo | Cambio |
| --- | --- |
| `ingestor/src/ingestor/models.py` | `ElectionSeat` en `gold` con PK, FKs a `silver`, `uq_gold_election_seat_grain`, `ix_gold_election_seat_election_method_party`, `CHECK (seats > 0)`; el comentario de `gold` distingue la tabla calculada de vistas/matviews. |
| `ingestor/src/ingestor/data/congress_seats.toml` | 13 generales (1986-06-22 … 2023-07-23), 52 provincias por elección, suma 350, Ceuta/Melilla 1, resto ≥ 2. Extraído de `refs/congreso/*/07*amm.DAT` (posiciones 150–155; `refs/` local y gitignored). |
| `ingestor/src/ingestor/elections/seats.py` | `CONGRESS_SEATS_PATH`, `DEFAULT_METHOD`, `ALL_PROVINCE_CODES`, `load_congress_seats` (validación estricta), `allocate_dhondt` (Fraction, umbral 3%, desempates LOREG), registro `register_method`/`get_method`/`registered_methods`, `refresh_election_seats` (upsert por grano + borrado de filas obsoletas por método, idempotente). |
| `ingestor/src/ingestor/gold.py` | Import de módulo `refresh_election_seats`; `refresh_gold` lo invoca con `gold_schema=gold_schema` después de refrescar matviews. |
| `ingestor/src/ingestor/commands/gold.py` | Docstring/help de `refresh-gold` actualizado (matviews + `election_seat`). |
| `ingestor/alembic/versions/b676942fe5f3_gold_election_seat.py` | Autogenerada y revisada: `down_revision = "9620ac451df5"`, tabla/constraints/index en `gold`, `GRANT SELECT ON gold.election_seat TO votoscope_web`, `drop_index`/`drop_table` en downgrade. |
| `docs/db/schema.drawio` | Página `Gold`: contenedor `election_seat` con 6 columnas y marcadores PK/FK/UK; `g_title` y `g_matviews_note` actualizados (tabla calculada + nombres de constraints/índices). |
| `.agents/architecture.md`, `.agents/data-model.md`, `.agents/data-sources.md`, `.agents/status.md` | Documentados `gold.election_seat`, `congress_seats.toml`, D'Hondt, LOREG Art. 162 / no derivable del censo, `refresh-gold`, migración. |
| `docs/db/gold.md`, `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md` | Relaciones, índices, refresco, contrato web, comando y referencia de escaños actualizados. |

Decisiones relevantes:

- `refresh_election_seats` valida métodos y llama a `load_congress_seats()` en
  tiempo de ejecución (no lee TOML inline), lo que permite los stubs de los
  tests.
- La persistencia usa `INSERT ... ON CONFLICT (grano) DO UPDATE` con
  `WHERE seats cambia`, y borra solo las filas de los métodos pedidos que ya no
  existen. Así un segundo pase conserva **los mismos `id`** (idempotencia exacta
  que exige el contrato) y no toca métodos no solicitados.
- Un `WARNING` con la fecha ISO omite elecciones del Congreso sin referencia,
  sin abortar el resto del refresco.
- Sin dependencias nuevas.

## GREEN y verificación

### Contrato exacto

```sh
cd ingestor
uv run pytest tests/test_gold.py tests/test_seats.py tests/test_web_role.py -q --no-header
# 101 passed in 32.11s  (exit 0)
```

### Suite completa, lint y format

```sh
cd ingestor
uv run pytest -q --no-header
# 381 passed in 35.33s (exit 0)
uv run ruff check .
# All checks passed! (exit 0)
uv run ruff format --check .
# 59 files already formatted (exit 0)
```

### Migración y drift

```sh
cd ingestor
uv run alembic upgrade head
# 9620ac451df5 -> b676942fe5f3, gold election seat (exit 0)
uv run alembic check
# No new upgrade operations detected. (exit 0)
```

### `refresh-gold` e idempotencia (base local real)

```sh
cd ingestor
uv run ingestor refresh-gold   # exit 0
uv run ingestor refresh-gold   # exit 0
```

Firma de `gold.election_seat WHERE method = 'dhondt'` antes y después del
segundo pase:

```text
before: 1909 rows, 4550 seats, md5 7c4d8b579f1b22969893633d53338fbf
after:  1909 rows, 4550 seats, md5 7c4d8b579f1b22969893633d53338fbf
```

El md5 incluye `id`, así que los identificadores también se conservan.

### Vector 2023 (base local, `method='dhondt'`)

Nacional: `pp 137`, `psoe 121`, `vox 33`, `sumar 31`, `erc 7`,
`jxcat-junts 7`, `eh-bildu 6`, `eaj-pnv 5`, `bng 1`, `cca 1`, `u-p-n 1`
(total 350).

Provincial:

| Provincia | Reparto |
| --- | --- |
| Madrid `28` | `pp 16, psoe 10, sumar 6, vox 5` (37) |
| Barcelona `08` | `psoe 13, sumar 5, pp 5, erc 4, jxcat-junts 3, vox 2` (32) |
| Soria `42` | `pp 1, psoe 1` (2) |
| Ceuta `51` | `pp 1` (1) |
| Melilla `52` | `pp 1` (1) |

### Gate del arnés

```sh
./init.sh
# SDD harness gate ... Summary: [OK] harness ready (18 warning(s)) — exit 0
# pytest 381 passed; web tests 22 pass / 2 skipped; web lint OK; alembic check OK
```

Los 18 warnings son los preexistentes de requirements antiguos sin `MUST`
(features 5–21); no afectan a la feature 22.

## Trazabilidad R1–R26

| Req | Test concreto (archivo::test) |
| --- | --- |
| R1 | `tests/test_seats.py::test_election_seat_metadata_columns`, `::test_election_seat_metadata_constraints`, `::test_refresh_gold_populates_election_seat` |
| R2 | `tests/test_seats.py::test_migration_creates_gold_election_seat` |
| R3 | `tests/test_gold.py::test_alembic_check_has_no_drift` (+ `uv run alembic check` en verde) |
| R4 | `tests/test_seats.py::test_drawio_gold_election_seat_page`, `tests/test_gold.py::test_drawio_gold_page` |
| R5 | `tests/test_web_role.py::test_role_has_usage_and_select_on_every_gold_view` |
| R6 | `tests/test_web_role.py::test_role_cannot_write_or_create_in_gold` |
| R7 | `tests/test_seats.py::test_reference_file_is_packaged`, `::test_reference_file_covers_every_congress_election` |
| R8 | `tests/test_seats.py::test_reference_file_covers_every_congress_election`, `::test_reference_file_accepts_valid_election` |
| R9 | `tests/test_seats.py::test_reference_file_rejects_invalid_election[*]`, `::test_reference_file_rejects_bad_date`, `::test_reference_file_rejects_invalid_toml`, `::test_reference_file_rejects_missing_file` |
| R10 | `tests/test_seats.py::test_reference_file_2023_allocation` |
| R11 | `tests/test_seats.py::test_default_method_is_dhondt`, `::test_register_method_adds_custom_method`, `::test_register_method_rejects_invalid_names[*]`, `::test_register_method_rejects_duplicates` |
| R12 | `tests/test_seats.py::test_get_method_rejects_unknown_name` |
| R13 | `tests/test_seats.py::test_dhondt_three_percent_boundary`, `::test_dhondt_blank_votes_raise_the_threshold` |
| R14 | `tests/test_seats.py::test_dhondt_allocates_by_exact_quotient`, `::test_dhondt_returns_only_parties_with_seats`, `::test_dhondt_handles_empty_constituencies`, `::test_refresh_gold_populates_election_seat` |
| R15 | `tests/test_seats.py::test_dhondt_quotient_tie_goes_to_more_total_votes` |
| R16 | `tests/test_seats.py::test_dhondt_equal_votes_tie_is_deterministic`, `::test_refresh_gold_populates_election_seat` |
| R17 | `tests/test_seats.py::test_custom_method_persists_alongside_dhondt` |
| R18 | `tests/test_seats.py::test_2023_national_seat_totals`, `::test_live_2023_seat_vector` |
| R19 | `tests/test_seats.py::test_2023_provincial_allocations`, `::test_live_2023_seat_vector` |
| R20 | `tests/test_seats.py::test_refresh_gold_populates_election_seat`, `::test_refresh_gold_concurrently_populates_election_seat`, `::test_ingest_populates_election_seat`, `tests/test_gold.py::test_refresh_gold_concurrently_emits_concurrently` |
| R21 | `tests/test_seats.py::test_refresh_gold_is_idempotent_for_seats`, `::test_refresh_gold_concurrently_is_idempotent_for_seats` |
| R22 | `tests/test_seats.py::test_missing_election_date_warns_and_skips` |
| R23 | `tests/test_seats.py::test_ingest_polls_does_not_touch_election_seat` |
| R24 | `tests/test_seats.py::test_2023_fixture_has_every_province`, `::test_2023_national_seat_totals`, `::test_2023_provincial_allocations`, `::test_live_2023_seat_vector` |
| R25 | `tests/test_seats.py::test_docs_election_seat_gold_layer`, `tests/test_gold.py::test_docs_gold_contract`, `::test_docs_data_model_gold` |
| R26 | `tests/test_seats.py::test_docs_election_seat_sources_and_status`, `tests/test_gold.py::test_docs_ingesta_and_agents_gold` |

## Inventario de tests/handoff (sin cambios)

SHA-256 comprobados al terminar, idénticos al baseline del contrato (no HEAD):

```text
13cb7ac8ad01bc850461542abef7b8d8a46f27a502004590f31962318c1ac341  ingestor/tests/test_seats.py
afb2ffcf808a44d178323c93e228ff49f1c77e9bdd8b4da02a4265d642d6844c  ingestor/tests/test_gold.py
0f304f249531894a0486a3812f87a7bd78046992cf7c510bfb517bc5e4c6c392  ingestor/tests/test_web_role.py
85d20be8fff7b79c99c4ce17805c0ca8d10bcd365b8e7674b5fc16da139bc555  ingestor/tests/fixtures/seats/2023_province_votes.json
b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100  ingestor/tests/conftest.py
114e1628d03fabd963542b4106de88234fdc536e388f4b4e728de8e6d42e8517  progress/tests_election_seats.md
5e6dbebbe8c6684f95b05093ab1e64b0337cc6c185696d59aca1ed075175570b  specs/022_election_seats/tests.md
```

## Estado de git / PR

- Cambios entregados en el working tree; **sin commit, push ni PR** (los hará
  `github-handler` tras revisión y OK explícito del usuario).
- Modificaciones ajenas preexistentes en el checkout (`feature_list.json`,
  `opencode.json`, `web/AGENTS.md`, `specs/023_web_elections/`) no se tocaron.
