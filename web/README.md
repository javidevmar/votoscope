# Votoscope — web

Frontend del agregador de resultados electorales de España. Next.js (App Router, TypeScript) que lee las vistas `gold` en servidor a través de un BFF en `app/api/`. El contrato de datos está en [`../docs/db/gold.md`](../docs/db/gold.md) y las reglas para agentes en [`AGENTS.md`](AGENTS.md).

## Requisitos

- Node **≥ 24** (el runner de tests usa el *type stripping* nativo de TypeScript).
- pnpm **10.28** (el `packageManager` del `package.json` lo fija con Corepack: `corepack enable`).
- El Postgres local del repo (`docker compose up -d --wait`) con las migraciones aplicadas (`cd ingestor && uv run alembic upgrade head`).

## Instalación y entorno

```bash
cd web
pnpm install
cp .env.example .env.local
```

`.env.local` (gitignored) necesita:

- `DATABASE_URL` con el rol de solo lectura `votoscope_web`, por defecto `postgresql://votoscope_web:votoscope_web@localhost:5434/votoscope`.
- `LOG_LEVEL` (`debug`/`info`/`warn`/`error`; por defecto `info`).

La contraseña del rol no está en la migración: se fija por entorno. En local, una vez:

```bash
docker compose exec db psql -U votoscope -d votoscope \
  -c "ALTER ROLE votoscope_web PASSWORD 'votoscope_web'"
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | servidor de desarrollo en <http://localhost:3000> |
| `pnpm build` | build de producción (no necesita base: la portada es `force-dynamic`) |
| `pnpm start` | sirve el build |
| `pnpm lint` | ESLint (`eslint-config-next`) |
| `pnpm test` | tests con `node --test` (carga `.env.local` si existe) |

## Estructura

```
app/
├── api/                    # BFF: única frontera de datos
│   ├── _lib/               # db.ts, gold.ts (SQL de gold.*), params.ts, elections.ts, territory.ts
│   └── gold/               # latest-election, national-results y elections (índice, detalle, series y territory)
├── elecciones/
│   ├── page.tsx            # índice /elecciones
│   ├── [id]/page.tsx       # ficha /elecciones/[id] (nacional + listado de CCAA)
│   ├── [id]/ccaa/[code]/page.tsx       # ficha /elecciones/[id]/ccaa/[code]
│   └── [id]/provincia/[code]/page.tsx  # ficha /elecciones/[id]/provincia/[code]
├── layout.tsx · page.tsx · not-found.tsx · globals.css
components/                 # app-shell, site-nav, scope-header, scope-summary-card, seat-chart, results-table, election-scope-view, territory-list, ui/
lib/                        # format.ts, dto.ts, hemicycle.ts, territory.ts, logging.ts y utils.ts
tests/                      # *.test.ts con node --test
```

- **Rutas**: `/` (portada), `/elecciones` (todas las elecciones por fecha descendente), `/elecciones/[id]` (ficha nacional: resumen con 8 métricas de participación/votos, hemiciclo de círculos, tabla y listado enlazado de CCAA), `/elecciones/[id]/ccaa/[code]` (ficha de la CCAA con donut completo limpio, breadcrumbs, tabla y «Provincias de …» enlazadas) y `/elecciones/[id]/provincia/[code]` (ficha provincial con breadcrumb completo y enlace de vuelta a su CCAA). Las tres fichas devuelven `404` si el `id` o el código INE son inválidos o no existen.
- **BFF**: toda consulta a PostgreSQL o a servicios externos vive en `app/api/`; las páginas y componentes no importan `pg` ni contienen SQL. Las páginas (Server Components `force-dynamic`) importan los servicios de `app/api/_lib/gold.ts` y los ejecutan en servidor; el navegador solo puede llamar a `/api/*`. Endpoints `GET` con `Cache-Control: no-store`: `/api/gold/latest-election`, `/api/gold/national-results`, `/api/gold/elections`, `/api/gold/elections/[id]`, `/api/gold/elections/[id]/series` y `/api/gold/elections/[id]/territory` (detalle, series y territorio validan `id`, `method` y los códigos/nivel territoriales). El turnout territorial se agrega en servidor desde `gold.station_turnout` por `community_ine_code`/`province_ine_code` mediante `getCommunityTurnout`/`getProvinceTurnout`.
- **Rol `votoscope_web`**: solo lectura sobre `gold` (sin acceso a `silver`/`bronze`), creado por la migración del ingestador.
- **UI**: Tailwind CSS 4 + shadcn/ui (`components.json`, tokens de Stitch en `app/globals.css`, tipografía `Inter`) y gráficos con `recharts`/`react-is`. Para añadir componentes: `pnpm dlx shadcn@latest add <componente>`.

## Tests

- Herméticos (sin base): estructura y frontera del BFF, contrato del SQL, formato, hemiciclo, logging y documentación.
- Live: `tests/gold_live.test.ts` consulta la base local; se salta sin `DATABASE_URL` o si Postgres no responde.
- El render de las páginas se comprueba con `pnpm dev` (el runner nativo no transforma `.tsx`).
