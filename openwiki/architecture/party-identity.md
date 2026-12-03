---
type: concept
title: Identidad de partido y catálogo curado
description: Cómo las etiquetas de partido de los ficheros electorales y de la página de sondeos se resuelven a filas estables de `silver.party` mediante normalización, un catálogo TOML curado y un resolver compartido.
tags: [parties, catalog, identity, slugs, colors, normalization]
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-56fe8bc3679953eb9c51dfbb
    resource: repo://ingestor/src/ingestor/data/party_catalog.toml
  - id: openwiki-source-2492afd54c2dcb36bbd2f310
    resource: repo://ingestor/src/ingestor/elections/loaders/silver.py
  - id: openwiki-source-f00635e4fc320fd0e47634b8
    resource: repo://ingestor/src/ingestor/gold.py
  - id: openwiki-source-a973bfb4431badb0d16c92ae
    resource: repo://ingestor/src/ingestor/models.py
  - id: openwiki-source-f35d528e05ed469efe3a57b6
    resource: repo://ingestor/src/ingestor/parties.py
  - id: openwiki-source-847035936fe32fba4469dbf7
    resource: repo://ingestor/src/ingestor/polls/adapters/wikipedia_polls.py
  - id: openwiki-source-eef21bebd5086e663d791410
    resource: repo://ingestor/src/ingestor/polls/loaders/silver.py
  - id: openwiki-source-1ddcf87deadae670da72b991
    resource: repo://web/app/page.tsx
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---

# Identidad de partido y catálogo curado

Los dos dominios de ingesta publican los partidos con etiquetas distintas: el `03` de infoelectoral usa siglas y denominaciones oficiales, y la página de sondeos de Wikipedia usa encabezados de columna con enlaces y alias. Para que ambos acaben en la misma fila de `silver.party`, existe un único módulo compartido, `ingestor/src/ingestor/parties.py`, que aplica siempre la misma cascada de resolución.

## Normalización

Dos funciones sostienen la identidad:

- `normalize(label)` pliega el texto con NFKD, elimina diacríticos y deja solo caracteres alfanuméricos en mayúsculas. Variantes tipográficas como `P.P.`/`PP` o `C's`/`Cs` colapsan solas.
- `slugify(value)` produce un slug ASCII en minúsculas con guiones, que es la clave estable que se guarda en `silver.party.slug` (máximo 60 caracteres, como la columna).

## El catálogo

`ingestor/src/ingestor/data/party_catalog.toml` es la fuente curada de marcas: cada `[parties.<slug>]` declara un `name` literal, alias opcionales y un `color` opcional en formato `#rrggbb`. El cargador valida el fichero y falla si falta un nombre, si un alias queda vacío tras normalizar, si dos fichas reclaman la misma clave normalizada o si un color no es hex de seis dígitos.

El catálogo codifica decisiones de curación revisables: las variantes de puntuación se fusionan por normalización, las grafías distintas de una misma marca exigen alias explícito, y las coaliciones con nombre propio permanecen separadas. También es donde se fijan los colores de marca que usarán las vistas `gold` y la web.

## Cascada de resolución

`PartyResolver.resolve(label, code=...)` prueba, en este orden:

1. **Catálogo**: si la etiqueta coincide (por nombre, slug o alias) con una ficha, devuelve la fila con ese slug, la crea si no existía y **materializa el color curado incluso sobre una fila ya existente**. Una ficha sin color deja la fila como esté.
2. **Nombre existente**: si no hay ficha, busca filas cuyo nombre normalizado coincida; prefiere la del slug canónico y, si no, la de menor `id`.
3. **Alta nueva**: crea una fila con la etiqueta literal, emite un warning y busca un slug libre (`base`, `base-<code>` o `base-2`, `base-3`…), recortando la base para no pasar de 60 caracteres.

El resolver no añade filas a la sesión: el llamador hace `session.add` y `flush`. Internamente indexa las filas creadas, así que resolver la misma etiqueta dos veces en una carga devuelve una sola fila.

## Uso desde cada dominio

- **Elecciones**: cada candidatura del `03` se agrupa por su **cabecera nacional** y se resuelve con la sigla de esa cabecera. Varias candidaturas provinciales de una misma marca comparten, por tanto, una sola fila de `party`.
- **Sondeos**: el adaptador de Wikipedia traduce cada columna de partido a su slug de catálogo cuando la etiqueta está curada; si no, deja la etiqueta literal y el loader la resuelve por la cascada.

La consecuencia operativa es que **el catálogo manda**: añadir una marca, un alias o un color es editar el TOML y recargar, no tocar código. Las etiquetas no curadas siguen entrando, pero con warning y un slug generado, y quedan listadas en los logs de la carga para poder curarlas después. El color resuelto viaja a `gold.party_color` y la web aplica un gris por defecto cuando es `NULL`.
