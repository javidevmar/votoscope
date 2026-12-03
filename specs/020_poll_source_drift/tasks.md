# Tareas — `poll_source_drift`

Checklist de la feature 20. Orden TDD: cada tramo de comportamiento tiene primero
su test en rojo (`test-generator`) y después la implementación mínima
(`implementer`); el `leader` valida el handoff y refleja las tareas de test.
Los tests/assets los escribe solo `test-generator`; el `implementer` nunca los
edita. La trazabilidad final va en `progress/impl_poll_source_drift.md`.

- [x] T1 — **Walking skeleton (RED)**: `test-generator` añade el fixture
      sintético `ingestor/tests/fixtures/wikipedia_polls/synthetic_colspan.wikitext`
      (tabla con columnas fijas + `PP`/`PSOE`/`FA`/`FV`/`Lead`, una fila de
      datos con `colspan="2"` en `FA`/`FV`, una fila vacía y una separadora) y
      un test en `ingestor/tests/test_polls_load.py` que lo carga con
      `ingest_polls_path` y comprueba que el sondeo llega a `silver` con
      resultados en las dos marcas cubiertas y que la fila vacía no rompe la
      carga. Añade también la aserción de parseo en
      `ingestor/tests/test_wikipedia_polls.py`. El test existente
      `test_row_mismatch_warns_and_skips` se mantiene como guard de R13.
      Handoff al `leader`. Cubre: R1, R3, R4, R13.

- [x] T2 — **Walking skeleton (GREEN)**: `implementer` añade
      `_expand_colspans`/`_colspan` en
      `ingestor/src/ingestor/polls/parsers/wikitext.py`, los encadena con
      `_expand_rowspans` y añade `is_separator_row` en
      `ingestor/src/ingestor/polls/adapters/wikipedia_polls.py`; `_read_table`
      usa el predicado y conserva el guard de columnas. Mínimo para poner verde
      T1. Cubre: R1, R3, R4, R13.

- [x] T3 — **Bordes del lexer (RED)**: `test-generator` añade en
      `ingestor/tests/test_wikitext.py` los casos `colspan="2"` en fila de
      datos, `colspan="1"`, `colspan` ausente, valor no entero/cero/negativo y
      combinación de `colspan` con `rowspan`; comprueba texto, atributos y
      número de celdas. Handoff al `leader`. Cubre: R1, R2.

- [x] T4 — **Bordes del lexer (GREEN)**: `implementer` completa
      `_colspan`/`_expand_colspans` para los casos de T3 (sin excepciones ni
      warnings nuevos). Cubre: R1, R2.

- [x] T5 — **Revisión real (RED)**: `test-generator` añade
      `test_real_revision_1383194971_parses_588` (se salta si el snapshot no
      está en `data/raw/`), actualiza
      `test_completeness_arithmetic_no_lost_rows` para usar
      `is_separator_row` y comprobar 588 cargadas / 603 declaradas cuando el
      snapshot es `1383194971`, y revisa `test_silver_matches_snapshot_parse`
      para el snapshot más reciente. Handoff al `leader`. Cubre: R3, R4, R5.

- [x] T6 — **Revisión real (GREEN)**: `implementer` verifica que el lexer y el
      adaptador de T2/T4 bastan; no añade código de producción si el parseo real
      ya da 588. Ejecuta los tests de T5. Cubre: R3, R4, R5.

- [x] T7 — **Catálogo FA/FV (RED)**: `test-generator` añade `FA`/`FV` a
      `POLL_LABELS` de `ingestor/tests/test_parties.py` y
      `ingestor/tests/test_gold.py`, extiende
      `test_catalog_poll_labels_have_colors` con las dos fichas y añade un test
      de carga con columnas `FA`/`FV` que compruebe `party.slug` y
      `party.color`. Cambia `test_unknown_label_creates_party_with_warning`
      para usar un rótulo sintético (`ZZ`) en vez de `FA`, que pasa a estar en
      el catálogo, y actualiza `test_synthetic_columns_mapping` para esperar la
      clave `fa` en vez de `FA`. Handoff al `leader`. Cubre: R7, R8.

- [x] T8 — **Catálogo FA/FV (GREEN)**: `implementer` añade `[parties.fa]`
      (`name = "FA"`, `color = "#F07901"`) y `[parties.fv]` (`name = "FV"`,
      `color = "#E84D00"`) a
      `ingestor/src/ingestor/data/party_catalog.toml`. Cubre: R7, R8.

- [x] T9 — **Roles de la firma (RED)**: `test-generator` extiende el test de
      carga del snapshot con `colspan` para comprobar que `poll.media` y
      `poll.reestimator` conservan los valores de `parse_signature` (una firma
      con medio y otra con reestimador) y que los literales sin separadores
      quedan nulos. Handoff al `leader`. Cubre: R5, R6.

- [x] T10 — **Roles de la firma (GREEN)**: `implementer` confirma que el loader
      no necesita cambios (el catálogo resuelve `fa`/`fv` y `silver.py` ya
      escribe `media`/`reestimator`); ejecuta los tests de T9. Cubre: R5, R6.

- [x] T11 — **Documentación y E2E (RED)**: `test-generator` actualiza
      `test_docs_polls_run_completeness` (subcadenas `1383194971`, `588`,
      `colspan`, `FA`, `FV`, `select count(*)`),
      `test_docs_data_sources_quirks` (`colspan`, fila vacía, `FA`, `FV`,
      `2026 (with Broad Front)`) y `test_docs_ingestor_agents` (`colspan`).
      Handoff al `leader`. Cubre: R10, R11, R12.

- [x] T12 — **Documentación y E2E (GREEN)**: `implementer` actualiza
      `docs/ingestor/polls-run.md` (ejecución de `1383194971`, tabla de
      completitud 603 = 588 + 10 cabeceras + 3 separadoras + 2 resultados, SQL
      de conteo y roles, conservando la sección `## Cotejo` con al menos cinco
      filas), `.agents/data-sources.md` (rarezas estructurales) e
      `ingestor/AGENTS.md` (lexer). Cubre: R10, R11, R12.

- [x] T13 — **Verde final y evidencia**: `implementer` ejecuta `./init.sh`,
      la recarga real de `1383194971` y el test live
      `test_live_poll_brands_colored`, y registra en
      `progress/impl_poll_source_drift.md` los comandos, el conteo 588, el
      desglose de completitud, los conteos de `media`/`reestimator`, la
      trazabilidad `R<n>` → test y los avisos esperados de suma de porcentajes.
      El `leader` valida. Cubre: R5, R8, R9, R10.
