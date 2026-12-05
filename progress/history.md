# Bitácora histórica (append-only)

Las sesiones anteriores al arnés SDD están registradas en el historial de git.

---

## 2026-10-17 — Bootstrap del arnés SDD (OpenCode)

- **Agente:** humano + OpenCode (rama `feature/sdd-harness`).
- **Plan:** portar el arnés de referencia (harness-sdd) a Votoscope con convenciones de OpenCode: cola de features, specs (requirements/design/tasks), subagentes y verificación ejecutable.
- **Cambios:** `AGENTS.md` (reglas, flujo SDD y sección OpenCode), `feature_list.json` (4 features hechas + 10 pendientes), `CHECKPOINTS.md`, `.agents/specs.md`, `.opencode/agents/{leader,spec-author,implementer,reviewer}.md`, `.opencode/commands/{next-feature,close-session}.md`, `opencode.json`, `progress/` e `init.sh`.
- **Verificación:** `./init.sh` verde.
- **Extra:** CI reparada (`astral-sh/setup-uv@v10` → `@v7`; llevaba roja desde el merge de #1) y prosa de ejemplo eliminada de los ficheros del arnés.
- **Cierre:** arnés listo. Siguiente: feature 5 `polls_model` (spec primero; contexto en `.agents/plans/polls-wikipedia.md`).

---

## 2026-10-17 — Feature 5 `polls_model` (modelo silver de sondeos)

- **Agente:** leader + spec-author + implementer + reviewer (rama `feature/polls_model`).
- **Plan:** tarea 1 de la iniciativa abierta [`.agents/plans/polls-wikipedia.md`](.agents/plans/polls-wikipedia.md); spec propio en `specs/polls_model/` (R1–R15, T1–T8) aprobado por el humano antes de implementar.
- **Cambios:** `silver.pollster`, `silver.poll` y `silver.poll_result` en `models.py` + migración `368c5831061d`; 16 tests en `ingestor/tests/test_polls_model.py`; páginas ERD «Silver polls» y «Bronze polls»; `.agents/data-model.md` con la regla «una página por esquema y dominio».
- **Decisiones de revisión:** el enlace `poll.election_id` se materializa con un pase de resolución en `ingest-polls` (primera elección del mismo tipo y ámbito posterior al trabajo de campo; corre en cada ejecución; generaliza a las autonómicas) → plan (decisión 4 y tarea 5) y acceptance de la feature 9. `poll.id` se queda entero (uuid descartado). El reemplazo total de `poll`/`poll_result` por snapshot se mantiene (la mejora «no recargar si el parseo no cambió» queda como fleco documentado del plan).
- **Arnés:** nueva política de commits — el commiteo atómico es el paso final, tras implementar y revisar, y nunca sin el OK explícito del usuario (dos puertas humanas: spec y commit). Docs actualizados: `AGENTS.md` (§3–§5), `.agents/specs.md`, `.agents/style.md`, subagentes, `close-session` y `CHECKPOINTS.md`.
- **Verificación:** `./init.sh` verde (28 tests, ruff, `alembic check` sin drift); `reviewer` **APPROVED** (`progress/review_polls_model.md`; desviación de T6 —block arrow— aceptada). Los cambios se revirtieron a working tree (`git reset --soft main`) para la revisión del usuario y, con su OK, se re-commitearon en atómicos.
- **Cierre:** feature 5 `done`. Siguiente: feature 6 `polls_fetch` (spec primero).

---

## 2026-10-17 — Feature 6 `polls_fetch` + refactor por dominios + specs numeradas

- **Agente:** leader + spec-author + implementer + reviewer (rama `feature/polls-fetch`, stack sobre `feature/polls`).
- **Cambios:** `polls/fetch.py` (resolución de la revisión por API + descarga de la revisión fija; solo stdlib) y subcomando `fetch-polls [--page]`; 22 tests sin red con fixtures reales de la API (revid `1380713440`); docs (`architecture.md`, `ingestor/AGENTS.md`, `ingesta.md`).
- **Refactor (petición del usuario):** ingestador dividido por dominios — `elections/` (parsers/adapters/loaders movidos con `git mv`) y `polls/`; imports, tests y docs actualizados; sin cambios funcionales.
- **Arnés (petición del usuario):** specs numeradas a 3 cifras (`005_polls_model`…; regla en `spec-author.md`), `specs.md`, `init.sh` y `CHECKPOINTS.md` al día.
- **Verificación:** `./init.sh` verde (50 tests, ruff, `alembic check` sin drift); reviewer **APPROVED** (`progress/review_polls_fetch.md`; fixtures verificadas en vivo contra la API). El refactor se commiteó tras el review (movimiento mecánico verificado).
- **Cierre:** feature 6 `done`; stack: `feature/polls` → `feature/polls-fetch` (PR) → `feature/polls-lexer` (spec 7 aprobada). Siguiente: implementar la 7.

---

## 2026-10-17 — Feature 7 `polls_lexer` (lexer genérico de wikitexto)

- **Agente:** leader + implementer + reviewer (rama `feature/polls-lexer`, stack sobre `feature/polls-fetch`).
- **Cambios:** `polls/parsers/wikitext.py` (279 líneas: `Cell`/`Row`/`Table`, `parse_tables`, `clean`; solo stdlib) y 24 tests sintéticos sin red (`tests/test_wikitext.py`); bullet del lexer en `ingestor/AGENTS.md`.
- **Verificación:** `./init.sh` verde (74 tests, ruff, `alembic check` sin drift); reviewer **APPROVED** con sondas adversariales (rowspans solapados, plantillas anidadas, bloque sin cierre). Limitaciones documentadas: attrs con `|` entre comillas y tablas anidadas malformadas (inexistentes en la fuente).
- **Cierre:** feature 7 `done`; PR del stack (piso 3) con spec + implementación. Siguiente: feature 8 `polls_adapter` (spec aprobada por el usuario).

---

## 2026-10-17 — Feature 8 `polls_adapter` (adaptador de Wikipedia) + opción A (columnas desconocidas)

- **Agente:** leader + implementer + reviewer (rama `feature/polls-adapter`, stack sobre `feature/polls-lexer`).
- **Cambios:** `polls/adapters/wikipedia_polls.py` (secciones y tablas por año, cabecera a dos filas, columnas por rótulo, fechas, CIS/reestimaciones, 15 partidos); 25 tests + 6 fixtures (recortes reales del snapshot `1380713440` — descargado con `fetch-polls` — + sintéticas); docs.
- **Decisión del usuario (opción A):** la columna de partido desconocida ya no se descarta — warning + resultados con el rótulo crudo; la resolución de identidad pasa al loader (feature 9, R31) y la curación fina al catálogo de party-norm (features 12–14 encoladas; delivery renumerada a 15–17).
- **Caso real:** la página ya trae la columna `FA` (Broad Front); antes se perdía, ahora fluye y se dará de alta como `fa`/«FA».
- **Verificación:** `./init.sh` verde (99 tests, ruff, `alembic check` sin drift); reviewer **APPROVED**, incluido el re-review del delta R8.
- **Cierre:** feature 8 `done`. Siguiente: feature 9 `polls_load` (spec con R31 pendiente de aprobación).

---

## 2026-10-17 — Feature 9 `polls_load` (carga bronce→plata) + carga real de los sondeos

- **Agente:** leader + implementer + reviewer (rama `feature/polls-load`, stack sobre `feature/polls-adapter`).
- **Cambios:** `polls/loaders/polls.py` (registro bronce, transacción de plata, guard por revisión, pase de resolución, validaciones) + subcomando `ingest-polls [ruta] [--force]`; `tests/conftest.py` (esquemas Postgres aislados `polls_test_*`); 26 tests; docs.
- **Carga real (petición original):** `fetch-polls` (revisión nueva de la tarde: `1380777984`) + `ingest-polls` sobre el Postgres local → **575 sondeos, 6.125 resultados, 28 encuestadoras** (trabajo de campo 24-jul-2023 → 11-oct-2026); partidos nuevos `salf`, `alianca-cat` y `fa` (rótulo crudo de la columna desconocida — opción A funcionando en vivo). `election_id` nulo (la de 2026 aún no existe; el pase la enlazará solo).
- **Verificación:** `./init.sh` verde (125 tests, sin skips — Postgres real); reviewer **APPROVED** (incluida prueba en seco sobre la página real: 575 filas/6.125 resultados sin errores de validación).
- **Cierre:** feature 9 `done`. Siguiente: 10 `polls_schedule` (spec esperando aprobado) y 11 `polls_run` (spec en redacción).

---

## 2026-10-18 — Migración del arnés: plans → specs (features 12–14)

- **Agente:** leader + spec-author (rama `feature/plans-to-specs`, cima del stack).
- **Cambios:** specs `012_party_catalog`, `013_party_reload` y `014_party_polls` redactados desde el plan `party-norm` (quedan `spec_ready`); `.agents/plans/` eliminado y lo durable plegado a `.agents/data-model.md` (identidad de partidos) y `status.md`; referencias limpias en specs 005–011, `feature_list.json`, `AGENTS.md`, `style.md`, `specs.md`, `spec-author.md`, `init.sh` y docstrings de los loaders.
- **Cierre:** rama/PR del stack (`feature/plans-to-specs`). Siguiente: aprobado de los specs 10–14.

---

## 2026-10-18 — Features 10 `polls_schedule` y 11 `polls_run` (en serie)

- **Agente:** leader + implementer + reviewer (ramas `feature/polls-schedule` y `feature/polls-run`, stack sobre `feature/polls-load`).
- **Feature 10 (`done`, rama `feature/polls-schedule`):** el job 2×/día es el encadenado `fetch-polls && ingest-polls`; documentado en `.agents/environment.md` (crontab `0 6,18 * * *` con el log de toda la cadena, exit codes, launchd, provisional → workflow) y esqueleto `.github/workflows/polls-sync.yml` (`schedule:` + `workflow_dispatch`, placeholder sin DB). 5 tests del ciclo «sin novedades» y de los artefactos. Reviewer con una ronda (YAML inválido, redirect fuera de la cadena, subcadenas); **APPROVED**.
- **Feature 11 (`done`, rama `feature/polls-run`):** ejecución real `fetch-polls` + `ingest-polls` sobre el Postgres local (rev. `1380859635`): bronce `processed`; silver 575 sondeos / 6.125 resultados / 28 encuestadoras, anualidades 2023–2026 (campo desde 24-jul-2023). Informe `docs/ingestor/polls-run.md` (589 declaradas = 575 cargadas + 14 saltadas; SQL reproducible; fuera de alcance; avisos `FA`/`FV`; participación `66–67` → nula; cotejo de 6 sondeos) y sección «Sondeos (Wikipedia)» en `.agents/data-sources.md` (formato, rarezas, CC BY-SA + `oldid`). 8 tests de estado/documentos. Reviewer con una ronda (enlace roto, test reforzado, T7 y estado del arnés); **APPROVED**.
- **Arnés:** ejecución «en serie» con dos `in_progress` transitorios — gate `./init.sh` rojo hasta cerrar la 10; resuelto con su cierre y el rebase de `feature/polls-run` encima.
- **Verificación:** `./init.sh` verde (138 tests, ruff, `alembic check` sin drift). Sin push (pendiente del OK del usuario para el stack).
- **Cierre:** features 10 y 11 `done`. Siguiente: tu aprobado de los specs 12–14 (`party-norm`; ya en `spec_ready`) para implementarlas en serie.

---

## 2026-10-19 — Iniciativa `party-norm`: features 12, 13 y 14 (stack lineal)

- **Agente:** leader + implementer + reviewer (ramas `feature/party-catalog`, `feature/party-reload` y `feature/party-polls`, stack `main ← party-catalog ← party-reload ← party-polls` con `gh stack`).
- **Feature 12 `party_catalog` (`done`, rama `feature/party-catalog`):** `src/ingestor/parties.py` (`normalize`, `slugify` única, `Catalog`, `load_catalog`, `PartyResolver`) y `src/ingestor/data/party_catalog.toml` (79 fichas: marcas del 2023, 15 etiquetas de sondeos, parejas punteadas y familias; alias solo donde la normalización no coincide). 43 tests sin red ni BD. Auditoría de grafías anteriores sobre los 13 procesos: 921 cabeceras → **0 altas**, 0 grupos duplicados; 28 filas legadas quedan huérfanas para la 13. Reviewer **APPROVED**.
- **Feature 13 `party_reload` (`done`, rama `feature/party-reload`):** `_resolve_parties` por `PartyResolver`/`load_catalog` (sin slug provisional; `slugify` deja de re-exportarse), fixtures sintéticas `tests/fixtures/party_reload/` y `tests/test_party_reload.py` (integración; R7–R10 quedan como verificación SQL documentada, sin test de estado). Recarga `--force` de los 13 procesos: exit 0, 13/13 `processed`, **0 `unknown party label`**, hechos idénticos; `DELETE 28` huérfanos → **`party` 549 → 521**; 0 grupos por puntuación, 7 marcas clave en una fila, 0 huérfanos. Docs: `.agents/data-model.md`, `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md`. Reviewer **APPROVED**.
- **Feature 14 `party_polls` (`done`, rama `feature/party-polls`):** adaptador por `Catalog.lookup` (`parse_polls(wikitext, catalog=None)`; fuera `PARTY_COLUMNS`/`PartyColumn`), loader por `PartyResolver` (fuera `_PARTY_NAMES`/`_party_slug`), `tests/test_party_polls.py` + adaptaciones de `test_wikipedia_polls.py`/`test_polls_load.py`, `docs/ingestor/ingesta.md`. Recarga real `ingest-polls --force`: 575 `poll` / 6.125 `poll_result` / 521 `party` idénticos, 0 `unknown party label`, encaje 1:1 de las 15 marcas `poll_result` ↔ `party_election`. Reviewer **APPROVED**.
- **Auditoría de alias (leader, dentro de la 12):** las grafías anteriores resuelven por normalización (no necesitan alias; un alias redundante lo rechaza el catálogo). Fuera de la curación inicial: la familia de Coalición Canaria (`CC`/`CC-PNC`/… vs `CCa`/`CCa-PNC`, serie partida por siglas; candidata a curación futura) y fusiones pre-existentes del slug antiguo que la normalización no puede separar (`+MAS+`/`MAS`; `NA`/`NA+`).
- **Criterio de tests (petición del usuario, en la misma sesión):** fuera los tests de estado que leían el `silver` local (features 11 y 13): se saltan en CI y dependen del estado operativo; las invariantes quedan como SQL reproducible + evidencia. La suite de integración pasa a una BD temporal en la rama aparte `feature/test-infra`.
- **Verificación:** `./init.sh` verde en cada cierre (195 tests al final de la 13/14, ruff, `alembic check` sin drift); los tests de integración corrieron contra el Postgres real (esquemas desechables).
- **Cierre:** features 12–14 `done`; PRs del stack abiertas para revisión. Siguiente: 15 `delivery_gold`, 16 `web_scaffold`, 17 `close_minor`, 18 `source_norm`.

---

## 2026-10-29 — Feature 15 `delivery_gold` (vistas gold y contrato con el frontend)

- **Agente:** leader + implementer + reviewer (rama `feature/delivery-gold`, apilada sobre `feature/party-polls`).
- **Cambios:** seis vistas de solo lectura en `gold` (`election_summary`, `result_by_area`, `result_by_station`, `station_turnout`, `poll_flat`, `poll_trend`) declaradas en `models.py` (`info={"view": True}`) y creadas por la migración `bcd8a7409aec` desde `gold.py` (`view_ddl()`, única fuente del SQL); `include_object` en `alembic/env.py`; contrato `docs/db/gold.md`; página «Gold» del ERD; topología de entornos (local / Vercel + Neon + GitHub Actions, sin staging) y docs de ingesta/arquitectura/modelo al día. Curación de `party.color` en el catálogo (24 fichas, validación `#rrggbb`) y materialización por el resolver: recarga real de los 13 procesos y de los sondeos (575 sondeos, 15/15 marcas de sondeos con color).
- **Review:** APPROVED. Rondas: separación de alcance de los specs 16–18 (decisión del usuario: se quedan en la rama) y refuerzo de tests (orden completo de `poll_trend`, nombres de geografía en `station_turnout`, comparación de colores con el catálogo).
- **Verificación:** `./init.sh` verde (224 tests, ruff check/format, `alembic check` sin drift); datos reales contrastados (13 elecciones, 2023: censo 37.469.141, participación 66,60; 575 sondeos / 6.125 resultados).
- **Cierre:** feature 15 `done`; commits atómicos y push de `feature/delivery-gold` (sin PR). Siguiente: 16 `web_scaffold`.

---

## 2026-10-31 — Feature 16 `web_scaffold` (Next.js, BFF y rol de solo lectura)

- **Agente:** leader + implementer + reviewer (rama `feature/web-scaffold`, apilada sobre `feature/delivery-gold`).
- **Cambios:** scaffold Next.js 16.4.3 (App Router, TS, pnpm 10.28, Tailwind 4, shadcn/ui) con portada (última elección + resultados nacionales) y logging `LOG_LEVEL`; **BFF obligatorio** en `app/api/` (`_lib/db.ts`, `_lib/gold.ts`, `_lib/params.ts` + Route Handlers `latest-election` y `national-results`), única frontera de datos, con tests estructurales que fallan si hay SQL o `pg` fuera de `app/api/`; migración `9f3c2a1b7d40_web_readonly_role.py` (rol `votoscope_web`, `SELECT` solo en `gold`, privilegios por defecto, sin contraseña) y `ingestor/tests/test_web_role.py`; `web/README.md` y `web/AGENTS.md` como guía y constitución; `.agents/` (architecture, conventions, environment, style) y `init.sh` con la sección web.
- **Review:** APPROVED. La primera ejecución del implementer quedó interrumpida por un reinicio; se retomó sin rehacer el scaffold.
- **Verificación:** `./init.sh` verde (231 tests pytest + 24 de `node --test`, lint y `alembic check` sin drift); `pnpm build` sin base y smoke del BFF (`/api/gold/latest-election`).
- **Cierre:** feature 16 `done`; commits atómicos en `feature/web-scaffold`, sin push ni PR. Siguiente: 17 `close_minor`.

---

## 2026-10-31 — Feature 17 `close_minor` (README, atribución y cierre)

- **Agente:** leader + implementer + reviewer (rama `feature/close-minor`, apilada sobre `feature/web-scaffold`).
- **Cambios:** `README.md` reescrito en español (qué es, requisitos, puesta en marcha, datos/CLI, web, documentación y atribución: portal infoelectoral y Wikipedia CC BY-SA con `oldid` de la revisión cargada `1380859635`); `.agents/status.md` al día (15–17 en «Hecho», cola apuntando a 18 `source_norm`); puerto `5433`→`5434` en `ingestor/.env.example` y comentario de `docker-compose.yml`; `ingestor/AGENTS.md` sin la sección «Pendiente»; 11 tests de documentos en `ingestor/tests/test_close_minor.py` (R1–R12).
- **Verificación:** `./init.sh` verde (242 tests, ruff check/format, `alembic check` sin drift); reviewer **APPROVED** (`progress/review_close_minor.md`), con enlaces del README y `oldid` contrastados contra el repositorio y la base.
- **Cierre:** feature 17 `done`; commits atómicos en `feature/close-minor`. Stack de PRs 15 → 16 → 17 abierto con `gh stack`. Siguiente: aprobar el spec 18 `source_norm`.

---

## 2026-11-01 — Feature 18 `source_norm` (encuestadora, medio y reestimador)

- **Agente:** leader + implementer + reviewer (rama `feature/source-norm` desde `main`).
- **Cambios:** `parse_signature` + `Signature` en `polls/adapters/wikipedia_polls.py` (paréntesis final = reestimador, primera barra = medio, sin lista blanca; warning `signature part is empty`), `PollRow.media`/`reestimator`; `silver.poll.media`/`reestimator` (texto, nulables) en `models.py` y migración autogenerada `0fa48964369e`; ERD «Silver polls» ampliado; loader escribe las dos claves; `.agents/data-model.md`, `.agents/data-sources.md`, `docs/ingestor/ingesta.md` e `ingestor/AGENTS.md` al día; tests del adaptador con la unión de 43 literales de los tres snapshots, de modelo/ERD, de carga e idempotencia y de documentos.
- **Verificación:** `./init.sh` verde (289 tests, ruff limpio, `alembic check` sin drift); reviewer **APPROVED** (`progress/review_source_norm.md`) con trazabilidad R1–R20; prueba end-to-end con fetch real (`fetch-polls` + `ingest-polls` de la revisión nueva `1383194971`, 583 sondeos): ningún literal con separador sin descomponer, 486 con `media`, 54 con `reestimator`, sin literales ni encuestadoras nuevos. La revisión nueva destapó una deriva de la fuente (columnas FA/FV y `colspan` en filas de datos: 5 sondeos descartados por el lexer) que se registra como feature 20 `poll_source_drift`; el local se restauró a `1380859635` (575 sondeos) para cerrar la 18.
- **Cierre:** feature 18 `done`; cuatro commits atómicos en `feature/source-norm`, sin push. Siguiente: spec de la 19 `gold_matviews`.

---

## 2026-11-02 — Feature 19 `gold_matviews` (vistas materializadas de resultados)

- **Agente:** leader + spec-author + implementer + reviewer (rama `feature/gold_matviews` desde `main`).
- **Cambios:** las cuatro vistas de resultados pasan a vistas materializadas con siete índices (`gold.py`: `MATVIEWS`/`VIEWS`, `matview_ddl()`, `index_ddl()`, `view_ddl()` solo con `poll_flat`/`poll_trend`); `result_by_area` reescrito con blancos en el mismo CTE de hechos (sin `JOIN ... IS NOT DISTINCT FROM` ni `area_blank`); `refresh_gold(concurrently=)` con `ANALYZE`, comando `refresh-gold [--concurrently]` y refresco único al final de `ingest` (solo con elecciones `processed`); `ingest-polls` no refresca; migración `bd22327c1d90_gold_materialized_views` (drop de las vistas, matviews, índices, `GRANT SELECT` a `votoscope_web`, downgrade a las vistas históricas congeladas); `models.py` con `info={"matview": True}` y `include_object` de `alembic/env.py`; ERD «Gold», `docs/db/gold.md`, `.agents/{architecture,data-model,status}.md`, `docs/ingestor/ingesta.md` e `ingestor/AGENTS.md` al día.
- **Medidas en caliente:** consultas del contrato de resultados 0,004–1,4 ms; `result_by_station` de municipio grande (Madrid, ~15 k filas con `SELECT *`) 29 ms (límite 50). `refresh_gold` 39 s normal / 79 s `--concurrently`; `result_by_area` pasa de 12 s a milisegundos.
- **Review:** dos pasadas — `CHANGES_REQUESTED` (R13: test que exija `CONCURRENTLY` de verdad; R8: refresco único con dos elecciones; R20: `status.md` obsoleto; marcadores `R<n>` inline) → corregido → **APPROVED** (`progress/review_gold_matviews.md`), trazabilidad R1–R27 en `progress/impl_gold_matviews.md`.
- **Verificación:** `./init.sh` verde (307 tests, ruff check/format, `alembic check` sin drift); ciclo `downgrade -1` → `upgrade head` con `relkind` correcto en cada estado; `refresh-gold` y `--concurrently` ejecutados contra el Postgres local.
- **Cierre:** feature 19 `done`; cuatro commits atómicos en `feature/gold_matviews`, sin push. Siguiente: 20 `poll_source_drift` (la fuente derivó con la revisión `1383194971`).

---

## 2026-12-03 — Feature 20 `poll_source_drift` (colspan en filas y marcas FA/FV)

- **Agente:** leader + spec-author + test-generator + implementer + reviewer (trabajo directo sobre `main`, autorizado por el usuario y registrado en `specs/020_poll_source_drift/design.md`).
- **Cambios:** el lexer de wikitexto expande `colspan` en filas de datos conservando texto y atributos, con la fila vacía clasificada como separador (`is_separator_row`) y sin `column count mismatch`; `party_catalog.toml` añade FA y FV con nombre y color (`#F07901`, `#E84D00`); `.agents/data-sources.md`, `docs/ingestor/polls-run.md` e `ingestor/AGENTS.md` al día; spec completa en `specs/020_poll_source_drift/` y contrato/RED en `progress/tests_poll_source_drift.md` (15 failed / 303 passed / 1 skipped).
- **Verificación:** 319 pytest verdes (33,6 s, sin skips), `./init.sh` verde (ruff, pytest, web tests/lint y `alembic check` sin drift); E2E con la revisión real `1383194971` (674.932 bytes): 603 declaradas = 588 cargadas + 15 saltadas, `silver.poll` 588, media 490 / reestimator 54, `silver.poll_result` 6.285; `test_live_poll_brands_colored` verde con la revisión nueva cargada.
- **Review:** APPROVED (`progress/review_poll_source_drift.md`), trazabilidad R1–R13, inventario y SHA-256 de tests/fixtures contra el contrato sin desviaciones.
- **Extra:** recreados `web/lib/logging.ts` y `web/lib/utils.ts` (el patrón `lib/` del `.gitignore` los ocultaba) y acotado el patrón a `/lib/` y `/lib64/`; índice OpenWiki generado (`openwiki/`, workflow y bloque en `AGENTS.md`).
- **Cierre:** feature 20 `done`; commits atómicos en `main`, sin push ni PR. Siguiente: 21 `bronze_poll_snapshots` (spec primero).

---

## 2026-12-03 — Feature 21 `bronze_poll_snapshots` (bronce de sondeos en Postgres y linaje)

- **Agente:** leader + spec-author + test-generator + implementer + reviewer (rama `feature/bronze-poll-snapshots` desde `main` `dfb4362`).
- **Cambios:** `bronze.poll_snapshot` (una fila por revisión: `revision_id` PK, `page` nullable, `wikitext`, `sha256` único, `status` `registered`/`processed`/`failed`) y FK `silver.poll.revision_id` → bronce (migración `9620ac451df5`, FK `NOT VALID` para no romper los 588 sondeos locales previos); `fetch-polls` escribe el wikitexto en Postgres, deduplica por `sha256` y deja de crear ficheros en `data/raw/`; `ingest-polls --from-bronze` carga pendientes en orden ascendente sin disco y la ruta local `ingest-polls <ruta>` sigue funcionando (fila con `page` nulo, contenido de bronce inmutable, reutilización por sha); guard de revisión antes de cualquier insert, estados `processed`/`failed` con rollback de `silver`, resolución de elección sin pendientes y `bronze.ingestion` intacto para elecciones; ERD («Bronze polls» y «Silver polls»), `.agents/{architecture,data-model,data-sources,environment,status}.md`, `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md` y `README.md` al día; spec con `tests.md` y contrato persistente.
- **Review:** `CHANGES_REQUESTED` → corregido: guard R20 movido antes del insert de bronce, tests R20 (sin fila de bronce) y R12 (orden ascendente con dos pendientes), y `specs/021_bronze_poll_snapshots/tests.md` → **APPROVED**.
- **Verificación:** RED 52 failed / 281 passed / 0 skipped y GREEN **334 passed / 0 skipped**; `./init.sh` exit 0 (ruff check/format, web tests/lint, `alembic check` sin drift); `alembic upgrade head` real sobre la base con 588 sondeos; linaje local 588/588 con `sha256` `75870f5b…`, segunda recarga `--force` idempotente, `bronze.ingestion` 69 filas sin altas de sondeos.
- **Cierre:** feature 21 `done`; cuatro commits atómicos en `feature/bronze-poll-snapshots`, push de la rama y PR a `main`. La cola de features queda vacía.

---

## 2026-12-04 — Feature 22 `election_seats` (escaños por provincia con D'Hondt en gold)

- **Agente:** leader + spec-author (Gemini 4 Neon/Antigravity) + test-generator + implementer + reviewer (DeepSeek V4.1 Flash), rama `feature/election-seats` desde `main` `97bdab6`.
- **Épico:** `web-sections` (22–26). Decisión del usuario: escaños electorales calculados en backend (tabla gold, método almacenado y extensible) y escaños de encuestas desde Wikipedia; gráficos con shadcn + D3 (círculos en el nacional, half-donut por debajo de 25 escaños).
- **Cambios:** `gold.election_seat` (grano `(election_id, method, province_ine_code, party_id)`, `CHECK seats > 0`, FKs a silver, índice, `SELECT` para `votoscope_web`) vía migración `b676942fe5f3`; `elections/seats.py` con `load_congress_seats`, `allocate_dhondt` (Fraction, umbral 3% por circunscripción, desempates LOREG Art. 163.1.d y determinista), registro `register_method`/`get_method`/`registered_methods` y `refresh_election_seats` transaccional/idempotente; `data/congress_seats.toml` con el reparto provincial oficial de las 13 generales (1986–2023, suma 350, Ceuta/Melilla 1) extraído de `0702aamm.DAT` (posiciones 150–155); `refresh_gold` e `ingest` recalculan escaños; ERD (página Gold) y docs `.agents/{architecture,data-model,data-sources,status}.md`, `docs/db/gold.md`, `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md` al día.
- **Hallazgo:** el reparto provincial no se puede derivar del censo electoral (daba Barcelona 30 en vez de 32); se usa el reparto oficial como dato de referencia versionado.
- **Verificación:** RED 51 failed / 49 passed / 1 skipped; GREEN 101 passed en el contrato focalizado y **381 passed** en la suite; ruff check/format verdes; `alembic check` sin drift; `refresh-gold` dos veces idempotente (1.909 filas, 4.550 escaños, mismo md5 con ids); vector 2023 exacto (PP 137, PSOE 121, VOX 33, Sumar 31, ERC 7, Junts 7, EH Bildu 6, resto 8; Madrid 37, Barcelona 32, Soria 2, Ceuta 1, Melilla 1); `./init.sh` exit 0.
- **Review:** `CHANGES_REQUESTED` solo por tabla documental incompleta en `specs/022_election_seats/tests.md` (T2/T4/T6/T8/T10) → corregida por test-generator sin tocar tests ni contrato → **APPROVED**.
- **Extra:** MCP `stitch` añadido a `opencode.json` (clave fuera del repo) y proyecto canónico de diseño documentado en `web/AGENTS.md`; commit aparte.
- **Cierre:** feature 22 `done`; commits atómicos en `feature/election-seats`, sin push ni PR. Siguiente: 23 `web_elections` (spec por reescribir con Stitch + escaños); el borrador `specs/023_web_elections/` queda fuera de los commits.

---

## 2026-12-04 — Feature 23 `web_elections` (índice y detalle nacional)

- **Agente:** leader + spec-author (Antigravity Gemini 4 Neon) + test-generator + implementer (DeepSeek V4.1 Flash y Antigravity Hydrogen) + reviewer, rama `feature/web-elections` desde `main` `f73ed65`.
- **Épico:** `web-sections` (22–26). Predecesora 22 `done` y mergeada (PR #26); esta feature se apila desde `main` actualizado.
- **Cambios:** layout común de Stitch (tokens `#00447c`/…, Inter, sidebar 272 px, cabecera móvil y pie con atribución), `/elecciones` (todas las elecciones por fecha desc, fila entera clicable con enlace estirado) y `/elecciones/[id]` (resumen, participación/abstención, hemiciclo de puntos con guía de mayoría 176, barras >3 % nacional y tabla con «Otras candidaturas (48)»); BFF `GET /api/gold/elections`, `/{id}` y `/{id}/series` con validación, `no-store` y 400/404/500; `lib/hemicycle.ts` (geometría, umbral, dominio adaptativo 0–50 % y ancho de barras) y `lib/dto.ts` (DTOs compartidos sin ciclo `lib/` → `app/api/`); tests `node --test` herméticos y docs (`web/AGENTS.md`, `web/README.md`, `docs/db/gold.md`, `.agents/conventions.md`).
- **Iteraciones:** corrección R11 (guía discontinua con umbral calculado); auditoría de diseño con `design-taste-frontend` (6.3/10) y sus 10 arreglos (móvil, KPIs 2 columnas, títulos únicos, contraste, sombras, `scope`, targets 44 px); barras filtradas a >3 % nacional con escala adaptativa y tooltip `8.161.117 votos`; espaciado de tablas (24 px, `table-fixed`); recorte ponytail (−36 líneas: `selectVoteBarParties`, re-exports muertos, `loadElectionContext`, `readRouteParams`).
- **Datos (solo BD local, no versionado):** 432 colores de partido recabados y aplicados (`silver.party` 458/522; nacional 455/511; 56 micro-partidos sin fuente); 26 colores previos intactos; matviews refrescadas. Evidencia en `progress/party_colors.md`.
- **Infra:** Next.js 16.4.3 → 16.5.0 y `eslint-config-next` a la par (elimina el `SecurityFatalError`); `web/.env.local` local (gitignored).
- **Verificación:** 106 tests (0 fail, 0 skip), `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh` verdes; smoke real contra Postgres (2023: 350 escaños, PP 137/PSOE 121/VOX 33/SUMAR 31; 2019 con Cs 6,8 %).
- **Review:** `CHANGES_REQUESTED` (R11 línea de mayoría; 6 errores TS en tests) → corregidos → **APPROVED** (`progress/review_web_elections.md`).
- **Cierre:** feature 23 `done`; commits atómicos, push y PR a `main`.

### Enmienda 2026-12-04 — layout sin barras (feature 23, PR #27)

- Petición del usuario: eliminar el gráfico de barras, poner la ficha resumen al lado del hemiciclo (misma altura) y la tabla nacional a ancho completo debajo; sin «participación» bajo Votantes.
- Spec enmendado (R14 solo tabla, R20 sin `voteBars`); `national-results-chart.tsx` y `selectNationalBarParties` eliminados; `voteBars` fuera de series; ficha como una `<Card>` con `<dl>` 2 columnas y `h-full`/`content-between`.
- Verificado por CDP: 1440 (tarjetas 474/474 px, `scrollWidth === innerWidth`), 390 (390/390, tabla con Candidatura/Escaños/%); 106 tests, lint, tsc, build e `init.sh` verdes.

---

## 2026-12-04 — Feature 24 `web_election_territory` (desglose por CCAA y provincia)

- **Agente:** leader + spec-author (Antigravity Gemini 4 Neon xhigh) + test-generator + implementer (DeepSeek V4.1 Flash) + reviewer; rama `feature/web-election-territory` desde `main` `38d717a` (PR #27, feature 23, MERGED).
- **Épico:** `web-sections` (22–26); predecesora 23 mergeada; siguiente 25 `web_polls`.
- **Enmiendas aprobadas por el usuario (2):** (1) fichas de CCAA y provincia en **páginas independientes** con breadcrumbs y **ficha compartida** con el nacional (solo difieren el gráfico y el número de diputados), donut 360° en CCAA/provincia y círculos en el nacional; (2) tarjeta resumen con **las mismas 8 métricas** del nacional, agregadas desde `gold.station_turnout`, y **donut sin línea** divisoria de mayoría.
- **Cambios:** `/elecciones/[id]/ccaa/[code]` y `/provincia/[code]` (Server Components `force-dynamic`, `id`/código INE validados, `notFound()` antes de consultar BD); la nacional pierde `?ccaa` y la ficha incrustada y solo lista CCAA enlazadas; 6 componentes compartidos (`ElectionScopeView`, `ScopeHeader`, `ScopeSummaryCard`, `SeatChart` circles|donut, `ResultsTable`, `TerritoryList`) y retirada de `seat-hemicycle`, `national-results-table` y `territory-breakdown`; BFF `GET /api/gold/elections/[id]/territory` (200/400/404/500 + `no-store`) con `SQL_COMMUNITY_TURNOUT`/`SQL_PROVINCE_TURNOUT` (13 en `GOLD_SQL`, solo `gold.*`) y `buildTurnoutSummaryMetrics` (fallback `"—"`); sin migración, sin tocar el ingestador, sin dependencias nuevas; docs al día (`docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`).
- **Política nueva:** diseño gráfico y specs → Antigravity Gemini 4 Neon `xhigh` vía `delegate_task`; implementación y tests → DeepSeek V4.1 Flash (`AGENTS.md` §8, `.agents/specs.md`).
- **Verificación:** 155 tests web (0 fail, 0 skip), 381 pytest, ruff, `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh` verdes; smoke 15/15 (nacional, `/ccaa/07`, `/provincia/47`, `/provincia/05`; 7 rutas 404; BFF 200/200/400/404 con `no-store`; donut sin `<line>` y badge de mayoría).
- **Review:** **APPROVED** al primer intento (`progress/review_web_election_territory.md`); hallazgos no bloqueantes (separar la política de modelos en su commit, refrescar «Próximo paso»).
- **Cierre:** 5 commits atómicos (`chore(agents)`, `test(web)`, `feat(web)`, `docs(web)`, `docs(spec)`), feature 24 `done`, push y PR a `main`.

---

## 2026-12-05 — Feature 25 `web_polls` (listado y ficha de sondeos)

- **Agente:** leader + spec-author (Antigravity Gemini 4 Neon xhigh) + test-generator + implementer (DeepSeek V4.1 Flash) + reviewer; rama `feature/web-polls` desde `main` `68d5017`.
- **Épico:** `web-sections` (22–26); predecesora 24 mergeada (PR #28); siguiente 26 `web_poll_trend`.
- **Cambios:** `/sondeos` y `/sondeos/[id]` con `ScopeHeader`/`IndexTable`/`ElectionScopeView` compartidos; filtros por encuestadora/partido y paginación en servidor en la URL; BFF `GET /api/gold/polls` y `/api/gold/polls/[id]` (20 entradas `GOLD_SQL`, 8 Route Handlers, `no-store`, 400/404/500); atribución CC BY-SA simplificada (licencia + `Fuente: <source>`, sin página de origen/revisiones); resumen de 6 métricas (sin Elección/Revisión/«literal Wikipedia»); P0 de auditoría: card/grid sin desbordes, tabla/paginación responsive y mayoría 176 solo en Congreso completo (null en parciales, PP visible).
- **Verificación:** 226 tests web (0 fail, 0 skip), `pnpm lint`, `tsc --noEmit`, `pnpm build`, 378 pytest y `./init.sh` exit 0; smoke/headless 1440/1024/390 (sin overflow; 176 en 4574/4572; PP 33,10 % visible en 4577; R13 en 4573); contrato/SHA de tests verificados.
- **Review:** `APPROVED` tras corregir T12 (6 métricas), atribución, P0 y R29 (highlight en 2 líneas); `progress/review_web_polls.md`.
- **Pendiente:** P1/P2 de `progress/design_audit_web_polls.md` en una feature de pulido.
- **Cierre:** 3 commits atómicos, push y PR a `main`; feature 25 `done`. Siguiente: 26 `web_poll_trend` en `feature/web-poll-trend`, apilada sobre `feature/web-polls`.
