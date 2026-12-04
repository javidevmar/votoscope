# Ejecución real y cotejo de los sondeos

- Feature 11 (`polls_run`) y actualización de la feature 20 (`poll_source_drift`),
  fecha 2026-11-07.
- Página: «Opinion polling for the 2026 Spanish general election» — revisión
  [1383194971](https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971)
  (2026-11-01).
- Snapshot de referencia: revisión fija `1383194971` en `bronze.poll_snapshot`
  (sha256 `75870f5b32c0a7eebb51d5f2e7cc65e6fb11c52fcfab6220376acca1b74015c5`);
  copia local opcional en
  `data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext` (674.932 bytes).
- La revisión actual de la página el 2026-11-07 es `1384277278`; el conteo de
  588 corresponde a la revisión fija `1383194971`, no a la actual.

> Desde la feature 21, `fetch-polls` escribe el wikitexto en
> `bronze.poll_snapshot` y la carga normal es `ingest-polls --from-bronze`. El
> `curl` + fichero local de esta sección reproduce la revisión fija sin mover el
> snapshot.

## Comandos

Ciclo normal (feature 21): `uv run ingestor fetch-polls` +
`uv run ingestor ingest-polls --from-bronze`.

`fetch-polls` resolvería la revisión actual (`1384277278`, 2026-11-07); para no
desplazar el snapshot de referencia no se descarga y se usa el `oldid` fijo.

```sh
cd ingestor
uv run ingestor fetch-polls   # resuelve la revisión actual: 1384277278 (2026-11-07)
# snapshot de referencia fijo (oldid=1383194971), mismo User-Agent que fetch.py:
curl -A 'votoscope-ingestor/0.1 (https://github.com/javidevmar/votoscope)' \
  'https://en.wikipedia.org/w/index.php?oldid=1383194971&action=raw' \
  -o ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext
uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext
```

Salida relevante de `ingest-polls` (exit 0):

```text
WARNING ... Sondaxe/La Voz de Galicia: percentages add up to 103.5 (limit 100.5)
WARNING ... NC Report/La Razón: percentages add up to 102.3 (limit 100.5)
WARNING ... IMOP/El Confidencial: percentages add up to 103.9 (limit 100.5)
INFO ingestor.polls.loaders.polls .../1383194971.wikitext: processed revision 1383194971 (588 polls)
```

## Completitud

Método: declaradas = filas `|-` de cada tabla por año (incluye las dos filas de
`cabecera`); cargadas = `silver.poll` con `revision_id = 1383194971`; las filas
saltadas se clasifican por diseño: cabeceras (`!`), `separadora` (fila vacía o
celdas de texto vacío con `colspan`) y filas de `resultado` de una elección
(`style="background:#EFEFEF"`).

| Tabla (año) | Declaradas | Cargadas | Saltadas |
| --- | --- | --- | --- |
| 2026 (with Broad Front) | 16 | 13 | 2 cabeceras + 1 separadora (fila vacía) |
| 2026 (before Broad Front) | 160 | 158 | 2 cabeceras |
| 2025 | 180 | 178 | 2 cabeceras |
| 2024 | 171 | 168 | 2 cabeceras + 1 resultado (europeas 2024) |
| 2023 | 76 | 71 | 2 cabeceras + 2 separadoras + 1 resultado (generales 2023) |
| **Total** | **603** | **588** | **15** |

Aritmética: declaradas (603) = cargadas (588) + saltadas (15). Ninguna fila
declarada queda sin explicación. En `silver` hay 588 `poll` con
`revision_id = 1383194971`, 6.285 `poll_result` y 29 `pollster` (`pollster` y
`party` no se borran entre snapshots; solo se reemplazan `poll` y
`poll_result`).

Las 5 filas con `colspan="2"` de `2026 (with Broad Front)` cubren las columnas
`FA` y `FV`: el valor combinado se registra en las dos marcas (`fa` y `fv`), una
aproximación documentada. 3 de esas filas superan la suma de 100.5 y emiten el
warning esperado del loader (no aborta la carga).

Desglose por anualidad del trabajo de campo: 2023 = 71, 2024 = 168, 2025 = 178,
2026 = 171 (13 + 158 de las dos tablas de 2026).

## Método (reproducible)

