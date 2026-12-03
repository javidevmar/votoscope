# Review — feature 22 `election_seats`

**Verdict:** APPROVED

Re-revisión tras corregir el único hallazgo del veredicto anterior (C6). El
test-generator completó la tabla «Tareas» de
`specs/022_election_seats/tests.md` con las filas GREEN T2/T4/T6/T8/T10 y no
tocó nada más. El bloqueo documental está resuelto; el código y la suite siguen
verdes y sin cambios.

## Evidencia de la re-revisión

- **Tabla de tareas completa (T1–T11)** en
  `specs/022_election_seats/tests.md:36-46`: T1→T1, T1→T2, T3→T3, T3→T4,
  T5→T5, T5→T6, T7→T7, T7→T8, T9→T9, T9→T10, T11→T11. Cada tarea GREEN se mapea
  a los mismos tests de su pareja RED con la evidencia del gate en T11, tal
  como se pidió. `grep '\[ \]' specs/022_election_seats/tasks.md` → sin
  coincidencias: las 11 tareas están `[x]`.
- **Todos los nombres de test de la tabla existen** en las definiciones reales
  (script contra `def test_...` en `ingestor/tests/test_seats.py`,
  `test_gold.py`, `test_web_role.py`). Incluido
  `test_refresh_gold_concurrently_emits_concurrently` (`test_gold.py`) y los
  tests de rol (`test_web_role.py`).
- **SHA-256 sin cambios respecto a la corrección reclamada** (working tree, no
  HEAD):
  - `specs/022_election_seats/tests.md`
    `46e6e7feb4d98906d93ffb2261d8fc8b99e1dfd65cb580f930711564b2261e1c` ✓ (nuevo,
    antes `5e6dbeb…`)
  - `progress/tests_election_seats.md`
    `114e1628d03fabd963542b4106de88234fdc536e388f4b4e728de8e6d42e8517` ✓
  - `ingestor/tests/test_seats.py`
    `13cb7ac8ad01bc850461542abef7b8d8a46f27a502004590f31962318c1ac341` ✓
- **Ningún otro artefacto de test/producción cambió** respecto al veredicto
  anterior (mismos SHA): `test_gold.py afb2ffc…`,
  `test_web_role.py 0f304f2…`,
  `seats/2023_province_votes.json 85d20be…`, `conftest.py b3931a…`. El
  implementer no reescribió tests ni el handoff.
- **Gates re-ejecutados (verdes):**
  - `cd ingestor && uv run pytest tests/test_gold.py tests/test_seats.py tests/test_web_role.py -q --no-header`
    → `101 passed in 36.33s`.
  - `uv run alembic current` → `b676942fe5f3 (head)`;
    `uv run alembic check` → `No new upgrade operations detected.`
  - `./init.sh` → `[OK] harness ready (18 warning(s))`, exit 0 (los 18 warnings
    son preexistentes de requirements antiguos, features 5–21).

## Requirements ↔ tests traceability

- R1: [x] `test_election_seat_metadata_columns`,
  `test_election_seat_metadata_constraints`, `test_refresh_gold_populates_election_seat`
- R2: [x] `test_migration_creates_gold_election_seat`
- R3: [x] `test_alembic_check_has_no_drift` + `uv run alembic check` en verde
- R4: [x] `test_drawio_gold_election_seat_page`, `test_drawio_gold_page`
- R5: [x] `test_role_has_usage_and_select_on_every_gold_view`
- R6: [x] `test_role_cannot_write_or_create_in_gold`
- R7: [x] `test_reference_file_is_packaged`, `test_reference_file_covers_every_congress_election`
- R8: [x] `test_reference_file_covers_every_congress_election`, `test_reference_file_accepts_valid_election`
- R9: [x] `test_reference_file_rejects_invalid_election[*]`, `..._bad_date`, `..._invalid_toml`, `..._missing_file`
- R10: [x] `test_reference_file_2023_allocation`
- R11: [x] `test_default_method_is_dhondt`, `test_register_method_*`
- R12: [x] `test_get_method_rejects_unknown_name`
- R13: [x] `test_dhondt_three_percent_boundary`, `test_dhondt_blank_votes_raise_the_threshold`
- R14: [x] `test_dhondt_allocates_by_exact_quotient`, `..._returns_only_parties_with_seats`, `..._handles_empty_constituencies`
- R15: [x] `test_dhondt_quotient_tie_goes_to_more_total_votes`
- R16: [x] `test_dhondt_equal_votes_tie_is_deterministic` (y `test_refresh_gold_populates_election_seat`, 19/18)
- R17: [x] `test_custom_method_persists_alongside_dhondt`
- R18: [x] `test_2023_national_seat_totals`, `test_live_2023_seat_vector`
- R19: [x] `test_2023_provincial_allocations`, `test_live_2023_seat_vector`
- R20: [x] `test_refresh_gold_populates_election_seat`, `..._concurrently_populates...`, `test_ingest_populates_election_seat`, `test_refresh_gold_concurrently_emits_concurrently`
- R21: [x] `test_refresh_gold_is_idempotent_for_seats`, `..._concurrently_is_idempotent...`
- R22: [x] `test_missing_election_date_warns_and_skips`
- R23: [x] `test_ingest_polls_does_not_touch_election_seat`
- R24: [x] `test_2023_fixture_has_every_province`, `test_2023_national_seat_totals`, `test_2023_provincial_allocations`, live check
- R25: [x] `test_docs_election_seat_gold_layer`, `test_docs_gold_contract`, `test_docs_data_model_gold`
- R26: [x] `test_docs_election_seat_sources_and_status`, `test_docs_ingesta_and_agents_gold`

