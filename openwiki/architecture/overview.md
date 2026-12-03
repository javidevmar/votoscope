---
type: concept
title: Arquitectura general y flujo de datos
description: Votoscope en dos piezas —ingestador Python y web Next.js— alrededor de un pipeline medallón bronce→plata→oro sobre PostgreSQL, con fronteras estrictas de escritura y lectura.
tags: [architecture, medallion, postgresql, nextjs, data-flow]
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-94a6cbfd9de75a2788f70bb9
    resource: repo://.agents/architecture.md
  - id: openwiki-source-38b9f98d701dde49423f70df
    resource: repo://docs/db/gold.md
  - id: openwiki-source-49d031f76efa63ad2eda72ae
    resource: repo://ingestor/src/ingestor/bronze.py
  - id: openwiki-source-06c6aed62c0a9d3698b19d03
    resource: repo://ingestor/src/ingestor/cli.py
  - id: openwiki-source-f00635e4fc320fd0e47634b8
    resource: repo://ingestor/src/ingestor/gold.py
  - id: openwiki-source-630e253925be7463bfd7bdeb
    resource: repo://ingestor/src/ingestor/polls/fetch.py
  - id: openwiki-source-884a63f564bc6952a5b022f2
    resource: repo://ingestor/tests/conftest.py
  - id: openwiki-source-b501339a80121fd4d8be1202
    resource: repo://web/AGENTS.md
  - id: openwiki-source-1ddcf87deadae670da72b991
    resource: repo://web/app/page.tsx
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---

# Arquitectura general y flujo de datos

Votoscope agrega resultados electorales de España. El MVP cubre las elecciones generales al Congreso con el detalle de **mesa** —la unidad más fina publicada— y está pensado para crecer a Senado, procesos anteriores y elecciones autonómicas o municipales sin rehacer el esquema.

El sistema son dos aplicaciones y una base de datos:

- **`ingestor/` (Python)**: descarga o lee fuentes, normaliza y escribe PostgreSQL. Es el único componente que escribe y migra.
- **`web/` (Next.js, App Router)**: renderiza en servidor y lee exclusivamente las relaciones `gold` a través de un BFF. Nunca escribe ni migra.
- **PostgreSQL 18**: almacena tres esquemas con responsabilidades distintas (`bronze`, `silver`, `gold`).

## El pipeline medallón

```
data/raw/  →  bronze.ingestion  →  silver  →  gold  →  web/
```

| Capa | Qué guarda | Quién escribe |
| --- | --- | --- |
| Bronce | Los ficheros originales inmutables de `data/raw/` y una fila por fichero en `bronze.ingestion` (ruta, sha256, tamaño, fuente, estado) | Loaders de elecciones y sondeos |
| Plata | Tablas normalizadas en `silver`, sin agregados: geografía, elecciones, candidaturas, mesas, hechos y sondeos | Loaders, siempre por migración previa |
| Oro | Relaciones de solo lectura en `gold`: cuatro vistas materializadas de resultados y dos vistas de sondeos | Migraciones y `refresh-gold` |

La regla clave es que **los agregados y porcentajes solo existen en `gold`**; `silver` conserva los hechos y la web no recalcula nada. Un fichero corregido entra como fichero nuevo en bronce porque la identidad es su sha256; el bronce nunca se reescribe.

## De dónde salen los datos

La ingesta de elecciones no descarga nada: trabaja sobre los `.DAT` que haya en `data/raw/congreso/{código}/`. La excepción acotada son los sondeos de Wikipedia: `fetch-polls` resuelve la revisión actual por la API y guarda un snapshot de wikitexto en `data/raw/polls/wikipedia-en/2026-general/{revid}.wikitext`, porque la revisión fija forma parte del contrato del snapshot.

## La frontera de lectura

`gold` contiene dos tipos de relación con comportamientos distintos:

- Las cuatro de resultados (`election_summary`, `result_by_area`, `result_by_station`, `station_turnout`) son **vistas materializadas** con índices. Son instantáneas: los hechos nuevos no aparecen hasta que se refrescan, y entre refrescos la web puede servir datos obsoletos.
- Las dos de sondeos (`poll_flat`, `poll_trend`) son **vistas** normales y reflejan `silver` al instante.

El DDL vive únicamente en `ingestor/src/ingestor/gold.py`; la migración lo ejecuta y los tests crean las mismas relaciones en esquemas desechables, de modo que el SQL probado es el desplegado. La web consulta `gold` en servidor con el rol `votoscope_web`, que solo tiene `USAGE` y `SELECT` sobre ese esquema.

## Puntos de entrada

<!-- openwiki: broken internal link [/openwiki/architecture/election-ingestion.md] link "/openwiki/architecture/election-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/poll-ingestion.md] link "/openwiki/architecture/poll-ingestion.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
El CLI `ingestor` es el único entrypoint del backend. Registra los subcomandos (`load-geography`, `ingest`, `fetch-polls`, `ingest-polls`, `refresh-gold`), configura el logging y despacha inyectando la factoría de sesiones y los settings; cada subcomando vive en `commands/` y comparte el mismo manejo de `IngestError` (mensaje logueado, código de salida 1). Los detalles de cada flujo están en [ingesta de elecciones](/openwiki/architecture/election-ingestion.md) e [ingesta de sondeos](/openwiki/architecture/poll-ingestion.md).

<!-- openwiki: broken internal link [/openwiki/web/read-path.md] link "/openwiki/web/read-path.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
En la web, la portada es un Server Component `force-dynamic` que llama al servicio del BFF; no hay componentes cliente ni Server Actions que sirvan datos. El camino completo se describe en [la web y el BFF](/openwiki/web/read-path.md).

## Seams de extensión

- **Nuevo proceso electoral**: un módulo en `elections/adapters/` y una entrada en el registro; los parsers de longitud fija y el loader no cambian.
- **Nuevo dato para una pantalla**: una relación nueva en `gold` mediante migración, nunca SQL en la web.
- **Nueva fuente de sondeos**: un adaptador de fuente sobre el lexer genérico de wikitexto.
- **Nuevo formato de fichero**: un parser por fichero y su uso en el loader del dominio.
