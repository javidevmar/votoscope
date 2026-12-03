---
type: "Referencia"
title: "Votoscope: guía rápida"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-94a6cbfd9de75a2788f70bb9
    resource: repo://.agents/architecture.md
  - id: openwiki-source-14f535fa006fcb34bbc89fdf
    resource: repo://.agents/data-model.md
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-38b9f98d701dde49423f70df
    resource: repo://docs/db/gold.md
  - id: openwiki-source-ee52c556bbc9e82811901d66
    resource: repo://harness.config.json
  - id: openwiki-source-2c86cc583f1ddc649bc3df14
    resource: repo://ingestor/AGENTS.md
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-b501339a80121fd4d8be1202
    resource: repo://web/AGENTS.md
  - id: openwiki-source-52cc4c3bc39b1652ba919753
    resource: repo://web/README.md
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Votoscope: guía rápida

Votoscope es un agregador de resultados electorales de España. Convierte los ficheros oficiales del Ministerio del Interior en tablas normalizadas de PostgreSQL y los sirve con una web Next.js. El MVP cubre las generales al Congreso con detalle de mesa; el diseño admite Senado, procesos anteriores y elecciones autonómicas o municipales.

Hay dos aplicaciones:

- **`ingestor/` (Python + uv)**: pipeline bronce → plata → oro. Es el único que escribe y migra la base.
- **`web/` (Next.js + pnpm)**: lee `gold` en servidor a través de un BFF; nunca escribe.

## Arranque en cinco minutos

```sh
# 1. Base de datos (Postgres 18 en localhost:5434)
docker compose up -d --wait

# 2. Ingestador
cd ingestor
uv sync
uv run alembic upgrade head
uv run ingestor load-geography
uv run ingestor ingest ../data/raw/congreso    # si ya tienes los .DAT

# 3. Web
cd ../web
pnpm install
cp .env.example .env.local
pnpm dev        # http://localhost:3000
```

Antes de la primera ingesta hacen falta `refs/ine/` (gazetteer) y `data/raw/` con los ficheros descargados; ambos están gitignored. Para los sondeos: `uv run ingestor fetch-polls && uv run ingestor ingest-polls`.

## Según lo que quieras hacer

| Quiero… | Mira |
| --- | --- |
<!-- openwiki: broken internal link [/openwiki/architecture/overview.md] link "/openwiki/architecture/overview.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Entender la arquitectura y el flujo de datos | [Arquitectura general](/openwiki/architecture/overview.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/election-ingestion.md] link "/openwiki/architecture/election-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Cambiar o depurar la ingesta de elecciones | [Ingesta de elecciones](/openwiki/architecture/election-ingestion.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/poll-ingestion.md] link "/openwiki/architecture/poll-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Tocar el parser o la captura de sondeos | [Ingesta de sondeos](/openwiki/architecture/poll-ingestion.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/party-identity.md] link "/openwiki/architecture/party-identity.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Añadir una marca, alias o color de partido | [Identidad de partido](/openwiki/architecture/party-identity.md) |
<!-- openwiki: broken internal link [/openwiki/data/model.md] link "/openwiki/data/model.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Cambiar el esquema o una migración | [Modelo de datos](/openwiki/data/model.md) |
<!-- openwiki: broken internal link [/openwiki/data/gold-contract.md] link "/openwiki/data/gold-contract.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Añadir o cambiar una vista que consume la web | [Capa gold y contrato](/openwiki/data/gold-contract.md) |
<!-- openwiki: broken internal link [/openwiki/data/sources.md] link "/openwiki/data/sources.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Entender un fichero de fuente o una rareza histórica | [Fuentes externas](/openwiki/data/sources.md) |
<!-- openwiki: broken internal link [/openwiki/web/read-path.md] link "/openwiki/web/read-path.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Tocar la portada, el BFF o los Route Handlers | [Web y BFF](/openwiki/web/read-path.md) |
<!-- openwiki: broken internal link [/openwiki/operations/environment.md] link "/openwiki/operations/environment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Levantar el entorno, migrar o desplegar | [Entorno y operación](/openwiki/operations/environment.md) |
<!-- openwiki: broken internal link [/openwiki/operations/quality-gates.md] link "/openwiki/operations/quality-gates.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/development/sdd-harness.md] link "/openwiki/development/sdd-harness.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Saber qué pruebas hay y cómo se cierran las features | [Pruebas y calidad](/openwiki/operations/quality-gates.md) · [Arnés SDD](/openwiki/development/sdd-harness.md) |

## Comandos que se usan a diario

```sh
# ingestador (desde ingestor/)
uv run ingestor load-geography
uv run ingestor ingest <ruta> [--force]
uv run ingestor fetch-polls [--page <título>]
uv run ingestor ingest-polls [ruta] [--force]
uv run ingestor refresh-gold [--concurrently]
uv run pytest
uv run ruff check .

# web (desde web/)
pnpm dev · pnpm build · pnpm lint · pnpm test

# gate completo (desde la raíz)
./init.sh
```

## Reglas que conviene saber antes de tocar nada

- **Una feature a la vez**: la cola es `feature_list.json`; las que llevan `sdd: true` necesitan spec aprobado antes de código.
- **Modelo sincronizado**: ERD (`docs/db/schema.drawio`) ↔ `models.py` ↔ migración. Nunca DDL a mano.
- **`gold` es de solo lectura y la web no agrega**: los totales y porcentajes viven en las vistas.
- **Nada se commitea sin el OK del usuario**: el flujo para dos veces, una para aprobar el spec y otra para revisar el working tree.
- **Fuentes**: resultados de infoelectoral (Ministerio del Interior) y sondeos de Wikipedia en inglés bajo CC BY-SA, con la revisión enlazada en la atribución.

<!-- openwiki: broken internal link [/openwiki/operations/environment.md] link "/openwiki/operations/environment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
La documentación de contexto (`.agents/` y los `AGENTS.md`) es la constitución del proyecto. Esta wiki la resume y enlaza; si hay conflicto, mandan los docs y el código, y se corrigen juntos. Los detalles operativos están en [Entorno y operación](/openwiki/operations/environment.md).
