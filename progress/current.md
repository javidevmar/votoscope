# Sesión actual

- **Feature in progress:** 24 `web_election_territory` (`in_progress`; reviewer **APPROVED**, pendiente de revisión del usuario y commits)
- **Rama:** `feature/web-election-territory` (desde `main` `38d717a`)
- **Spec:** `specs/024_web_election_territory/` (`requirements.md`, `design.md`, `tasks.md`, 2 enmiendas aprobadas)
- **Inicio:** 2026-12-04
- **Agente:** leader + spec-author (Antigravity Gemini 4 Neon xhigh) + test-generator + implementer (DeepSeek V4.1 Flash) + reviewer

## Plan

Nada pendiente de implementación: T1–T9 `[x]`, reviewer `APPROVED` (`progress/review_web_election_territory.md`). Falta la revisión del usuario del working tree y, con su OK, los commits atómicos.

## Bitácora

- 2026-12-04 — T9 (puerta final): `pnpm test` 155/155, `pnpm lint` y `tsc --noEmit` exit 0, `pnpm build` verde con las tres fichas dinámicas, `./init.sh` exit 0. Smoke HTTP 15/15 contra `:3000` (elección 2023 = `13`): páginas 200, 7 rutas 404, BFF `200/200/400/404` con `no-store`; donut limpio (0 `<line>`, badge fuera del gráfico). SHAs de tests = contrato T7; T9 marcado `[x]`. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T8-enmienda (GREEN, docs R18): RED reproducido 155/152/3 (`docs.test.ts`) → GREEN 155/155 con `pnpm lint` exit 0; actualizados `docs/db/gold.md` (filas CCAA/provincial con `station_turnout` y sin `?ccaa`), `web/AGENTS.md` y `web/README.md`. `docs.test.ts` intacto (`37298dc0…`); sin tocar producción, `package.json` ni `git`. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T6-enmienda (GREEN): RED reproducido 155/138/17 (14 del ciclo + 3 de docs) → GREEN 152/155 con solo los 3 de `docs.test.ts` (T8); implementados `AreaTurnout`, `SQL_COMMUNITY_TURNOUT`/`SQL_PROVINCE_TURNOUT` (13 en `GOLD_SQL`) y sus servicios con `RangeError`, `buildTurnoutSummaryMetrics`, retirada de los helpers huérfanos del donut, limpieza del `variant="donut"` y uso del helper en las tres páginas con badge de participación. `pnpm lint` y `tsc --noEmit` exit 0; SHAs de tests intactos y HEAD `38d717a`. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T4-enmienda (GREEN): RED reproducido 152/149/3 (las dos páginas nuevas ausentes) y GREEN 152/152; creadas `app/elecciones/[id]/ccaa/[code]/page.tsx` y `app/elecciones/[id]/provincia/[code]/page.tsx` reutilizando `ElectionScopeView`, `TerritoryList`, `lib/territory.ts` y los servicios `_lib/gold.ts`. `pnpm lint` y `tsc --noEmit` exit 0; SHA de `structure.test.ts` intacto (`bc38fc15…`) y HEAD `38d717a`. Detalle en `progress/impl_web_election_territory.md`.
- 2026-12-04 — T2-enmienda (GREEN): RED reproducido 150/115/35; implementados `SeatChartMode` donut, helpers `DONUT_*`, selector/ángulo/guía donut, `lib/territory.ts` (enlaces independientes, breadcrumb y métricas reales), retirado `parseOptionalCommunityParam`, seis componentes compartidos, retirados los tres componentes antiguos y adaptadas portada y ficha nacional. `pnpm test` 150/150 y `pnpm lint` exit 0; `tsc --noEmit` falla solo por tipado del test (`hemicycle.test.ts:625`, TS7022) → `tests_requested`. SHAs de tests intactos. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T7 (puerta final): `pnpm test` 142/142, `pnpm lint`, `tsc --noEmit`, `pnpm build` y `./init.sh` en verde; smoke HTTP 9/9 URLs OK contra `:3000` (elección 2023 = `13`), SHAs de tests intactos. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T6 (GREEN) documentación: RED reproducido (142/139/3), actualizados `docs/db/gold.md`, `web/AGENTS.md` y `web/README.md`; SHAs de tests intactos. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — T2 (GREEN) primer slice `web_election_territory`: implementados DTOs, `lib/territory.ts`, validadores, SQL/servicios comunitarios, `_lib/territory.ts`, `territory/route.ts`, `TerritoryBreakdown` y montaje en la ficha. `pnpm test` 121/121 y `tsc` verdes; `pnpm lint` falla solo por `web/tests/bff.test.ts:899` (`const module`, regla `no-assign-module-variable`, propiedad del `test-generator`) → devuelto `tests_requested`. Detalle en `progress/impl_web_election_territory.md`.