Todas las R1–R26 tienen al menos un test concreto que las verifica, y
`specs/022_election_seats/tests.md` mapea cada `R<n>` (filas 10–35) y cada
`T<n>` (filas 36–46, T1–T11).

## Tasks complete

- T1: [x]
- T2: [x]
- T3: [x]
- T4: [x]
- T5: [x]
- T6: [x]
- T7: [x]
- T8: [x]
- T9: [x]
- T10: [x]
- T11: [x]

## Slice / Demo

`design.md:11-56` declara `Enabler: no` y un corte vertical CLI →
`refresh_gold` → `elections/seats.py` → `gold.election_seat` → rol web. El
Demo se ejecutó en la revisión anterior (`alembic upgrade/check`, dos
`refresh-gold` idempotentes, SQL del vector 2023 y rol read-only) y en esta
re-revisión se reconfirmaron `alembic check` y la suite focalizada sin cambios
en los artefactos. Cruza todas las `Layers`; sin hallazgos.

## Checkpoints

- C1: [x] arnés completo (`.opencode/agents/` con los 6 agentes,
  `.opencode/commands/` con los 2 comandos); `./init.sh` exit 0.
- C2: [x] una sola feature `in_progress` (22), ids/nombres únicos, estados
  válidos, `progress/current.md` describe la sesión activa.
- C3: [x] capas y fronteras de `.agents/architecture.md` respetadas (la web no
  lee `silver`; `gold.election_seat` es solo lectura para `votoscope_web`);
  nombres/errores/logging/docstrings conforme a convenciones y estilo; sin
  dependencias nuevas (`tomllib`/`fractions` de la stdlib); sin secretos,
  prints ni TODOs; ERD ↔ `models.py` ↔ migración sincronizados; documentación
  actualizada en el mismo cambio.
- C4: [x] verificaciones reales verdes (101 focalizados, `alembic check` sin
  drift, `./init.sh` verde); tests herméticos + live; sin skips inexplicados;
  test-generator autor de tests/fixtures/contrato; RED reproducido
  (`51 failed, 49 passed, 1 skipped`) antes de producción; GREEN final e
  inventario/SHA idénticos al baseline del contrato.
- C5: [x] sin artefactos temporales; `feature_list.json` refleja `in_progress`;
  sin commit/push (pendiente del OK del usuario). Ver nota de working tree.
- C6: [x] los tres specs existen y usan EARS; todas las R tienen test; todas
  las tasks están `[x]`; **`specs/022_election_seats/tests.md` mapea ahora las
  11 tareas T1–T11 y todas las R1–R26**; `progress/impl_election_seats.md`
  contiene el mapa R→test. Hallazgo del veredicto anterior resuelto.
- C7: [x] ver sección siguiente; feature 22 es la primera del épico
  `web-sections`, sin predecesora ni PR.

## Branch/PR evidence

- Checkout `/Users/javier/Developer/1poller`, rama actual
  `feature/election-seats` (convención `feature/<slug>`), sin upstream.
- `HEAD`, `main` y `origin/main` en `97bdab6` («Bronce de sondeos en Postgres…
  (#25)»); la rama parte de la base actual. No hay commits nuevos: feature 22
  vive en el working tree.
- `gh pr list/view --head feature/election-seats` → sin PR (veredicto
  anterior). Push/PR **no autorizados**; quedan pendientes, no se exige
  publicar antes de la revisión.
- Épico `web-sections` (ids 22–26): la 22 es la primera; no hay predecesora que
  mergear ni base que retargetear. `feature_list.json` mantiene 23–26 en
  `pending`; no hay implementación paralela.
- Nota (no bloqueante): en el working tree conviven cambios ajenos a la feature
  22, preexistentes a la implementación y documentados en
  `progress/current.md`/`progress/impl_election_seats.md`: `opencode.json`
  (MCP `stitch`), `web/AGENTS.md` (proyecto Stitch) y el borrador
  `specs/023_web_elections/` (spec 23 pendiente de reescribir). No deben
  entrar en los commits atómicos de la feature 22.
- Hallazgo documental menor (no bloqueante): `.agents/status.md:25` dice
  «después siguen las features 23 y 24» omitiendo 25 y 26 del mismo épico;
  conviene corregirlo al cerrar el épico, no afecta a R25/R26.

## Required changes

Ninguno. El único hallazgo del veredicto anterior (C6: filas GREEN T2/T4/T6/T8/T10
ausentes en `tests.md`) está resuelto, sin cambios en código, tests, fixtures ni
contrato. La feature queda aprobada y lista para el OK del usuario y los
commits atómicos.
