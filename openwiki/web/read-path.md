---
type: "Referencia"
title: "Web Next.js y BFF de solo lectura"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-331b449ddf6dccba20dda069
    resource: repo://ingestor/alembic/versions/9f3c2a1b7d40_web_readonly_role.py
  - id: openwiki-source-b501339a80121fd4d8be1202
    resource: repo://web/AGENTS.md
  - id: openwiki-source-5273e5e13c05ee564df797cc
    resource: repo://web/app/api/_lib/db.ts
  - id: openwiki-source-9c2cb3b8615e9c1c3f1d502b
    resource: repo://web/app/api/_lib/gold.ts
  - id: openwiki-source-2f428df8b9ef1fcc80a713c2
    resource: repo://web/app/api/_lib/params.ts
  - id: openwiki-source-1f2e012c2307938605a8e5ab
    resource: repo://web/app/api/gold/latest-election/route.ts
  - id: openwiki-source-170443c87e10e29ca095a9cc
    resource: repo://web/app/api/gold/national-results/route.ts
  - id: openwiki-source-1ddcf87deadae670da72b991
    resource: repo://web/app/page.tsx
  - id: openwiki-source-3117eb4bd313e545b4c11739
    resource: repo://web/lib/logging.ts
  - id: openwiki-source-52cc4c3bc39b1652ba919753
    resource: repo://web/README.md
  - id: openwiki-source-110fe0f7de6104cc97f2f82c
    resource: repo://web/tests/gold_live.test.ts
  - id: openwiki-source-9d46950176face28b3ba0cca
    resource: repo://web/tests/logging.test.ts
  - id: openwiki-source-78e920604242dcb202f91895
    resource: repo://web/tests/structure.test.ts
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Web Next.js y BFF de solo lectura

La web es un Next.js 16 con App Router y TypeScript. Todo el acceso a datos pasa por un **BFF obligatorio** en `web/app/api/`: las páginas y componentes no importan `pg` ni contienen SQL, y el navegador solo puede llamar a los Route Handlers `/api/*`. Las credenciales nunca salen del servidor.

## El camino de la portada

`app/page.tsx` es un Server Component con `export const dynamic = "force-dynamic"`:

1. Llama a `getLatestElection()` del servicio `app/api/_lib/gold.ts`.
2. Si no hay elecciones, renderiza el estado «Sin datos».
3. Si hay, llama a `getNationalResults(electionId)` y pinta tres tarjetas (censo, votantes, participación) y la lista de resultados nacionales.
4. El botón «Ver JSON» enlaza al Route Handler `/api/gold/national-results?electionId=…`.

Todo se renderiza en servidor. No hay componentes cliente ni Server Actions que sirvan datos, y el build no necesita base porque la página es dinámica. El layout raíz solo aporta metadatos, fuente y tokens de Tailwind/shadcn.

## El BFF

### Pool y consultas

`app/api/_lib/db.ts` crea el pool de `pg` de forma perezosa: importar el módulo no toca la base. `getPool()` exige `DATABASE_URL` y falla si falta; el pool se etiqueta como `votoscope-web`. `queryRows<T>()` ejecuta una consulta parametrizada, mide la duración y registra a nivel `debug` el SQL normalizado y el número de filas; en error, registra el mensaje y relanza. Nunca loguea la URL de conexión ni credenciales.

### SQL único

`app/api/_lib/gold.ts` es el único sitio del proyecto con SQL. Define dos constantes —`SQL_LATEST_ELECTION` y `SQL_NATIONAL_RESULTS`—, las expone congeladas en `GOLD_SQL` y envuelve el mapeo de filas:

- La última elección es `gold.election_summary` ordenada por `election_date desc` con `limit 1`.
- Los resultados nacionales son `gold.result_by_area` filtrados por `election_id = $1 and level = 'national'`, ordenados por votos.

El mapeo convierte a `number` los `bigint`/`numeric` que `pg` devuelve como cadenas, conserva los nulos y normaliza la fecha. Los tipos públicos son `ElectionSummary` y `NationalResult`. El SQL solo lee relaciones del contrato `gold`; si hiciera falta otro dato, se añade la vista en el ingestador, no se improvisa una consulta sobre `silver`.

### Route Handlers

Hay dos endpoints `GET`, ambos con `force-dynamic` y `Cache-Control: no-store`:

- `app/api/gold/latest-election/route.ts` devuelve `{ election }` o `500 { error: "internal" }`.
- `app/api/gold/national-results/route.ts` valida `electionId` con `parseElectionId` —entero positivo y seguro, solo dígitos—; un valor inválido devuelve `400 { error: "invalid_election_id" }` sin tocar la base. Un fallo interno devuelve `500 { error: "internal" }` y se loguea sin filtrar SQL, credenciales ni stack.

## Seguridad y rol

La web funciona con `votoscope_web`, creado por la migración del ingestador: `LOGIN` sin atributos de administración, `USAGE` en `gold`, `SELECT` en sus relaciones y privilegios por defecto para futuras vistas. No tiene acceso a `silver`/`bronze` ni permiso de escritura o `CREATE` en `gold`. La contraseña se configura por entorno; la migración no la fija.

La configuración vive en `web/.env.local` (gitignored): `DATABASE_URL` sin prefijo `NEXT_PUBLIC_` y `LOG_LEVEL`. Los tests de estructura verifican que ninguna página, componente o módulo de `lib/` contiene SQL, importa `pg`, define Server Actions o expone `NEXT_PUBLIC_DATABASE_URL`.

## Logging

`web/lib/logging.ts` no tiene dependencias: define niveles `debug`/`info`/`warn`/`error`, `parseLogLevel`, `createLogger(sink?)` y el logger de ámbito `votoscope-web`. El nivel se recalcula en cada llamada desde `LOG_LEVEL`; si falta o no es válido, usa `info`. El formato es fecha ISO, nivel y ámbito, y los canales son `console.log`/`warn`/`error`. Nunca se loguean secretos.

## Verificación

<!-- openwiki: broken internal link [/openwiki/operations/quality-gates.md] link "/openwiki/operations/quality-gates.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Los tests herméticos cubren la estructura, la frontera del BFF, el contrato del SQL, el logging y la documentación. `gold_live.test.ts` ejecuta el servicio real contra la base local cuando hay `DATABASE_URL` y comprueba que la última elección y los resultados nacionales coinciden, además de que el log de debug no contiene la URL ni la contraseña. El render `.tsx` se verifica con el smoke de `pnpm dev`. Detalle en [pruebas y puertas de calidad](/openwiki/operations/quality-gates.md).
