---
type: "Referencia"
title: "Entorno, arranque y operación"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-65af301d7c122a13f2eccde2
    resource: repo://.agents/environment.md
  - id: openwiki-source-b57200dd5309fafcf9d2ebc4
    resource: repo://.github/workflows/ingestor.yml
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-92e2a6c9b0bd4f2498e62a89
    resource: repo://.github/workflows/polls-sync.yml
  - id: openwiki-source-b79fbbd921df689b4bbdc82f
    resource: repo://docker-compose.yml
  - id: openwiki-source-ee52c556bbc9e82811901d66
    resource: repo://harness.config.json
  - id: openwiki-source-242dbfa1533c8717bc11001f
    resource: repo://ingestor/.env.example
  - id: openwiki-source-331b449ddf6dccba20dda069
    resource: repo://ingestor/alembic/versions/9f3c2a1b7d40_web_readonly_role.py
  - id: openwiki-source-5d5809d3019b18e947783f3d
    resource: repo://ingestor/src/ingestor/settings.py
  - id: openwiki-source-59e71cf7486adf7c38537590
    resource: repo://init.sh
  - id: openwiki-source-23775c3de52f3ab95a13cb8b
    resource: repo://README.md
  - id: openwiki-source-510c67327e954146a4ec3082
    resource: repo://web/.env.example
  - id: openwiki-source-b501339a80121fd4d8be1202
    resource: repo://web/AGENTS.md
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Entorno, arranque y operación

## Requisitos

- Docker con Compose.
- `uv` y Python 3.12 o superior (lo gestiona uv).
- Node 24 o superior y pnpm 10.28 (el `packageManager` lo fija Corepack) para la web.

## Base de datos local

`docker-compose.yml` levanta **Postgres 18** en el puerto host **5434** —el 5432 de la máquina suele estar ocupado— con usuario, clave y base `votoscope`. El volumen `pgdata` se monta en `/var/lib/postgresql`, no en `/var/lib/postgresql/data`, porque Postgres 18 cambió el punto de montaje recomendado. El healthcheck usa `pg_isready`, así que `docker compose up -d --wait` solo devuelve cuando la base acepta conexiones.

```sh
docker compose up -d --wait
docker compose down -v   # parar y borrar los datos
```

## Puesta en marcha

```sh
# ingestador
cd ingestor
uv sync
uv run alembic upgrade head

# web
cd web
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3000
```

Orden operativo: migraciones primero, después `load-geography` (lee `refs/ine/`) y solo entonces `ingest` (lee `data/raw/`). Ninguna de esas fuentes se versiona; sin ellas la base arranca vacía y la portada muestra «Sin datos».

## Variables de entorno

| Variable | Dónde | Qué hace |
| --- | --- | --- |
| `DATABASE_URL` | `ingestor/.env` y `web/.env.local` | Conexión a PostgreSQL. El ingestador usa `postgresql+psycopg://…`; la web usa `postgresql://…` |
| `RAW_DIR` | ingestador | Raíz del bronce; por defecto `../data/raw` |
| `INE_DIR` | ingestador | CSV del gazetteer; por defecto `../refs/ine` |
| `LOG_LEVEL` | ambas | Nivel de logging; por defecto `INFO` (web: `info`) |

Los valores por defecto apuntan al Postgres de Docker en `localhost:5434`. `ingestor/.env` y `web/.env.local` están gitignored. La web **nunca** usa `NEXT_PUBLIC_DATABASE_URL`: la credencial se queda en el servidor.

## El rol de solo lectura

La migración del ingestador crea `votoscope_web` con `LOGIN`, sin atributos de administración, `USAGE` en `gold`, `SELECT` sobre sus tablas y privilegios por defecto para futuras vistas. No tiene acceso a `silver` ni `bronze`. La migración no fija contraseña; en local se asigna una vez:

```sh
docker compose exec db psql -U votoscope -d votoscope \
  -c "ALTER ROLE votoscope_web PASSWORD 'votoscope_web'"
```

En producción la contraseña se configura en el proveedor y se pasa como secreto al runtime de la web.

## Sincronización de sondeos

Mientras el destino sea el Postgres local, la sincronización cada 12 horas es una entrada de **crontab** que encadena fetch e ingesta:

```crontab
0 6,18 * * * cd /Users/javier/Developer/1poller/ingestor && { /opt/homebrew/bin/uv run ingestor fetch-polls && /opt/homebrew/bin/uv run ingestor ingest-polls; } >> /Users/javier/Developer/1poller/data/polls-sync.log 2>&1
```

Las rutas son absolutas a propósito: cron no hereda el `PATH` del shell y `uv run` necesita el directorio del proyecto. Sin novedades, el ciclo es una llamada ligera a la API y termina con 0; un fallo de red, de página o de base devuelve distinto de cero y queda en el log. El `&&` evita ingerir si falló el fetch. El workflow `polls-sync.yml` existe como esqueleto programado, pero sigue en placeholder hasta que haya entorno de despliegue.

## CI

`.github/workflows/ingestor.yml` se dispara con cambios en `ingestor/**` y levanta un servicio Postgres 18 en el puerto 5432. Ejecuta `uv sync --frozen`, `ruff check`, `ruff format --check`, `pytest`, `alembic upgrade head` y `alembic check`. La web no tiene workflow propio: sus tests y lint se ejecutan en local y `init.sh` los incluye cuando existe `web/node_modules`.

`.github/workflows/openwiki-update.yml` regenera esta wiki a diario (o a mano) con `openwiki code --update` y abre un PR desde `openwiki/update`; necesita `OPENAI_API_KEY` y, opcionalmente, claves de LangSmith. Es el mecanismo previsto para mantener las páginas al día tras cambios de código.

## Topología

| Pieza | Local (hoy) | Producción (entrega) |
| --- | --- | --- |
| Postgres | Docker en el puerto 5434 con datos reales | Postgres gestionado (Neon) |
| Ingestador | `uv run ingestor …` en la máquina; cron 2×/día para sondeos | Job programado de GitHub Actions con `DATABASE_URL` en secrets; elecciones y recargas a mano |
| Migraciones | `uv run alembic upgrade head` antes de ingerir | Igual, contra la base de producción antes de ingerir |
| Web | `next dev` contra el Postgres local | Vercel, leyendo `gold` con el rol de solo lectura |
| Secretos | `.env` y `.env.local` gitignored | `DATABASE_URL` en Vercel (solo servidor) y en GitHub secrets |

<!-- openwiki: broken internal link [/openwiki/operations/quality-gates.md] link "/openwiki/operations/quality-gates.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
No hay entorno de staging: el MVP se entrega con local y producción. El detalle de pruebas y del gate de cierre está en [pruebas y puertas de calidad](/openwiki/operations/quality-gates.md).