- 2026-12-04 — Preparación de rama (`github-handler`, OK): remoto `origin` (`git@github.com:javidevmar/votoscope.git`), base `main` (protegida, sin `development`), épico `web-sections` (23 → 24 → 25 → 26). PR predecesor #27 (`feature/web-elections) MERGED 2026-12-04T17:28:16Z. Comandos: `git fetch origin --prune`; `git checkout main`; `git merge --ff-only origin/main` (`f73ed65` → `38d717a`); `git checkout -b feature/web-election-territory`. Working tree limpio antes y después; `./init.sh` verde antes de ramificar (381 pytest, 24 web tests, ruff, lint, alembic check).
- 2026-12-04 — Redactados `specs/024_web_election_territory/{requirements,design,tasks}.md` (R1–R18, T1–T7) y marcada la feature 24 como `spec_ready`.
- 2026-12-04 — **Spec aprobado por el usuario**; feature 24 a `in_progress`. Pantallas de Stitch descargadas a temporales (`/private/var/folders/…/votoscope_stitch/`; desktop/tablet/mobile idénticos por md5) y `design.md` actualizado con la referencia real (breadcrumb, proporción 5/7, sin KPIs ni `Dif. 2019`, móvil). Política de reparto de modelos registrada en `AGENTS.md` §8 y `.agents/specs.md`.
- 2026-12-04 — Pantallas de Stitch descargadas a temporales y `specs/024_web_election_territory/design.md` actualizado con la referencia real (`Generales · Comunidad de Madrid`, `Generales · Provincia de Madrid` y contexto `Alcorcón`).

- 2026-12-04 — Ciclo T1/T2 cerrado: generator RED (121 tests, 21 fail) → implementer GREEN 121/121 con SHAs de tests intactos; defecto de lint del generator (`const module` en `bff.test.ts:899`) corregido por el generator (`19c18bad…`). Verificado por el leader: `pnpm test` 121/121 y `pnpm lint` exit 0. Siguiente: ciclo T3/T4 (provincias, `?ccaa`, half-donut provincial).

- 2026-12-04 — Ciclo T3/T4 cerrado: RED 139/122/17 → GREEN 139/139, `pnpm lint` y `tsc --noEmit` exit 0, SHAs de tests intactos. Verificado por el leader. Siguiente: ciclo T5/T6 (tests de docs + `docs/db/gold.md`, `web/AGENTS.md`, `web/README.md`).

- 2026-12-04 — **Cambio de diseño del usuario (enmienda en curso)**: las fichas de CCAA y provincia pasan a **páginas independientes con breadcrumbs** (`/elecciones/[id]/ccaa/<código>` y `/elecciones/[id]/provincia/<código>`); la nacional deja de incrustar la ficha de CCAA y solo lista comunidades enlazadas. El **gráfico de escaños de CCAA y provincia pasa a donut completo**; el nacional conserva el hemiciclo de puntos (decisión del usuario). T7 en curso queda anulado y se repetirá tras la enmienda.
- 2026-12-04 — **Enmienda de spec redactada** (`specs/024_web_election_territory/{requirements,design,tasks}.md` y `acceptance` de feature 24 en `feature_list.json`): rutas independientes `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]` con `404` por código INE y breadcrumbs enlazados, ficha compartida (`ElectionScopeView`, `ScopeHeader`, `ScopeSummaryCard`, `SeatChart` `circles|donut`, `ResultsTable`, `TerritoryList`), donut completo `360°` con guía de mayoría en CCAA/provincia, y BFF/SQL conservados. Pendiente de aprobación humana antes de lanzar `test-generator` (T1 enmendado).

- 2026-12-04 — **Enmienda aprobada por el usuario**: páginas independientes `/elecciones/[id]/ccaa/[code]` y `/elecciones/[id]/provincia/[code]` con breadcrumbs, ficha compartida (`ElectionScopeView`, `ScopeHeader`, `ScopeSummaryCard`, `SeatChart`, `ResultsTable`, `TerritoryList`), donut 360° en CCAA/provincia y círculos en el nacional; `acceptance` de la 24 actualizado. T1–T7 reescritos y desmarcados; la implementación previa se adapta. Ciclo T1-enmienda (tests) lanzado.
- 2026-12-04 — **Segunda enmienda de spec redactada (métricas resumen + donut limpio)**: la tarjeta resumen de CCAA y provincia mostrará las mismas 8 métricas de participación/votos que la ficha nacional agregadas desde `gold.station_turnout` (`SQL_COMMUNITY_TURNOUT`/`SQL_PROVINCE_TURNOUT`, `getCommunityTurnout`/`getProvinceTurnout`) mediante el helper compartido `buildTurnoutSummaryMetrics` (fallback `"—"` sin filas); y `SeatChart` `variant="donut"` elimina la línea divisoria radial de mayoría y su etiqueta (conservando el badge «Mayoría absoluta» y la guía en `circles`), retirando `DONUT_VIEWBOX`/`computeDonutMajority*`. Integrado en el ciclo T5/T6 antes de docs (T7/T8) y puerta final (T9); `acceptance` de feature 24 actualizado. Pendiente de aprobación humana antes de lanzar `test-generator` (T5).

- 2026-12-04 — Ciclos T5/T6 (8 métricas compartidas desde `gold.station_turnout`, donut sin guía), T7/T8 (docs) y T9 (puerta final) cerrados. `./init.sh` verde: 155 tests web, 381 pytest, ruff, lint, alembic check. Smoke 15/15 (3 páginas + 404s + BFF). **Reviewer: APPROVED** (`progress/review_web_election_territory.md`; hallazgos no bloqueantes: separar la política de modelos en su propio commit, refrescar este «Próximo paso» — hecho).

## Próximo paso

- Pausa humana: el usuario revisa el working tree sin commitear. Con su OK: commits atómicos vía `github-handler`, feature 24 a `done` y resumen a `progress/history.md`. Push/PR solo si lo autoriza.
