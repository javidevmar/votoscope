---
type: "Referencia"
title: "Modelo de datos bronce y plata"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-14f535fa006fcb34bbc89fdf
    resource: repo://.agents/data-model.md
  - id: openwiki-source-2c86cc583f1ddc649bc3df14
    resource: repo://ingestor/AGENTS.md
  - id: openwiki-source-a1f526421712d611d50f6786
    resource: repo://ingestor/alembic/env.py
  - id: openwiki-source-f00635e4fc320fd0e47634b8
    resource: repo://ingestor/src/ingestor/gold.py
  - id: openwiki-source-a973bfb4431badb0d16c92ae
    resource: repo://ingestor/src/ingestor/models.py
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Modelo de datos bronce y plata

El modelo vive sincronizado en tres sitios y esa es una regla dura del repositorio: el ERD editable `docs/db/schema.drawio`, los modelos SQLAlchemy de `ingestor/src/ingestor/models.py` y las migraciones de `ingestor/alembic/versions/`. Las migraciones son la fuente de verdad de la base de datos; nunca se escribe DDL a mano ni se edita una migración ya aplicada —se crea otra—.

Los nombres de tablas y columnas están en inglés. Las claves primarias son naturales cuando el código es único y estable (`autonomous_community.ine_code`, `province.ine_code`) y sustitutas (`id`) en el resto, con los códigos naturales aparte y protegidos por `UNIQUE`.

## Bronce

`bronze.ingestion` tiene una fila por fichero fuente jamás repetido: ruta relativa a `data/raw/`, `sha256` único, tamaño, fuente, estado (`registered` → `processed` | `failed`) y fecha de creación. El sha256 es la identidad: un fichero corregido es un registro nuevo, no una actualización.

## Geografía

- `silver.autonomous_community`: PK `ine_code` de dos dígitos y nombre.
- `silver.province`: PK `ine_code`, nombre y FK a su CCAA. La provincia es la circunscripción del Congreso.
- `silver.municipality`: PK sustituta, `ine_code` único de cinco dígitos (provincia + municipio), FK a provincia y `name` **nullable**. El nombre puede faltar porque los municipios extintos no siempre están en el gazetteer actual ni en el fichero 05 de su elección.

CERA —el voto de los españoles en el exterior— se modela como un pseudo-municipio por provincia con código `<provincia>999`. Solo se ingiere su nivel provincial; los totales de CCAA y nación son sumas, no hechos.

## Elecciones y candidaturas

- `silver.election`: tipo (`congress`, `senate`, `regional`, `municipal`, `european`), fecha, nombre opcional y ámbito. Las nacionales no tienen ámbito; las autonómicas llevan CCAA y las municipales, municipio. Un `CHECK` impide rellenar ambos ámbitos y el `UNIQUE` usa `NULLS NOT DISTINCT` para que una elección nacional no se duplique.
<!-- openwiki: broken internal link [/openwiki/architecture/party-identity.md] link "/openwiki/architecture/party-identity.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- `silver.party`: identidad acumulada de la marca —nombre, `slug` único y `color` hex opcional—; su resolución se explica en [identidad de partido](/openwiki/architecture/party-identity.md).
- `silver.party_election`: la **candidatura** que una marca presenta en una elección concreta, con su código de fuente, siglas y denominación. Una marca puede tener varias candidaturas en la misma elección (ramas nacionales), por eso la PK es sustituta y el `UNIQUE` es `(election_id, code)`. Los votos apuntan a la candidatura, no al partido.

## Mesas y hechos

- `silver.polling_station`: mesa agnóstica a la elección, con FK al municipio y `UNIQUE (municipality_id, district, section, code)`. Las pseudo-mesas CERA cuelgan del municipio CERA.
- `silver.turnout`: censo, votos blancos y nulos por mesa y elección, con `UNIQUE (polling_station_id, election_id)`. No guarda votantes: se derivan.
- `silver.vote`: votos de una candidatura en una mesa, con `UNIQUE (polling_station_id, party_election_id)`.

La invariante central de los hechos es que **los votantes no se almacenan**: `votantes = sum(vote.votes) + blank_votes + null_votes`. Cualquier agregado o porcentaje se calcula en `gold`, nunca en `silver`.

## Sondeos

- `silver.pollster`: firma encuestadora con `slug` único.
- `silver.poll`: sondeo del snapshot con encuestadora, `source` (cabecera literal), `media` y `reestimator` opcionales, `election_type` obligatorio, `election_id` nullable, fechas de campo, muestra, participación (con `CHECK` 0–100) y `revision_id` de la revisión de Wikipedia.
- `silver.poll_result`: porcentaje y proyección de escaños (`seats_min`–`seats_max`) por partido, con `UNIQUE (poll_id, party_id)` y `CHECK` de porcentaje 0–100.

`election_id` es nullable a propósito: la fuente publica sondeos para procesos que aún no tienen elección cargada; el pase de resolución los enlaza cuando aparece la elección posterior adecuada.

## Relaciones gold en el metadata

<!-- openwiki: broken internal link [/openwiki/data/gold-contract.md] link "/openwiki/data/gold-contract.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Las seis relaciones de `gold` se declaran como `Table` de Core con `info={"matview": True}` o `info={"view": True}`, sin PK ni FK, para que el metadata documente sus columnas. `alembic/env.py` las excluye del autogenerate: no son tablas y las crea la migración desde `gold.py`. Su contrato está en [la capa gold](/openwiki/data/gold-contract.md).

## Migraciones

La historia encadena la creación inicial del esquema, el `municipality.name` nullable, el esquema `gold` y sus vistas, el rol `votoscope_web`, las columnas `poll.media`/`poll.reestimator` y la conversión de las cuatro vistas de resultados a materializadas con índices y permisos. `alembic/env.py` toma la URL de `settings.py` —no de `alembic.ini`—, activa `include_schemas` y compara tipos.

El flujo obligatorio para un cambio de modelo es: editar `models.py`, generar la migración con `alembic revision --autogenerate`, revisar y añadir a mano los `CREATE SCHEMA IF NOT EXISTS` que autogenerate no produce, aplicar, comprobar con `alembic check` que no hay drift y reflejar el cambio en el ERD.
