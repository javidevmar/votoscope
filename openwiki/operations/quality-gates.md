---
type: "Referencia"
title: "Pruebas, drift y puertas de calidad"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-b57200dd5309fafcf9d2ebc4
    resource: repo://.github/workflows/ingestor.yml
  - id: openwiki-source-ee52c556bbc9e82811901d66
    resource: repo://harness.config.json
  - id: openwiki-source-884a63f564bc6952a5b022f2
    resource: repo://ingestor/tests/conftest.py
  - id: openwiki-source-f840bdd06eba6d480bfac376
    resource: repo://ingestor/tests/test_close_minor.py
  - id: openwiki-source-267d83ef3d7d311b0cd61c2d
    resource: repo://ingestor/tests/test_gold.py
  - id: openwiki-source-2aebfc5a6156a2a29add4d6f
    resource: repo://ingestor/tests/test_polls_fetch.py
  - id: openwiki-source-8a9283d7bbbb0f6b88d9b4d3
    resource: repo://ingestor/tests/test_web_role.py
  - id: openwiki-source-6060ff86121c64729af1f640
    resource: repo://web/tests/gold_contract.test.ts
  - id: openwiki-source-110fe0f7de6104cc97f2f82c
    resource: repo://web/tests/gold_live.test.ts
  - id: openwiki-source-78e920604242dcb202f91895
    resource: repo://web/tests/structure.test.ts
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Pruebas, drift y puertas de calidad

La verificación no es una sola suite: hay tests rápidos y herméticos, tests que necesitan PostgreSQL real, tests live que se saltan si no hay base y comprobaciones de documentación que mantienen sincronizados los contratos.

## pytest: esquemas desechables

Los tests del ingestador usan PostgreSQL de verdad porque los loaders dependen de transacciones, `CHECK`, claves ajenas y `NUMERIC`. `conftest.py` crea un engine con `schema_translate_map` que redirige `bronze`, `silver` y `gold` a `polls_test_bronze`, `polls_test_silver` y `polls_test_gold`: los esquemas de la aplicación nunca se tocan. Si no hay Postgres accesible, los tests que lo necesitan se saltan; en CI hay un servicio Postgres 18.

El fixture de sesión crea las tablas base con `create_all`, pero **no** las relaciones `gold`: esas se crean ejecutando el mismo `matview_ddl()`, `index_ddl()` y `view_ddl()` que aplica la migración. El SQL probado es, por tanto, el desplegado. Cada test arranca con las tablas vacías y el esquema se borra al terminar.

## Qué cubre cada grupo

- **Parsers y reglas**: `test_parsers.py`, `test_rules.py` y `test_parties.py` comprueban la lectura de los ficheros 02/03/05/09/10, la normalización y el catálogo con fixtures locales, sin red ni `refs/`.
- **Lexer y adaptador de sondeos**: `test_wikitext.py` y `test_wikipedia_polls.py` cubren tablas, `rowspan`/`colspan`, limpieza de plantillas, secciones por año, fechas, firmas y tolerancia a valores raros. Incluyen una revisión real recortada como fixture.
- **Loaders**: `test_polls_load.py`, `test_party_reload.py`, `test_polls_model.py` y `test_web_role.py` ejercitan contra la base: reemplazo de sondeos, guard de revisión, recarga de elecciones, resolución de partidos y permisos del rol.
- **Gold**: `test_gold.py` comprueba tipos y columnas contra `models.py`, grano y niveles de `result_by_area`, derivación de votantes, índices, refresco normal y concurrente, rendimiento del contrato (< 50 ms), ausencia de drift y que las páginas del ERD y el contrato estén al día.
- **Ejecución real**: `test_polls_run.py` valida el snapshot real cargado, la aritmética de completitud y los documentos de cotejo.
- **Documentación como contrato**: varios tests leen `README.md`, `.agents/*.md`, `docs/db/gold.md` y `schema.drawio` y fallan si desaparece una sección, un enlace o una página del ERD. La documentación no es decorativa: es parte de la suite.

Nunca se prueba contra red: `fetch-polls` usa un `opener` inyectable y hay tests que verifican que no se llama a `urlopen` real. Los módulos puros (lexer, adaptador) tienen tests que comprueban que solo importan la stdlib y no hacen I/O.

## Web: node --test

La web usa el runner nativo de Node (`node --test`, Node ≥ 24) con imports relativos y extensión `.ts`; no hay framework de tests. Se divide en:

- **Herméticos**: `structure.test.ts` (scripts, dependencias aprobadas, App Router, frontera BFF, límites de SQL/`pg`), `bff.test.ts` (validación de parámetros, `GET`, `force-dynamic`, `no-store`, 400 sin base), `gold_contract.test.ts` (cada SQL es un único `SELECT` de lectura sobre relaciones del contrato, nunca `silver`/`bronze`), `logging.test.ts` (formato, canales, filtrado por `LOG_LEVEL`) y `docs.test.ts` (la documentación de la web sigue siendo la quickstart).
- **Live**: `gold_live.test.ts` ejecuta el servicio contra la base local y comprueba que la última elección y los resultados nacionales coinciden con lo esperado, y que los logs no filtran la URL de conexión. Se salta sin `DATABASE_URL` o si Postgres no responde.

El render de `.tsx` no se prueba con el runner nativo: se verifica con el smoke de `pnpm dev`.

## Drift y formato

- `alembic check` falla si los modelos y la base no coinciden; es una comprobación de CI y una regla de cierre.
- `ruff check` y `ruff format --check` cubren el ingestador; Alembic excluye las migraciones generadas del formateo.
- `alembic upgrade head` se ejecuta antes de `alembic check` en CI para partir de la base migrada.
- Los tests de `gold` también comprueban que la migración ejecuta el DDL de `gold.py` y que `alembic/env.py` excluye vistas y materializadas del autogenerate.

## El gate de cierre

<!-- openwiki: broken internal link [/openwiki/development/sdd-harness.md] link "/openwiki/development/sdd-harness.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`./init.sh` valida el arnés y la cola, y ejecuta las comprobaciones de `harness.config.json`: ruff, formato, pytest y `alembic check` son obligatorias; los tests y el lint de la web figuran como no obligatorios. El workflow de CI del ingestador repite la parte Python con Postgres de servicio. Una feature no se declara `done` sin este gate en verde. El proceso que rodea al gate está en [el arnés SDD](/openwiki/development/sdd-harness.md).