```sql
-- cargadas del snapshot (588)
select count(*) from silver.poll where revision_id = 1383194971;
-- resultados (6.285)
select count(*) from silver.poll_result pr
  join silver.poll p on p.id = pr.poll_id where p.revision_id = 1383194971;
-- roles de la firma (490 con media, 54 con reestimator)
select count(*) from silver.poll where revision_id = 1383194971 and media is not null;
select count(*) from silver.poll where revision_id = 1383194971 and reestimator is not null;
-- snapshot de sondeos en bronce
select revision_id, page, status, sha256 from bronze.poll_snapshot;
-- ficheros de elecciones registrados en bronce
select count(*) from bronze.ingestion where source = 'wikipedia-en' and status = 'processed';
-- marcas nuevas y color curado
select p.slug, p.color from silver.party p
  join silver.poll_result pr on pr.party_id = p.id
  where p.slug in ('fa', 'fv') group by 1, 2;
-- desglose por anualidad (71/168/178/171)
select extract(year from fieldwork_end), count(*) from silver.poll
  where revision_id = 1383194971 group by 1 order by 1;
```

`revision_id` de procedencia: 1383194971. Enlace a la revisión usada:
`https://en.wikipedia.org/w/index.php?title=Opinion_polling_for_the_2026_Spanish_general_election&oldid=1383194971`.

## Fuera de alcance

- Columna `Lead` (derivable de los porcentajes; el adaptador la ignora).
- Tablas de secciones distintas de *Voting intention estimates* (*Voting
  preferences*, *Victory likelihood*, *Hypothetical scenarios* y subnacionales).
- El valor combinado de las celdas `colspan="2"` se repite en `FA` y `FV`; no se
  modela como coalición ni como un resultado conjunto (exigiría cambio de
  esquema y del contrato `gold`).
- Comentarios HTML (`<!-- … -->`) que la revisión añade en algunas celdas de
  escaños: el adaptador emite `unparseable seats` y deja el valor a nulo; no
  afectan al conteo de filas.

## Avisos observados

- `percentages add up to 103.5` (`Sondaxe/La Voz de Galicia`), `102.3`
  (`NC Report/La Razón`) y `103.9` (`IMOP/El Confidencial`): esperados al
  duplicar el valor combinado `FA`/`FV`; el loader solo avisa.
- `unparseable turnout: 66–67` — la participación de `Ipsos/La Vanguardia`
  (15–21 May 2025, muestra 2.000) no es numérica; se carga como `turnout` nulo.
- `unparseable seats` en 15 celdas con comentarios HTML de la revisión nueva;
  el porcentaje y los escaños conocidos se cargan igualmente.

## Cotejo

Muestra de 6 sondeos contra el wikitexto de la revisión (firma, fechas, % y
escaños); cada fila compara página → `silver` (el porcentaje se guarda con dos
decimales). Comprobados también muestra y participación cuando la página los
publica.

| Firma (source) | Fechas | Comprobación (página → silver) | Veredicto |
| --- | --- | --- | --- |
| Sondaxe/La Voz de Galicia | 26–28 Oct 2026 | PP 29,2 % / sin escaños → 29,20 / nulo; PSOE 26,9 % → 26,90; FA/FV 7,2 % (celda `colspan="2"`) → 7,20 en ambas; muestra 1.200; participación 77,2 | OK |
| EM-Analytics/Electomanía | 28–30 Oct 2026 | PP 31,5 % / 133 escaños → 31,50 / 133; PSOE 25,8 % / 108 → 25,80 / 108; FA 6,2 % / 12 y FV 1,4 % / 2 → 6,20 / 12 y 1,40 / 2 | OK |
| Sigma Dos/El Mundo | 22–29 Dec 2025 | PP 32,7 % / 141 escaños → 32,70 / 141; PSOE 26,5 % / 107 → 26,50 / 107 | OK |
| SocioMétrica/El Español | 26–30 Dec 2024 | PP 33,5 % / 146 escaños → 33,50 / 146; PSOE 28,3 % / 116 → 28,30 / 116 | OK |
| Ipsos/La Vanguardia | 15–21 May 2025 | PP 34,4 % / 145 escaños → 34,40 / 145; PSOE 30,4 % / 128 → 30,40 / 128 | OK |
| EM-Analytics/Electomanía | 24–25 Jul 2023 | PP 31,8 % / 129 escaños → 31,80 / 129; PSOE 33,0 % / 127 → 33,00 / 127 | OK |

Nota: la celda de participación `66–67` del sondeo de Ipsos degrada a nula
(warning del adaptador); el resto de valores de la fila se carga con normalidad.
La fila de 24–25 Jul 2023 es la más antigua del alcance y su trabajo de campo
arranca el 24-jul-2023, un día después de las generales.
