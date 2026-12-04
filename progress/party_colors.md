# Relleno de colores de partido (`silver.party` / `gold.result_by_area`)

Fecha: 2026-12-04 · Rama: `feature/web-elections` · Tarea de datos (sin cambios en código, tests ni specs).

## 1. Antes / Después

| Métrica | Antes | Después |
| --- | ---: | ---: |
| Filas totales en `silver.party` | 522 | 522 |
| Partidos con color asignado en `silver.party` | 26 | 458 |
| Partidos sin color (`NULL` o `''`) en `silver.party` | 496 | 64 |
| Partidos nacionales distintos en `gold.result_by_area` (`level='national'`) | 511 | 511 |
| Partidos nacionales con color en `gold.result_by_area` | 23 | 455 |
| Partidos nacionales sin color (`#94a3b8` fallback en UI) | 488 | 56 |
| Partidos sin resultados nacionales (permanecen `NULL`) | 8 | 8 |
| Colores aplicados en esta ejecución | — | **432** |

## 2. Cobertura por prioridad

| Prioridad | Criterio | Total | Coloreados | Pendientes sin fuente | Cobertura |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Con escaños en `gold.election_seat` | 51 | 51 | 0 | 100.0% |
| 2 | ≥ 0,5 % nacional en alguna elección (sin escaños) | 7 | 7 | 0 | 100.0% |
| 3 | Resto (< 0,5 % y sin escaños) | 430 | 374 | 56 | 87.0% |
| **Total nacional** | Todos los partidos con `level='national'` sin color previo | **488** | **432** | **56** | **88.5%** |

## 3. Política de coaliciones y casos especiales

- **Coaliciones de marcas existentes en `silver.party` (sin tocar los 26 colores previos)**:
  - `psoe-progr` (`PSOE-PROGR.`, 2000): `#e30713` (marca dominante `PSOE`).
  - `erc-catsi` (2015–2016), `erc-sobiran` (2019-04), `erc-sobiranistes` (2019-11), `esquerra` (2008–2011), `erpv`: `#ffb232` (marca dominante `ERC`, coincidente con `Module:Political_party/R` y Wikidata `Q150068`).
  - `podemos-iu-` (`Unidas Podemos`, 2019) y `podemos-iu-equo` (`Unidos Podemos`, 2016): `#6b2c91` (marca dominante `Podemos`). Las confluencias con identidad visual propia mantienen su color oficial de Wikipedia/Wikidata para diferenciarse en el hemiciclo y tabla (`en-comu`/`ecp`/`ecp-guanyem` `#ad275c`, `podemos-en`/`podemos-en-marea-anova-eu` `#1450ff`, `podemos-com` `#2aab8c`, `podemos-eu` `#5d2c75`).
  - `cc` (1993–2004), `cc-pnc` (2008), `cca-pnc` (2015–2019-04), `cc-nc-pnc` (2011), `cca-pnc-nc` (2019-11): `#f2c200` (marca dominante `Coalición Canaria`, consistente con `cca` en `silver.party`).
  - `iu` (1986–2008), `iu-lv` (`La Izquierda Plural`, 2011), `iu-upec` (`Unidad Popular`, 2015): `#732021` (color de `United Left (Spain)` en `Module:Political_party/U` y Wikidata `Q623740`, bien diferenciado del rojo PSOE).
  - `bng-nos` (2016): `#4d9de0` (marca dominante `BNG`); `nos` (2015): `#7cc4ea` (`Module:Political_party/W`).
  - `recortes-ce`, `recortes-cero-grupo-verde`, `recortes-cero-gv`: `#9e1b32` (marca dominante `RECORTES CERO`).
  - `ea-eue` (1993): `#77ac1c` (marca dominante `Eusko Alkartasuna`, coincidente con la tabla de resultados de 1993 en Wikipedia EN).
  - `ahora-canarias-pcpc` (2023): `#11865c` (marca dominante `Ahora Canarias`); `asturias-existe-ev` (2023): `#8a2908` (`España Vaciada`).
- **Colisiones históricas de siglas en `silver.party`** (asignado según la formación mayoritaria/con escaños):
  - `na` (`id=162`): `#2a52be` por `Navarra Suma` (2019, 206.697 votos y 4 escaños, `Plantilla:Color_político`), frente a `Nación Andaluza` (1996–2000, 6.767 votos).
  - `pc` (`id=143`): `#ff454f` por `Partido Carlista` (2000–2008, 6.107 votos), frente a `Partido Cantonalista` (1993, 1.300 votos).
  - `mas` (`id=352`): `#153d7b` por `Movimiento Aragonés Social` (2016–2019, 1.791 votos), frente a `Muerte al Sistema` (2011–2019-04, 1.151 votos).
  - `uc` (`id=95`): `#049456` por `Unión Centrista` / CDS (1996, 44.776 votos); `pnc` (`id=109`): `#495087` por `Partido Nacionalista Canario` (2004, 4.088 votos).

## 4. Identificación visual y verificación en Chrome headless

- **Antes**: recorrido completo de `/elecciones` y `/elecciones/1`..`/elecciones/13` con 3 instancias paralelas de Chrome headless (`--user-data-dir=/tmp/chrome-color-{1,2,3}`): `/elecciones` = 0 fallbacks; en las 13 elecciones se detectaron exactamente los **488** partidos únicos con color de fallback `#94a3b8` en tablas/leyendas (incluyendo todos los escaños de `Cs`, `AP-PDP-PL`, `IU`, `CIU`, `CDS`, `UPyD`, `PSOE-PROGR.`, `PODEMOS-IU-`, `ERC-*`, `CC*`, `HB`, `EA`, `EE`, `PAR`, `CHA`, `PRC`, `GBAI`, `FAC`, `¡TERUEL EXI`, etc.).
- **Después** (verificado en `gold.result_by_area` y navegación Chrome headless con capturas en `progress/party_colors/`):
  - `ap-pdp-pl` (`AP-PDP-PL`, id=5): `#3282a8` en `gold.result_by_area` (1 elecciones nacionales).
  - `cds` (`CDS`, id=9): `#049456` en `gold.result_by_area` (5 elecciones nacionales).
  - `ciu` (`CIU`, id=11): `#18307b` en `gold.result_by_area` (8 elecciones nacionales).
  - `cs` (`Cs`, id=287): `#eb6109` en `gold.result_by_area` (5 elecciones nacionales).
  - `iu` (`IU`, id=23): `#732021` en `gold.result_by_area` (7 elecciones nacionales).
  - `podemos-iu` (`PODEMOS-IU-`, id=454): `#6b2c91` en `gold.result_by_area` (2 elecciones nacionales).
  - `psoe-progr` (`PSOE-PROGR.`, id=207): `#e30713` en `gold.result_by_area` (1 elecciones nacionales).
  - `teruel-exi` (`¡TERUEL EXI`, id=481): `#037252` en `gold.result_by_area` (1 elecciones nacionales).
  - `upyd` (`UPyD`, id=330): `#e9008c` en `gold.result_by_area` (4 elecciones nacionales).
- **DOM tras refresco (`--dump-dom`)**:
  - `/elecciones/1` (1986-06-22): `gray_circles` (hemiciclo) = 0 (antes 160), filas de tabla en gris `#94a3b8` = 5 (antes 47). Captura: [`progress/party_colors/eleccion_1_1986.png`](progress/party_colors/eleccion_1_1986.png).
  - `/elecciones/2` (1989-10-29): `gray_circles` (hemiciclo) = 0 (antes 63), filas de tabla en gris `#94a3b8` = 12 (antes 57).
  - `/elecciones/3` (1993-06-06): `gray_circles` (hemiciclo) = 0 (antes 44), filas de tabla en gris `#94a3b8` = 19 (antes 76).
  - `/elecciones/4` (1996-03-03): `gray_circles` (hemiciclo) = 0 (antes 45), filas de tabla en gris `#94a3b8` = 10 (antes 61).
  - `/elecciones/5` (2000-03-12): `gray_circles` (hemiciclo) = 0 (antes 156), filas de tabla en gris `#94a3b8` = 7 (antes 91).
  - `/elecciones/6` (2004-03-14): `gray_circles` (hemiciclo) = 0 (antes 21), filas de tabla en gris `#94a3b8` = 4 (antes 89).
  - `/elecciones/7` (2008-03-09): `gray_circles` (hemiciclo) = 0 (antes 25), filas de tabla en gris `#94a3b8` = 5 (antes 89).
  - `/elecciones/8` (2011-11-20): `gray_circles` (hemiciclo) = 0 (antes 56), filas de tabla en gris `#94a3b8` = 0 (antes 55). Captura: [`progress/party_colors/eleccion_8_2011.png`](progress/party_colors/eleccion_8_2011.png).
  - `/elecciones/9` (2015-12-20): `gray_circles` (hemiciclo) = 0 (antes 87), filas de tabla en gris `#94a3b8` = 0 (antes 48).
  - `/elecciones/10` (2016-06-26): `gray_circles` (hemiciclo) = 0 (antes 121), filas de tabla en gris `#94a3b8` = 0 (antes 44).
  - `/elecciones/11` (2019-04-28): `gray_circles` (hemiciclo) = 0 (antes 129), filas de tabla en gris `#94a3b8` = 0 (antes 58).
  - `/elecciones/12` (2019-11-10): `gray_circles` (hemiciclo) = 0 (antes 67), filas de tabla en gris `#94a3b8` = 0 (antes 56). Captura: [`progress/party_colors/eleccion_12_2019_11.png`](progress/party_colors/eleccion_12_2019_11.png).
  - `/elecciones/13` (2023-07-23): `gray_circles` (hemiciclo) = 0 (antes 0), filas de tabla en gris `#94a3b8` = 1 (antes 38).
## 5. Tabla completa de colores aplicados

| Prioridad | Slug | Nombre | Hex | Fuente / URL | Elecciones |
| :---: | --- | --- | --- | --- | --- |
| P1 | `cs` | Cs | `#eb6109` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens (Spanish political party)) | 2008, 2015, 2016, 2019, 2019 |
| P1 | `iu` | IU | `#732021` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Left (Spain)) | 1986, 1989, 1993, 1996, 2000, 2004, 2008 |
| P1 | `ciu` | CIU | `#18307b` | https://en.wikipedia.org/wiki/Module:Political_party/C (Convergence and Union) | 1986, 1989, 1993, 1996, 2000, 2004, 2008, 2011 |
| P1 | `psoe-progr` | PSOE-PROGR. | `#e30713` | Coalición PSOE-Progresistas → marca dominante PSOE (silver.party #e30713; https://en.wikipedia.org/wiki/Module:Political_party/S) | 2000 |
| P1 | `podemos-iu` | PODEMOS-IU- | `#6b2c91` | Coalición Unidas Podemos → marca dominante Podemos (silver.party #6b2c91) | 2019, 2019 |
| P1 | `ap-pdp-pl` | AP-PDP-PL | `#3282a8` | https://en.wikipedia.org/wiki/Module:Political_party/P (People's Coalition (Spain)) | 1986 |
| P1 | `cds` | CDS | `#049456` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic and Social Centre (Spain)) | 1986, 1989, 1993, 2004, 2008 |
| P1 | `podemos-iu-equo` | PODEMOS-IU-EQUO | `#6b2c91` | Coalición Unidos Podemos → marca dominante Podemos (silver.party #6b2c91) | 2016 |
| P1 | `iu-lv` | IU-LV | `#732021` | Coalición IU-LV (La Izquierda Plural) → color de IU (https://en.wikipedia.org/wiki/Module:Political_party/U) | 2011 |
| P1 | `upyd` | UPyD | `#e9008c` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union, Progress and Democracy) | 2008, 2011, 2015, 2016 |
| P1 | `podemos-com` | PODEMOS-COM | `#2aab8c` | https://en.wikipedia.org/wiki/Module:Political_party/A (A la valenciana) | 2015, 2016 |
| P1 | `erc-catsi` | ERC-CATSI | `#ffb232` | Coalición ERC-CatSí → marca dominante ERC (silver.party #ffb232; https://en.wikipedia.org/wiki/Module:Political_party/R) | 2015, 2016 |
| P1 | `ecp-guanyem` | ECP-GUANYEM | `#ad275c` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Comú Podem) | 2019, 2019 |
| P1 | `erc-sobiran` | ERC-SOBIRAN | `#ffb232` | Coalición ERC-Sobiranistes → marca dominante ERC (silver.party #ffb232; https://en.wikipedia.org/wiki/Module:Political_party/R) | 2019 |
| P1 | `pa` | PA | `#005931` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Party) | 1986, 1989, 1993, 1996, 2000, 2004, 2011 |
| P1 | `en-comu` | EN COMÚ | `#ad275c` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Comú Podem) | 2015 |
| P1 | `iu-upec` | IU-UPeC | `#732021` | Coalición IU-UPeC (Unidad Popular) → color de IU (https://en.wikipedia.org/wiki/Module:Political_party/U) | 2015 |
| P1 | `cc` | CC | `#f2c200` | Coalición Canaria → marca CCa (silver.party #f2c200; https://en.wikipedia.org/wiki/Module:Political_party/C) | 1993, 1996, 2000, 2004 |
| P1 | `erc-sobiranistes` | ERC-SOBIRANISTES | `#ffb232` | Coalición ERC-Sobiranistes → marca dominante ERC (silver.party #ffb232; https://en.wikipedia.org/wiki/Module:Political_party/R) | 2019 |
| P1 | `ecp` | ECP | `#ad275c` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Comú Podem) | 2016 |
| P1 | `hb` | HB | `#633000` | https://en.wikipedia.org/wiki/Module:Political_party/H (Herri Batasuna) | 1986, 1989, 1993, 1996 |
| P1 | `dl` | DL | `#212765` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democracy and Freedom) | 2015 |
| P1 | `esquerra` | ESQUERRA | `#ffb232` | Esquerra Republicana → marca ERC (silver.party #ffb232; https://en.wikipedia.org/wiki/Module:Political_party/R) | 2008, 2011 |
| P1 | `ea` | EA | `#77ac1c` | https://en.wikipedia.org/wiki/Module:Political_party/E (Eusko Alkartasuna) | 1989, 1996, 2000, 2004, 2008 |
| P1 | `cdc` | CDC | `#232d7b` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Convergence of Catalonia) | 2016 |
| P1 | `uv` | UV | `#1f4473` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Union) | 1986, 1989, 1993, 1996, 2000 |
| P1 | `podemos-eu` | PODEMOS-EU- | `#5d2c75` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galicia en Común) | 2019, 2019 |
| P1 | `podemos-en` | PODEMOS-En | `#1450ff` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Marea) | 2015 |
| P1 | `par` | PAR | `#ffcc66` | https://en.wikipedia.org/wiki/Module:Political_party/A (Aragonese Party) | 1986, 1989, 1993, 2000, 2004, 2008, 2023 |
| P1 | `podemos-en-marea-anova-eu` | PODEMOS-EN MAREA-ANOVA-EU | `#1450ff` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Marea) | 2016 |
| P1 | `amaiur` | AMAIUR | `#087178` | https://en.wikipedia.org/wiki/Module:Political_party/A (Amaiur) | 2011 |
| P1 | `mas-pais-eq` | MÁS PAÍS-EQ | `#0fdec4` | https://en.wikipedia.org/wiki/Module:Political_party/M (Más País) | 2019 |
| P2 | `verdes` | VERDES | `#74b32a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Confederation of the Greens) | 1993, 2000, 2004, 2008, 2019 |
| P1 | `cca-pnc` | CCa-PNC | `#f2c200` | Coalición CCa-PNC → marca dominante Coalición Canaria (silver.party #f2c200) | 2015, 2016, 2019 |
| P2 | `lve` | LVE | `#9acd32` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Ecologist Greens (Spain)) | 1989, 1996, 2000, 2004, 2008 |
| P1 | `cha` | CHA | `#008a21` | https://en.wikipedia.org/wiki/Module:Political_party/C (Chunta Aragonesista) | 1993, 1996, 2000, 2004, 2008, 2019 |
| P3 | `pcpe` | PCPE | `#d1141a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Party of the Peoples of Spain) | 1989, 1993, 1996, 2000, 2004, 2008, 2011, 2015, 2016, 2019, 2019 |
| P2 | `muc` | MUC | `#b51818` | https://en.wikipedia.org/wiki/Module:Political_party/W (Workers' Party of Spain–Communist Unity) | 1986 |
| P2 | `ruiz-mateos` | RUIZ-MATEOS | `#28365d` | https://en.wikipedia.org/wiki/Module:Political_party/R (Ruiz-Mateos Group) | 1989 |
| P2 | `equo` | EQUO | `#8aba18` | https://en.wikipedia.org/wiki/Module:Political_party/E (Equo) | 2011 |
| P1 | `na` | NA | `#2a52be` | Navarra Suma (97% votos y 4 escaños; https://es.wikipedia.org/wiki/Plantilla:Color_pol%C3%ADtico) | 1996, 2000, 2019, 2019 |
| P1 | `ee` | EE | `#80df20` | https://en.wikipedia.org/wiki/Module:Political_party/E (Euskadiko Ezkerra) | 1986, 1989 |
| P2 | `prd` | PRD | `#d13c21` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Reformist Party) | 1986 |
| P3 | `pst` | PST | `#aa1153` | https://en.wikipedia.org/wiki/Module:Political_party/W (Workers' Socialist Party (Spain)) | 1986, 1989, 1993 |
| P1 | `prc` | PRC | `#c2ce0c` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Party of Cantabria) | 1993, 2011, 2019, 2019 |
| P1 | `mes-comprom` | MÉS COMPROM | `#da5c31` | https://en.wikipedia.org/wiki/Module:Political_party/M (Més Compromís) | 2019 |
| P1 | `cc-pnc` | CC-PNC | `#f2c200` | Coalición CC-PNC → marca dominante Coalición Canaria (silver.party #f2c200) | 2008 |
| P1 | `compromis-2` | COMPROMÍS 2 | `#ec8953` | https://en.wikipedia.org/wiki/Module:Political_party/C (Coalició Compromís) | 2019 |
| P2 | `lv-lv` | LV-LV | `#74b32a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Confederation of the Greens) | 1989 |
| P1 | `cc-nc-pnc` | CC-NC-PNC | `#f2c200` | Coalición CC-NC-PNC → marca dominante Coalición Canaria (silver.party #f2c200) | 2011 |
| P3 | `eb` | Eb | `#dddddd` | https://en.wikipedia.org/wiki/Module:Political_party/B (Blank Seats) | 2011, 2015, 2016, 2019, 2019 |
| P1 | `gbai` | GBAI | `#f75e42` | https://en.wikipedia.org/wiki/Module:Political_party/G (Geroa Bai) | 2011, 2015, 2016, 2019, 2019, 2023 |
| P1 | `cg` | CG | `#002c9c` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Coalition) | 1986, 1989, 2000, 2004 |
| P1 | `aic` | AIC | `#000088` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canarian Independent Groups) | 1986, 1989 |
| P1 | `ea-eue` | EA-EUE | `#77ac1c` | https://en.wikipedia.org/wiki/Module:Political_party/E (Eusko Alkartasuna) | 1993 |
| P1 | `compromis-q` | COMPROMÍS-Q | `#ec8953` | https://en.wikipedia.org/wiki/Module:Political_party/C (Coalició Compromís) | 2011 |
| P1 | `cca-pnc-nc` | CCa-PNC-NC | `#f2c200` | Coalición CCa-PNC-NC → marca dominante Coalición Canaria (silver.party #f2c200) | 2019 |
| P1 | `na-bai` | Na-Bai | `#e20a15` | Nafarroa Bai (https://es.wikipedia.org/wiki/Plantilla:Color_pol%C3%ADtico) | 2004, 2008 |
| P3 | `upv` | UPV | `#e9d552` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian People's Union) | 1986, 1989, 1993 |
| P1 | `ic-v` | IC-V | `#4e9e41` | https://en.wikipedia.org/wiki/Module:Political_party/I (Initiative for Catalonia Greens) | 2000 |
| P3 | `ph` | PH | `#ff753a` | https://en.wikipedia.org/wiki/Module:Political_party/H (Humanist Party (Spain)) | 1989, 1993, 1996, 2000, 2004, 2008, 2011, 2015, 2016, 2019, 2019, 2023 |
| P3 | `front-repub` | FRONT REPUB | `#eb2071` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republican Front (Catalonia)) | 2019 |
| P1 | `fac` | FAC | `#10286b` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturias Forum) | 2011 |
| P3 | `recortes-ce` | RECORTES CE | `#9e1b32` | Coalición Recortes Cero-GV → marca dominante Recortes Cero (silver.party #9e1b32) | 2015, 2019 |
| P3 | `gil` | GIL | `#009b31` | https://en.wikipedia.org/wiki/Module:Political_party/L (Liberal Independent Group) | 1993, 2000 |
| P3 | `pte-uc` | PTE-UC | `#b51818` | https://en.wikipedia.org/wiki/Module:Political_party/W (Workers' Party of Spain–Communist Unity) | 1989 |
| P3 | `lv-gv` | LV-GV | `#398420` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Greens–Green Group) | 1996, 2000, 2004, 2008, 2011 |
| P3 | `fe-jons` | FE-JONS | `#2b2927` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española de las JONS) | 1986, 1989, 1993 |
| P3 | `psg-eg` | PSG-EG | `#2aac24` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Socialist Party–Galician Left) | 1986, 1989 |
| P3 | `nos` | NÓS | `#7cc4ea` | https://en.wikipedia.org/wiki/Module:Political_party/W (We–Galician Candidacy) | 2015 |
| P3 | `ca` | CA | `#006633` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Coalition) | 1986, 2008 |
| P3 | `le` | LE | `#9acd32` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Ecologist Greens (Spain)) | 1993 |
| P3 | `unio-cat` | unio.cat | `#0053a1` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Union of Catalonia) | 2015 |
| P3 | `pxc` | PxC | `#444042` | https://en.wikipedia.org/wiki/Module:Political_party/P (Platform for Catalonia) | 2011, 2016 |
| P3 | `bloc-verds` | BLOC-VERDS | `#f76921` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Bloc) | 2000 |
| P3 | `uce` | UCE | `#ef2808` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Unification of Spain) | 1986, 1993, 2011 |
| P3 | `pcc` | PCC | `#b90c3a` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of the Communists of Catalonia) | 1986 |
| P3 | `arm-ade` | ARM-ADE | `#28365d` | https://en.wikipedia.org/wiki/Module:Political_party/R (Ruiz-Mateos Group) | 1993 |
| P3 | `cenb` | CENB | `#969696` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens for Blank Votes) | 2004, 2008 |
| P3 | `psm-ene` | PSM-ENE | `#ff6600` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist Party of Mallorca) | 1989, 1993, 1996 |
| P3 | `mas-pais` | MÁS PAÍS | `#0fdec4` | https://en.wikipedia.org/wiki/Module:Political_party/M (Más País) | 2019 |
| P3 | `recortes-cero-grupo-verde` | RECORTES CERO-GRUPO VERDE | `#9e1b32` | Coalición Recortes Cero-Grupo Verde → marca dominante Recortes Cero (silver.party #9e1b32) | 2016 |
| P3 | `posi` | POSI | `#bc021c` | https://en.wikipedia.org/wiki/Module:Political_party/I (Internationalist Socialist Workers' Party) | 1986, 2000, 2004, 2008, 2011 |
| P3 | `verde` | VERDE | `#37820c` | https://en.wikipedia.org/wiki/Module:Political_party/V (VERDE) | 1986, 1989 |
| P3 | `uc` | UC | `#049456` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic and Social Centre (Spain)) | 1993, 1996 |
| P3 | `pcte` | PCTE | `#cd0711` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Party of the Workers of Spain) | 2019, 2019, 2023 |
| P3 | `bng-nos` | BNG-NÓS | `#4d9de0` | Coalición BNG-Nós → marca dominante BNG (silver.party #4d9de0) | 2016 |
| P3 | `lv` | LV | `#74b32a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Confederation of the Greens) | 1986, 1996, 2004 |
| P3 | `pap` | PAP | `#4dca8b` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Progress Party) | 1993 |
| P3 | `ev-ae` | EV-AE | `#36a119` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Greens–The Ecologist Alternative) | 2004, 2008 |
| P3 | `lv-cm` | LV-CM | `#3eb034` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Greens of the Community of Madrid) | 2000, 2004 |
| P3 | `bloc-ev` | BLOC-EV | `#f76921` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Bloc) | 2004 |
| P3 | `psm-en-eu-ev-er` | PSM-EN,EU,EV,ER | `#ff9933` | https://en.wikipedia.org/wiki/Module:Political_party/P (Progressives for the Balearic Islands) | 2004 |
| P3 | `pas` | PAS | `#196c5b` | https://en.wikipedia.org/wiki/Module:Political_party/P (Partíu Asturianista) | 1989, 1993, 1996, 2000, 2004 |
| P3 | `aralar-zutik` | ARALAR-ZUTIK | `#bd0000` | https://en.wikipedia.org/wiki/Module:Political_party/A (Aralar (Basque political party)) | 2004 |
| P3 | `tc-pnc` | TC-PNC | `#7a76b4` | https://en.wikipedia.org/wiki/Module:Political_party/C (Commoners' Land) | 1993, 1996, 2000, 2004 |
| P3 | `nc-ccn` | NC-CCN | `#f6a800` | Coalición NC-CCN → marca dominante Nueva Canarias (silver.party #f6a800) | 2008 |
| P3 | `ac-inc` | AC-INC | `#c62821` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canarian Assembly) | 1986 |
| P3 | `nca` | NCa | `#f6a800` | Nueva Canarias (silver.party nc-bc #f6a800; https://en.wikipedia.org/wiki/Module:Political_party/N) | 2019 |
| P3 | `eu` | EU | `#085500` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Extremadura) | 1986, 1993, 2000, 2004 |
| P3 | `recortes-cero-gv` | RECORTES CERO-GV | `#9e1b32` | Coalición Recortes Cero-GV → marca dominante Recortes Cero (silver.party #9e1b32) | 2019 |
| P3 | `fe-de-las-jons` | FE de las JONS | `#2b2927` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española de las JONS) | 2004, 2008, 2011, 2023 |
| P3 | `mes` | MÉS | `#d8de40` | https://en.wikipedia.org/wiki/Module:Political_party/M (Més per Mallorca) | 2015 |
| P3 | `dn` | DN | `#183463` | https://en.wikipedia.org/wiki/Module:Political_party/N (National Democracy (Spain)) | 2004, 2008, 2011, 2015 |
| P3 | `cdn` | CDN | `#9d3e4d` | https://en.wikipedia.org/wiki/Module:Political_party/C (Convergence of Democrats of Navarre) | 1996, 2000, 2004 |
| P3 | `psm-en` | PSM-EN | `#ff6600` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist Party of Mallorca) | 1986, 2000 |
| P3 | `pact` | PACT | `#007776` | https://en.wikipedia.org/wiki/Module:Political_party/A (Actúa) | 2019 |
| P3 | `aralar` | aralar | `#bd0000` | https://en.wikipedia.org/wiki/Module:Political_party/A (Aralar (Basque political party)) | 2008 |
| P3 | `bloc-idpv-ev-ee` | BLOC-IDPV-EV-EE | `#f76921` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Bloc) | 2008 |
| P3 | `av` | AV | `#009966` | https://en.wikipedia.org/wiki/Module:Political_party/G (Green Alternative–Ecologist Movement of Catalonia) | 1986 |
| P3 | `pfyv` | PFyV | `#333366` | https://en.wikipedia.org/wiki/Module:Political_party/F (Family and Life Party) | 2004, 2008, 2011, 2015, 2016 |
| P3 | `pln` | PLN | `#a5a608` | https://en.wikipedia.org/wiki/Module:Political_party/N (Natural Law Party (Spain)) | 1993, 2000 |
| P3 | `upr` | UPR | `#cd5c5c` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Party of Spain (Marxist–Leninist) (historical)) | 1986 |
| P3 | `upca` | UPCA | `#00b0a0` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union for the Progress of Cantabria) | 1993 |
| P3 | `upv-bn` | UPV-BN | `#f76921` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Bloc) | 1996 |
| P3 | `av-mec` | AV-MEC | `#009966` | https://en.wikipedia.org/wiki/Module:Political_party/G (Green Alternative–Ecologist Movement of Catalonia) | 1989 |
| P3 | `unitat-per-les-illes` | UNITAT PER LES ILLES | `#eec657` | https://en.wikipedia.org/wiki/Module:Political_party/U (Unity for the Isles) | 2008 |
| P3 | `axsi` | AxSI | `#83c141` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalucía por Sí) | 2019, 2019 |
| P3 | `ara-mes-esq` | ARA-MES-ESQ | `#c2d102` | https://en.wikipedia.org/wiki/Module:Political_party/V (Veus Progressistes) | 2019 |
| P3 | `fe` | FE | `#29191e` | https://en.wikipedia.org/wiki/Module:Political_party/L (La Falange (1999)) | 2000, 2004, 2016 |
| P3 | `el-pi` | EL PI | `#8438ad` | https://en.wikipedia.org/wiki/Module:Political_party/P (Proposta per les Illes) | 2015, 2019 |
| P3 | `psa` | PSA | `#006a20` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist Party of Andalusia (2001)) | 2004 |
| P3 | `uc-cds` | UC-CDS | `#049456` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic and Social Centre (Spain)) | 2000 |
| P3 | `m-pais-cha` | M PAÍS-CHA- | `#0fdec4` | https://en.wikipedia.org/wiki/Module:Political_party/M (Más País) | 2019 |
| P3 | `pcoe` | PCOE | `#fb3d42` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Communist Workers' Party) | 2015, 2016, 2019, 2019 |
| P3 | `prepal` | PREPAL | `#d20062` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Party of the Leonese Country) | 1986, 1989, 1993, 1996, 2000, 2004, 2008, 2011, 2015, 2016, 2019, 2019, 2023 |
| P3 | `anticapitalistas` | ANTICAPITALISTAS | `#62cc62` | https://en.wikipedia.org/wiki/Module:Political_party/A (Anti-capitalists) | 2011 |
| P3 | `pirata-cat` | PIRATA.CAT | `#993399` | https://en.wikipedia.org/wiki/Module:Political_party/P (Pirates of Catalonia) | 2011 |
| P3 | `acn` | ACN | `#c62821` | https://en.wikipedia.org/wiki/Module:Political_party/N (Nationalist Canarian Assembly) | 1989 |
| P3 | `ir` | IR | `#b5047b` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republican Left (Spain, 1977)) | 2004, 2008 |
| P3 | `p-s-d` | P.S.D. | `#d84927` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Democratic Party (Spain)) | 2008 |
| P1 | `teruel-exi` | ¡TERUEL EXI | `#037252` | https://en.wikipedia.org/wiki/Module:Political_party/T (Teruel Existe) | 2019 |
| P3 | `p-riojano` | P. RIOJANO | `#00aa42` | https://en.wikipedia.org/wiki/Module:Political_party/R (Riojan Party) | 1993, 1996, 2000 |
| P3 | `fe-de-las-j` | FE de las J | `#2b2927` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española de las JONS) | 2015, 2016, 2019, 2019 |
| P3 | `ccd` | CCD | `#4cb034` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Centre Coalition) | 2011, 2015, 2016, 2023 |
| P3 | `mes-esquerr` | MÉS-ESQUERR | `#dace5d` | https://en.wikipedia.org/wiki/Module:Political_party/M (Més Esquerra) | 2019 |
| P3 | `sain` | SAIn | `#c1022c` | https://en.wikipedia.org/wiki/Module:Political_party/I (Internationalist Solidarity and Self-Management) | 2008, 2011, 2015, 2016 |
| P3 | `en-marea` | EN MAREA | `#1450ff` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Marea) | 2019 |
| P3 | `um` | UM | `#333583` | https://en.wikipedia.org/wiki/Module:Political_party/M (Majorcan Union) | 1996, 2004 |
| P3 | `csd` | CSD | `#b83f34` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Democratic Party of Catalonia) | 1989 |
| P3 | `cpm` | CpM | `#298642` | https://en.wikipedia.org/wiki/Module:Political_party/C (Coalition for Melilla) | 2019, 2019, 2023 |
| P3 | `p-cannabis` | P.CANNABIS | `#428600` | https://en.wikipedia.org/wiki/Module:Political_party/C (Cannabis Party (Spain)) | 2004 |
| P3 | `ar` | AR | `#c00040` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alliance for the Republic (Spain)) | 1989, 1996, 2000 |
| P3 | `ua` | UA | `#3159a5` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alavese Unity) | 1993 |
| P3 | `ev-av` | EV-AV | `#009642` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Greens–Green Alternative) | 2000, 2004, 2008 |
| P3 | `pgc` | PGC | `#4f4fc9` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of Gran Canaria) | 1993 |
| P3 | `pspa` | PSPA | `#ff0000` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist Party of the Andalusian People) | 1986 |
| P3 | `pade` | PADE | `#0e1b57` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Democratic Party) | 2000, 2004 |
| P3 | `prt` | PRT | `#aa1153` | https://en.wikipedia.org/wiki/Module:Political_party/W (Workers' Socialist Party (Spain)) | 1996 |
| P3 | `png-pg` | PNG-PG | `#639e00` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Nationalist Party–Galicianist Party) | 1989 |
| P3 | `urcl` | URCL | `#fe0000` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Unity of Castile and León) | 1993, 1996, 2000, 2008, 2011 |
| P3 | `espana-2000` | ESPAÑA 2000 | `#0058a9` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spain 2000) | 2004, 2011 |
| P3 | `uras` | URAS | `#155bc2` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturian Renewal Union) | 2000 |
| P3 | `pore` | PORE | `#b22222` | https://en.wikipedia.org/wiki/Module:Political_party/R (Revolutionary Workers' Party (Spain)) | 1986, 1989 |
| P3 | `fe-a` | FE (A) | `#2b2927` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española de las JONS) | 1993, 1996 |
| P3 | `xav` | XAV | `#f7d70e` | https://en.wikipedia.org/wiki/Module:Political_party/F (For Ávila) | 2019, 2023 |
| P3 | `somval` | SOMVAL | `#0570ff` | https://en.wikipedia.org/wiki/Module:Political_party/W (We Are Valencian) | 2015, 2016 |
| P3 | `icv-gorordo` | ICV-GORORDO | `#008800` | https://en.wikipedia.org/wiki/Module:Political_party/B (Basque Citizen Initiative) | 1996 |
| P3 | `ex-u` | EX.U. | `#085500` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Extremadura) | 1989 |
| P3 | `pil` | PIL | `#31b404` | https://en.wikipedia.org/wiki/Module:Political_party/L (Lanzarote Independents Party) | 2000 |
| P3 | `p-lib` | P-LIB | `#c9a900` | https://en.wikipedia.org/wiki/Module:Political_party/L (Libertarian Party (Spain)) | 2011, 2015, 2016, 2019, 2019 |
| P3 | `erpv` | ERPV | `#ffb232` | ERPV (Esquerra Republicana del País Valencià) → marca ERC (silver.party #ffb232; https://en.wikipedia.org/wiki/Module:Political_party/R) | 2019, 2019 |
| P3 | `fpg` | FPG | `#3920de` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician People's Front) | 1989, 1996, 2000, 2004 |
| P3 | `ummp` | UMMP | `#333583` | https://en.wikipedia.org/wiki/Module:Political_party/M (Majorcan Union) | 1993 |
| P3 | `sy` | SY | `#2c2b27` | https://en.wikipedia.org/wiki/Module:Political_party/S (Soria ¡Ya!) | 2023 |
| P3 | `es2000` | ES2000 | `#0058a9` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spain 2000) | 2000 |
| P3 | `pec-verde` | PEC-VERDE | `#37820c` | https://en.wikipedia.org/wiki/Module:Political_party/V (VERDE) | 1993 |
| P3 | `por` | POR | `#b22222` | https://en.wikipedia.org/wiki/Module:Political_party/R (Revolutionary Workers' Party (Spain)) | 1993, 1996 |
| P3 | `pdeal` | PdeAL | `#24aff3` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of Almería) | 2008 |
| P3 | `escanos-en-blanco` | ESCAÑOS EN BLANCO | `#dddddd` | https://en.wikipedia.org/wiki/Module:Political_party/B (Blank Seats) | 2023 |
| P3 | `cex` | CEX | `#cad508` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Coalition) | 1996, 2011 |
| P3 | `um-inme` | UM-INME | `#333583` | https://en.wikipedia.org/wiki/Module:Political_party/M (Majorcan Union) | 2000 |
| P3 | `jm` | JM+ | `#3a6a40` | https://en.wikipedia.org/wiki/Module:Political_party/J (Jaén Deserves More) | 2023 |
| P3 | `ia` | IA | `#ff0000` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Left) | 2000 |
| P3 | `nps` | NPS | `#d82e1e` | https://en.wikipedia.org/wiki/Module:Political_party/C (Coalition for a New Socialist Party) | 1993 |
| P3 | `ev-lv` | EV-LV | `#74b32a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Confederation of the Greens) | 2008 |
| P3 | `rcn-nok` | RCN-NOK | `#428600` | https://en.wikipedia.org/wiki/Module:Political_party/C (Cannabis Party (Spain)) | 2008 |
| P3 | `si` | SI | `#f9c54a` | https://en.wikipedia.org/wiki/Module:Political_party/S (Sovereignty for the Isles) | 2016 |
| P3 | `pc` | PC | `#ff454f` | https://en.wikipedia.org/wiki/Module:Political_party/C (Carlist Party (1970)) | 1993, 2000, 2004, 2008 |
| P3 | `au-to-no-mo` | AU.TO.NO.MO | `#636563` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of Self-employed and Professionals) | 2000, 2004 |
| P3 | `avant-adela` | AVANT ADELA | `#211473` | https://en.wikipedia.org/wiki/Module:Political_party/A (Avant) | 2019 |
| P3 | `x-la-izquie` | X LA IZQUIE | `#dd3333` | https://en.wikipedia.org/wiki/Module:Political_party/F (For the Left (Spain)) | 2015 |
| P3 | `somos-regio` | SOMOS REGIÓ | `#f9eb4c` | https://en.wikipedia.org/wiki/Module:Political_party/S (Somos Región) | 2019, 2019 |
| P3 | `aes` | AES | `#706f6d` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Alternative) | 2008 |
| P3 | `ei` | Ei | `#dddddd` | https://en.wikipedia.org/wiki/Module:Political_party/B (Blank Seats) | 2004, 2008 |
| P3 | `lvrm` | LVRM | `#74b32a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Confederation of the Greens) | 2004 |
| P3 | `aun` | AUN | `#111011` | https://en.wikipedia.org/wiki/Module:Political_party/N (National Alliance (Spain)) | 1996, 2004, 2008 |
| P3 | `e-2000` | E-2000 | `#0058a9` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spain 2000) | 2008 |
| P3 | `msr` | MSR | `#313439` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republican Social Movement) | 2004 |
| P3 | `rc` | RC | `#eb5604` | https://en.wikipedia.org/wiki/Module:Political_party/C (Catalan Republican Party) | 2008 |
| P3 | `fei-fe-2000` | FEI-FE 2000 | `#000000` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española Independiente) | 2000 |
| P3 | `blm` | BLM | `#217118` | https://en.wikipedia.org/wiki/Module:Political_party/L (Localist Bloc of Melilla) | 2000 |
| P3 | `aa` | AA | `#a53042` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andecha Astur) | 1993, 2000, 2004, 2008 |
| P3 | `izqp` | IZQP | `#9b0f3b` | https://en.wikipedia.org/wiki/Module:Political_party/L (Left in Positive) | 2019, 2019 |
| P3 | `bqex` | BQEX | `#cad508` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Coalition) | 2023 |
| P3 | `a` | A | `#088a00` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusia Assembly) | 2000, 2004 |
| P3 | `cj` | CJ | `#203c90` | https://en.wikipedia.org/wiki/Module:Political_party/C (Caminando Juntos) | 2023 |
| P3 | `rps` | RPS | `#ab0ea7` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republicans) | 2011 |
| P3 | `cva` | CVa | `#212021` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Coalition) | 2008 |
| P3 | `avant-adelante-los-verdes` | AVANT ADELANTE LOS VERDES | `#211473` | https://en.wikipedia.org/wiki/Module:Political_party/A (Avant) | 2019 |
| P3 | `env-urv` | ENV-URV | `#006699` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Left) | 1986, 1989 |
| P3 | `pkd` | PKD | `#f1002a` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of the Democratic Karma) | 2000, 2004 |
| P3 | `pspc` | PSPC | `#cc9900` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist Party of the People of Ceuta) | 1993, 1996, 2000, 2004 |
| P3 | `prim` | PRIM | `#fa641b` | https://en.wikipedia.org/wiki/Module:Political_party/M (Madrilenian Independent Regional Party) | 1993, 1996, 2000 |
| P3 | `psdc` | PSDC | `#b83f34` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Democratic Party of Catalonia) | 1986 |
| P3 | `arde` | ARDE | `#73246b` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Democratic Republican Action) | 1989, 1993 |
| P3 | `pb` | PB | `#0199cb` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of El Bierzo) | 1993, 1996, 2000 |
| P3 | `tc` | TC | `#7a76b4` | https://en.wikipedia.org/wiki/Module:Political_party/C (Commoners' Land) | 2008 |
| P3 | `pcpa` | PCPA | `#fe0101` | Partido Comunista del Pueblo Andaluz (https://www.wikidata.org/wiki/Q9056169 P465) | 2019 |
| P3 | `cng` | CNG | `#002c9c` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Coalition) | 1993 |
| P3 | `ifem` | IFem | `#e3287a` | https://en.wikipedia.org/wiki/Module:Political_party/F (Feminist Initiative (Spain)) | 2015, 2019 |
| P3 | `pae` | PAE | `#291829` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of Self-employed, Retirees and Widows) | 1996, 2000, 2004 |
| P3 | `uig-som-cui` | UIG-SOM-CUI | `#0570ff` | https://en.wikipedia.org/wiki/Module:Political_party/W (We Are Valencian) | 2019 |
| P3 | `pnc` | PNC | `#495087` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canarian Nationalist Party) | 1993, 2004 |
| P3 | `c-d-l` | C.D.L. | `#21a631` | https://en.wikipedia.org/wiki/Module:Political_party/L (Liberal Democratic Centre) | 2008, 2011 |
| P3 | `fe-i` | FE (I) | `#000000` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falange Española Independiente) | 1989, 1993, 1996 |
| P3 | `pec` | PEC | `#37820c` | https://en.wikipedia.org/wiki/Module:Political_party/V (VERDE) | 1996 |
| P3 | `anc` | ANC | `#ad221b` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canarian Nationalist Alternative) | 2008, 2011 |
| P3 | `pcl` | PCL | `#cc2b54` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independent Candidacy (Castile and León)) | 2000 |
| P3 | `ppso` | PPSO | `#12689a` | https://en.wikipedia.org/wiki/Module:Political_party/S (Sorian People's Platform) | 2019, 2019 |
| P3 | `amd` | AMD | `#527dd6` | https://en.wikipedia.org/wiki/Module:Political_party/E (Engine and Sports Alternative) | 2008 |
| P3 | `hartos-org` | HARTOS.ORG | `#07a0b0` | https://en.wikipedia.org/wiki/Module:Political_party/H (Hartos.org) | 2011 |
| P3 | `extremadura-unida` | EXTREMADURA UNIDA | `#085500` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Extremadura) | 2008, 2019 |
| P3 | `cnc` | CNC | `#973d3c` | https://en.wikipedia.org/wiki/Module:Political_party/C (Cantabrian Nationalist Council) | 2000, 2004 |
| P3 | `li-lit-ci` | LI (LIT-CI) | `#8c0c21` | https://en.wikipedia.org/wiki/Module:Political_party/I (Internationalist Struggle) | 2000, 2004, 2008 |
| P3 | `env` | ENV | `#006699` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Left) | 1993, 1996, 2000 |
| P3 | `pirata` | PIRATA | `#660087` | https://en.wikipedia.org/wiki/Module:Political_party/P (Pirate Party (Spain)) | 2011 |
| P3 | `pam` | PAM | `#fa641b` | https://en.wikipedia.org/wiki/Module:Political_party/M (Madrilenian Independent Regional Party) | 1989 |
| P3 | `pcpc` | PCPC | `#d1141a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Party of the Peoples of Spain) | 2019 |
| P3 | `ec` | EC | `#1e90ff` | https://en.wikipedia.org/wiki/Module:Political_party/E (Estat Català) | 2000 |
| P3 | `ag` | AG | `#ffa500` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Alternative) | 1993 |
| P3 | `centro-mode` | CENTRO MODE | `#559b7f` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Eco-pacifist Greens) | 2015 |
| P3 | `una` | UNA | `#0cacad` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturian Nationalist Unity) | 1989 |
| P3 | `ua-ch-a` | UA-CH.A | `#008a21` | https://en.wikipedia.org/wiki/Module:Political_party/C (Chunta Aragonesista) | 1989 |
| P3 | `espana-vaciada` | ESPAÑA VACIADA | `#8a2908` | https://en.wikipedia.org/wiki/Module:Political_party/E (Empty Spain) | 2023 |
| P3 | `siex` | SIEX | `#0bb828` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independent Socialists of Extremadura) | 1996, 2000 |
| P3 | `pdlpea` | PDLPEA | `#bdc394` | https://en.wikipedia.org/wiki/Module:Political_party/P (Pensioners in Action Party) | 2008 |
| P3 | `ahora-canar` | AHORA CANAR | `#11865c` | https://en.wikipedia.org/wiki/Module:Political_party/A (Ahora Canarias) | 2019 |
| P3 | `pt` | PT | `#4898b9` | https://en.wikipedia.org/wiki/Module:Political_party/L (Land Party) | 2015 |
| P3 | `centro-moderado` | CENTRO MODERADO | `#559b7f` | https://en.wikipedia.org/wiki/Module:Political_party/T (The Eco-pacifist Greens) | 2016 |
| P3 | `dg` | DG | `#81daf5` | https://en.wikipedia.org/wiki/Module:Political_party/G (Galician Democracy) | 2000 |
| P3 | `mas` | +MAS+ | `#153d7b` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Aragonese Movement) | 2011, 2015, 2016, 2019, 2019 |
| P3 | `i-de-s` | I.DE.S. | `#de6000` | https://en.wikipedia.org/wiki/Module:Political_party/I (Initiative for the Development of Soria) | 2004 |
| P3 | `canarias-de` | CANARIAS DE | `#9b0024` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canaries Decides) | 2015 |
| P3 | `partido-riojano` | PARTIDO RIOJANO | `#00aa42` | https://en.wikipedia.org/wiki/Module:Political_party/R (Riojan Party) | 2008 |
| P3 | `ceu` | CEU | `#4a4542` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Ceuta) | 1989 |
| P3 | `cxg` | CxG | `#087d42` | https://en.wikipedia.org/wiki/Module:Political_party/C (Commitment to Galicia) | 2019 |
| P3 | `sos` | SOS | `#a5a608` | https://en.wikipedia.org/wiki/Module:Political_party/S (SOS Nature) | 1996 |
| P3 | `cr` | CR | `#c00040` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alliance for the Republic (Spain)) | 1996 |
| P3 | `apca` | APCa | `#009642` | https://en.wikipedia.org/wiki/Module:Political_party/C (Canarian Popular Alternative) | 2004 |
| P3 | `ccd-ci` | CCD-CI | `#4cb034` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Centre Coalition) | 2016 |
| P3 | `gve` | GVE | `#009200` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Green Group (Spain)) | 2004 |
| P3 | `frepic` | FREPIC | `#66b67b` | https://en.wikipedia.org/wiki/Module:Political_party/P (Popular Front of the Canary Islands) | 1996 |
| P3 | `irv` | IRV | `#009bca` | https://en.wikipedia.org/wiki/Module:Political_party/K (Kingdom of Valencia Identity) | 2004, 2008 |
| P3 | `cnv` | CNV | `#172a88` | https://en.wikipedia.org/wiki/Module:Political_party/C (Convergents) | 2019 |
| P3 | `unidad-del-pueblo` | UNIDAD DEL PUEBLO | `#db0000` | https://en.wikipedia.org/wiki/Module:Political_party/U (Unity of the People) | 2008, 2011, 2016 |
| P3 | `cl` | CL | `#ffcbdb` | https://en.wikipedia.org/wiki/Module:Political_party/L (Leonese Convergence) | 1986 |
| P3 | `arapv` | ARAPV | `#f3a24b` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Country Now) | 2015 |
| P3 | `pcas` | PCAS | `#551d79` | https://en.wikipedia.org/wiki/Module:Political_party/C (Castilian Party) | 2011 |
| P3 | `ci` | CI | `#cc2b54` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independent Candidacy (Castile and León)) | 2004 |
| P3 | `prex-crex` | PREX-CREX | `#cad508` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Coalition) | 2000 |
| P3 | `upz` | UPZ | `#339933` | https://en.wikipedia.org/wiki/Module:Political_party/Z (Zamoran People's Union) | 2000 |
| P3 | `uig-som-cuides` | UIG-SOM-CUIDES | `#0570ff` | https://en.wikipedia.org/wiki/Module:Political_party/W (We Are Valencian) | 2019 |
| P3 | `pancal` | PANCAL | `#808080` | https://en.wikipedia.org/wiki/Module:Political_party/N (Nationalist Party of Castile and León) | 1986, 1989, 1993 |
| P3 | `asturias-existe-ev` | ASTURIAS EXISTE EV | `#8a2908` | Coalición Asturias Existe-España Vaciada → marca España Vaciada (https://en.wikipedia.org/wiki/Module:Political_party/E) | 2023 |
| P3 | `prcm` | PRCM | `#dc143c` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Party of Castilla-La Mancha) | 1996 |
| P3 | `adn` | ADN | `#1d463b` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alliance for Development and Nature) | 2004 |
| P3 | `uxv` | UxV | `#084d84` | https://en.wikipedia.org/wiki/Module:Political_party/U (United for Valencia) | 2011 |
| P3 | `c-ex-c-r-ex` | C.Ex-C.R.Ex | `#cad508` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Coalition) | 2019 |
| P3 | `ptpre` | PTPRE | `#633439` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of Precarious Workers) | 2004 |
| P3 | `pnca` | PNCA | `#008284` | https://en.wikipedia.org/wiki/Module:Political_party/C (Caló Nationalist Party) | 2000, 2004 |
| P3 | `pr` | PR+ | `#00aa42` | https://en.wikipedia.org/wiki/Module:Political_party/R (Riojan Party) | 2019 |
| P3 | `prex` | PREX | `#006600` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Regionalist Party) | 1993 |
| P3 | `cilus` | CILUS | `#b11c05` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Free Citizens) | 2015, 2016 |
| P3 | `nr` | NR | `#377825` | https://en.wikipedia.org/wiki/Module:Political_party/N (New Region) | 1996, 2000 |
| P3 | `ahora-canarias` | AHORA CANARIAS | `#11865c` | https://en.wikipedia.org/wiki/Module:Political_party/A (Ahora Canarias) | 2019 |
| P3 | `eu-ex` | EU-eX | `#cad508` | https://en.wikipedia.org/wiki/Module:Political_party/E (Extremaduran Coalition) | 2015 |
| P3 | `contigo` | CONTIGO | `#85be3d` | https://en.wikipedia.org/wiki/Module:Political_party/C (Contigo Somos Democracia) | 2019 |
| P3 | `andecha` | ANDECHA | `#a53042` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andecha Astur) | 2011, 2019 |
| P3 | `loc` | LOC | `#b1343a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Workers League (Spain)) | 1986 |
| P3 | `xh` | XH | `#1151d3` | https://en.wikipedia.org/wiki/Module:Political_party/F (For Huelva) | 2023 |
| P3 | `vp` | VP | `#6667aa` | https://en.wikipedia.org/wiki/Module:Political_party/V (Vamos Palencia) | 2023 |
| P3 | `prgu` | PRGU | `#7310ad` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Party of Guadalajara) | 1989, 1993, 1996, 2000, 2004, 2008 |
| P3 | `peda` | PEDA | `#94bade` | https://en.wikipedia.org/wiki/Module:Political_party/S (Self-employed Spanish Party) | 2000 |
| P3 | `cn` | CN | `#ce9a00` | https://en.wikipedia.org/wiki/Module:Political_party/N (Natural Culture) | 1986 |
| P3 | `upsa` | UPSa | `#00009f` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union of the Salamancan People) | 2004 |
| P3 | `zsi` | Zsi | `#e84558` | https://en.wikipedia.org/wiki/Module:Political_party/Z (Zamora Sí) | 2023 |
| P3 | `prao` | PRAO | `#a6004d` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Party for Eastern Andalusia) | 2011 |
| P3 | `vb` | VB | `#bc272d` | https://en.wikipedia.org/wiki/Module:Political_party/B (Burgalese Way) | 2023 |
| P3 | `fia` | FIA | `#f95900` | https://en.wikipedia.org/wiki/Module:Political_party/F (Federation of Independents of Aragon) | 2019, 2019, 2023 |
| P3 | `ppcr` | PPCR | `#8b898b` | https://en.wikipedia.org/wiki/Module:Political_party/C (Christian Positivist Party (Spain)) | 2000, 2004, 2008 |
| P3 | `and` | AND | `#189100` | https://en.wikipedia.org/wiki/Module:Political_party/W (We Are Andalusians Party) | 2016 |
| P3 | `caballas` | Caballas | `#c9601c` | https://en.wikipedia.org/wiki/Module:Political_party/C (Caballas Coalition) | 2011 |
| P3 | `por-mi-region` | POR MI REGIÓN | `#f9eb4c` | https://en.wikipedia.org/wiki/Module:Political_party/S (Somos Región) | 2023 |
| P3 | `paviel` | PAVIEL | `#000000` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party Association of Widows and Legal Wives) | 2000 |
| P3 | `ahora-canarias-pcpc` | AHORA CANARIAS-PCPC | `#11865c` | Coalición Ahora Canarias-PCPC → marca dominante Ahora Canarias (https://en.wikipedia.org/wiki/Module:Political_party/A) | 2023 |
| P3 | `n` | N | `#010101` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Nation State) | 1996, 2000, 2004 |
| P3 | `ln` | Ln | `#e30019` | https://en.wikipedia.org/wiki/Module:Political_party/N (Navarrese Freedom) | 2015, 2016 |
| P3 | `pnf-no-fumadores` | PNF (NO-FUMADORES) | `#005d9c` | https://en.wikipedia.org/wiki/Module:Political_party/N (Non-Smokers' Party (Spain)) | 2008 |
| P3 | `pmar` | PMAR | `#ffc0cb` | https://en.wikipedia.org/wiki/Module:Political_party/R (Romantic Mutual Support Party) | 2004 |
| P3 | `uleg` | ULEG | `#528263` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union for Leganés) | 2008 |
| P3 | `uni-d-a` | UNI.D.A | `#08b610` | https://en.wikipedia.org/wiki/Module:Political_party/U (Unidá) | 1993, 2008 |
| P3 | `ir-pre` | IR-PRE | `#b5047b` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republican Left (Spain, 1977)) | 2000 |
| P3 | `frente` | FRENTE | `#314173` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Front) | 2008 |
| P3 | `o-n-v` | O.N.V. | `#00187b` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Nationalist Option) | 2008 |
| P3 | `pyln` | PYLN | `#ff003c` | https://en.wikipedia.org/wiki/Module:Political_party/P (Puyalón de Cuchas) | 2019, 2019 |
| P3 | `partido-autonomos` | PARTIDO AUTÓNOMOS | `#009999` | https://en.wikipedia.org/wiki/Module:Political_party/S (Self-employed Party) | 2023 |
| P3 | `c-xxi` | C.XXI | `#fdb812` | https://en.wikipedia.org/wiki/Module:Political_party/C (Converxencia XXI) | 2011 |
| P3 | `evb` | EVB | `#3ec2d3` | https://en.wikipedia.org/wiki/Module:Political_party/V (Valencian Welfare State) | 2023 |
| P3 | `prm` | PRM | `#ce9a00` | https://en.wikipedia.org/wiki/Module:Political_party/M (Murcian Regionalist Party) | 1986 |
| P3 | `en-positiu` | EN POSITIU | `#42d17d` | https://en.wikipedia.org/wiki/Module:Political_party/E (En Positiu) | 2015 |
| P3 | `ud-ca` | Ud.Ca | `#313494` | https://en.wikipedia.org/wiki/Module:Political_party/C (Castilian Unity) | 2004, 2008, 2023 |
| P3 | `otradem` | OtraDem | `#f75921` | https://en.wikipedia.org/wiki/Module:Political_party/A (Another Democracy is Possible) | 2004 |
| P3 | `pdsje` | PDSJE | `#01cb05` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Retirees Social Democratic Party) | 2019 |
| P3 | `asi` | ASI | `#006733` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independent Social Group) | 2004 |
| P3 | `picc` | PICC | `#89c24d` | https://en.wikipedia.org/wiki/Module:Political_party/P (Platform of Independents of Spain) | 1996 |
| P3 | `independien` | Independien | `#f95900` | https://en.wikipedia.org/wiki/Module:Political_party/F (Federation of Independents of Aragon) | 2015, 2016 |
| P3 | `jxg` | JxG | `#ffcc00` | https://en.wikipedia.org/wiki/Module:Political_party/T (Together for Granada) | 2023 |
| P3 | `jxc` | JXC | `#2ea3f2` | https://en.wikipedia.org/wiki/Module:Political_party/T (Together for Canaries) | 2016 |
| P3 | `ev-pcas-tc` | EV-PCAS-TC | `#8a2908` | https://en.wikipedia.org/wiki/Module:Political_party/E (Empty Spain) | 2023 |
| P3 | `mce` | MCE | `#a50c18` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Catholic Movement) | 1993 |
| P3 | `psicv` | PSICV | `#d84927` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Democratic Party (Spain)) | 2004 |
| P3 | `bia` | BIA | `#ffcc00` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturian Left) | 2000 |
| P3 | `cilu-linare` | CILU-LINARE | `#8d2e23` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Linares Independent Citizens) | 2019 |
| P3 | `unidos-si-a` | UNIDOS SÍ-A | `#6e0374` | https://en.wikipedia.org/wiki/Module:Political_party/U (United for the Future (Spain)) | 2019 |
| P3 | `izar` | IZAR | `#b41e17` | https://en.wikipedia.org/wiki/Module:Political_party/R (Revolutionary Anticapitalist Left) | 2016, 2019, 2019 |
| P3 | `inar` | INAR | `#ffa500` | https://en.wikipedia.org/wiki/Module:Political_party/A (Aragonese Initiative) | 2000 |
| P3 | `cra` | CRA | `#52ca6b` | https://en.wikipedia.org/wiki/Module:Political_party/G (Grouped Rural Citizens) | 2015 |
| P3 | `prf` | PRF | `#d69652` | https://en.wikipedia.org/wiki/Module:Political_party/R (Republican Party (Spain)) | 2004 |
| P3 | `c-d-es` | C.D.Es. | `#8398f5` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Democratic Centre) | 2008 |
| P3 | `vdpa` | VDPA | `#316d5a` | https://en.wikipedia.org/wiki/Module:Political_party/V (Voice of the Andalusian People) | 1996, 2000 |
| P3 | `union-regio` | UNIÓN REGIO | `#1e4d79` | https://en.wikipedia.org/wiki/Module:Political_party/R (Regionalist Union of Castile and León) | 2019, 2019 |
| P3 | `puede` | PUEDE | `#285101` | https://en.wikipedia.org/wiki/Module:Political_party/S (State of Spain Unionist Party) | 2008, 2016, 2023 |
| P3 | `aigranc` | AIGRANC | `#0066cc` | https://en.wikipedia.org/wiki/Module:Political_party/I (Insular Group of Gran Canaria) | 1993 |
| P3 | `avant` | AVANT | `#211473` | https://en.wikipedia.org/wiki/Module:Political_party/A (Avant) | 2015 |
| P3 | `ucl` | UCL | `#3399ff` | https://en.wikipedia.org/wiki/Module:Political_party/L (Liberal Centrist Union (Spain)) | 2004, 2008 |
| P3 | `acima` | ACIMA | `#a94699` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens' Action for Málaga) | 2011 |
| P3 | `somos-cc` | Somos Cc | `#008036` | https://en.wikipedia.org/wiki/Module:Political_party/S (Somos Cáceres) | 2023 |
| P3 | `axgc` | AxGC | `#a0a0a0` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alternative for Gran Canaria) | 2004 |
| P3 | `upb` | UPB | `#f7db10` | https://en.wikipedia.org/wiki/Module:Political_party/B (Balearic People's Union) | 2000, 2004 |
| P3 | `mlgxsi` | mlgXSÍ | `#0087bf` | https://en.wikipedia.org/wiki/Module:Political_party/M (Málaga for Yes) | 2015 |
| P3 | `andecha-ast` | ANDECHA AST | `#a53042` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andecha Astur) | 2019 |
| P3 | `a-iz` | A-IZ | `#ada0a3` | https://en.wikipedia.org/wiki/Module:Political_party/L (Left Assembly–Initiative for Andalusia) | 2004 |
| P3 | `ias` | IAS | `#ffcc00` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturian Left) | 2004 |
| P3 | `plci` | PLCI | `#0038a5` | https://en.wikipedia.org/wiki/Module:Political_party/C (Civil Liberties Party) | 2008 |
| P3 | `jf` | "JF" | `#59a35a` | https://en.wikipedia.org/wiki/Module:Political_party/R (Retirees Party for the Future) | 2019 |
| P3 | `alm` | ALM | `#043f63` | https://en.wikipedia.org/wiki/Module:Political_party/A (Almerienses) | 2023 |
| P3 | `ural` | URAL | `#b59639` | https://en.wikipedia.org/wiki/Module:Political_party/A (Almerian Regionalist Union) | 2000 |
| P3 | `mdyc` | MDyC | `#2d2d2d` | https://en.wikipedia.org/wiki/Module:Political_party/M (Movement for Dignity and Citizenship) | 2019 |
| P3 | `solidaria` | SOLIDARIA | `#43b709` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Solidarity Action Party) | 2019, 2019 |
| P3 | `p-l-e-v-e` | P.L.E.V.E. | `#311829` | https://en.wikipedia.org/wiki/Module:Political_party/L (Liberal Party of State Employment and Housing) | 2008 |
| P3 | `u-c-i-t` | U.C.I.T. | `#119246` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union of Independent Citizens) | 2011 |
| P3 | `dec` | DeC | `#f7d102` | https://en.wikipedia.org/wiki/Module:Political_party/L (Let us Give the Change) | 2011 |
| P3 | `ucm` | UCM | `#10308d` | https://en.wikipedia.org/wiki/Module:Political_party/M (Menorcan Union) | 2004 |
| P3 | `prov` | PROV | `#391e2f` | https://en.wikipedia.org/wiki/Module:Political_party/P (Proverist Party) | 1986 |
| P3 | `zu` | ZU | `#a5a6bd` | https://en.wikipedia.org/wiki/Module:Political_party/U (United Zamora) | 2004 |
| P3 | `cyd` | CYD | `#009e31` | https://en.wikipedia.org/wiki/Module:Political_party/C (Centre and Democracy Forum) | 2011 |
| P3 | `dpl` | DPL | `#b10608` | https://en.wikipedia.org/wiki/Module:Political_party/P (Plural Democracy) | 2019, 2019 |
| P3 | `aju` | AJU | `#00ac32` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusians of Jaén United) | 2015 |
| P3 | `centrados` | centrados | `#d9007f` | https://en.wikipedia.org/wiki/Module:Political_party/C (Centrados) | 2019, 2019 |
| P3 | `p-r-d-e` | P.R.D.E. | `#1ba8de` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party for the Regeneration of Democracy in Spain) | 2011 |
| P3 | `ccs` | CCS | `#0824ad` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens' Convergence of the South-East) | 2000 |
| P3 | `pf` | PF | `#cedfbd` | https://en.wikipedia.org/wiki/Module:Political_party/F (Federal Progressives (Spain)) | 2000 |
| P3 | `internet` | INTERNET | `#ff6c00` | https://en.wikipedia.org/wiki/Module:Political_party/I (Internet Party (Spain)) | 2011 |
| P3 | `aunacv` | AUNACV | `#fe5d2f` | https://en.wikipedia.org/wiki/Module:Political_party/A (AUna Comunitat Valenciana) | 2019 |
| P3 | `psda` | PSDA | `#218a31` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Social Democratic Party) | 2004 |
| P3 | `f8` | F8 | `#f9f20e` | https://en.wikipedia.org/wiki/Module:Political_party/F (Feminism8) | 2019 |
| P3 | `repo` | REPO | `#85f452` | https://en.wikipedia.org/wiki/Module:Political_party/P (Political Renovation (Spain)) | 2016 |
| P3 | `td` | TD | `#f34723` | https://en.wikipedia.org/wiki/Module:Political_party/W (Workers for Democracy Coalition) | 2004, 2008 |
| P3 | `i-m-c` | I.M.C. | `#335da3` | https://en.wikipedia.org/wiki/Module:Political_party/M (Merindades of Castile Initiative) | 2008, 2016 |
| P3 | `os` | OS | `#f00000` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialist October) | 1993 |
| P3 | `aba` | ABA | `#080810` | https://en.wikipedia.org/wiki/Module:Political_party/B (Balearic Alliance) | 1996, 2008 |
| P3 | `canda` | CAnda | `#5ab600` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Convergence) | 2019 |
| P3 | `centristas-pctr` | Centristas PCTR | `#08d152` | https://en.wikipedia.org/wiki/Module:Political_party/C (Centrist Party (Spain)) | 2008 |
| P3 | `mupc` | MUPC | `#60b16b` | https://en.wikipedia.org/wiki/Module:Political_party/M (Movement for the Unity of the Canarian People) | 2008 |
| P3 | `3e` | 3e | `#38c456` | https://en.wikipedia.org/wiki/Module:Political_party/T (Tercera edad en acción) | 2023 |
| P3 | `pcua` | pCUA | `#084108` | https://en.wikipedia.org/wiki/Module:Political_party/A (Aragon United Citizens Party) | 2008 |
| P3 | `amaga` | AMAGA | `#089c99` | https://en.wikipedia.org/wiki/Module:Political_party/N (Nationalist Maga Alternative) | 2004 |
| P3 | `ucpic` | UCPIC | `#181c21` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens' Union–Independent Progressives of Canaries) | 2008 |
| P3 | `fdee` | FDEE | `#1c5530` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Forum (Spain)) | 2015 |
| P3 | `risa` | RISA | `#6b6918` | https://en.wikipedia.org/wiki/Module:Political_party/A (Andalusian Solidary Independent Republican Party) | 2019, 2019 |
| P3 | `ii` | II | `#212084` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independent Initiative (Spain)) | 2000 |
| P3 | `pre-r` | PRE-R | `#7f1e6d` | https://en.wikipedia.org/wiki/Module:Political_party/L (Left Republican Party (Spain)) | 2011 |
| P3 | `soluciona` | SOLUCIONA | `#f5572a` | https://en.wikipedia.org/wiki/Module:Political_party/S (Soluciona) | 2015 |
| P3 | `js-pc` | JS,PC | `#8e1f85` | https://en.wikipedia.org/wiki/Module:Political_party/S (Social Justice, Citizen Participation) | 2015 |
| P3 | `unib` | UNIB | `#ff9a31` | https://en.wikipedia.org/wiki/Module:Political_party/I (Iberian Union) | 2000 |
| P3 | `pb-ub` | PB-UB | `#0199cb` | https://en.wikipedia.org/wiki/Module:Political_party/P (Party of El Bierzo) | 2008 |
| P3 | `basta-ya` | BASTA YA | `#4a494a` | https://en.wikipedia.org/wiki/Module:Political_party/B (Basta Ya) | 2011 |
| P3 | `pnt` | PNT | `#b93c3d` | https://en.wikipedia.org/wiki/Module:Political_party/N (National Workers' Party (Spain)) | 2004 |
| P3 | `entaban` | ENTABAN | `#9a0000` | https://en.wikipedia.org/wiki/Module:Political_party/E (Entabán) | 2016 |
| P3 | `gitv` | GITV | `#ff9900` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alive Land Palencia Independent Group) | 2023 |
| P3 | `piib` | PIIB | `#636163` | https://en.wikipedia.org/wiki/Module:Political_party/I (Islander Party of the Balearic Islands) | 2008 |
| P3 | `fn` | FN | `#37649d` | https://en.wikipedia.org/wiki/Module:Political_party/N (New Force (Spain)) | 2000 |
| P3 | `vou` | VOU | `#0082cd` | https://en.wikipedia.org/wiki/Module:Political_party/L (Living Ourense) | 2019 |
| P3 | `prib` | PRIB | `#424d7b` | https://en.wikipedia.org/wiki/Module:Political_party/B (Balearic Islands Renewal Party) | 2000 |
| P3 | `tpc` | TPC | `#457bf9` | https://en.wikipedia.org/wiki/Module:Political_party/P (Pensionist Assembly of the Canaries) | 2000 |
| P3 | `ccse` | CCSE | `#0824ad` | https://en.wikipedia.org/wiki/Module:Political_party/C (Citizens' Convergence of the South-East) | 2004 |
| P3 | `dp` | DP | `#81d742` | https://en.wikipedia.org/wiki/Module:Political_party/P (Public Defense Organization) | 2019 |
| P3 | `pdyc` | PDYC | `#9999ff` | https://en.wikipedia.org/wiki/Module:Political_party/C (Constitutional and Democratic Party (Spain)) | 2011 |
| P3 | `pnem` | PNEM | `#313131` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Nationalist Party of Melilla) | 1989 |
| P3 | `pdsje-udec` | PDSJE-UDEC | `#01cb05` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Retirees Social Democratic Party) | 2019 |
| P3 | `evc` | EVC | `#914b1e` | https://en.wikipedia.org/wiki/Module:Political_party/C (Catalonia Among Neighbors) | 2023 |
| P3 | `lb` | LB | `#122e5d` | https://en.wikipedia.org/wiki/Module:Political_party/F (Free (Spain)) | 2023 |
| P3 | `paec` | PAEC | `#aaaaff` | https://en.wikipedia.org/wiki/Module:Political_party/C (Christian Spanish Party) | 1986 |
| P3 | `unidos-si` | UNIDOS SI | `#6e0374` | https://en.wikipedia.org/wiki/Module:Political_party/U (United for the Future (Spain)) | 2023 |
| P3 | `p-pr` | P.PR. | `#391e2f` | https://en.wikipedia.org/wiki/Module:Political_party/P (Proverist Party) | 1989 |
| P3 | `pdn` | PDN | `#0061a5` | https://en.wikipedia.org/wiki/Module:Political_party/N (National Democratic Party of Spain) | 2004 |
| P3 | `c-t-c` | C.T.C. | `#ff0000` | https://en.wikipedia.org/wiki/Module:Political_party/C (Carlist Traditionalist Communion) | 2008 |
| P3 | `cdas` | CDAS | `#4abab5` | https://en.wikipedia.org/wiki/Module:Political_party/A (Asturian Democratic Convergence) | 2008 |
| P3 | `alcd` | ALCD | `#00974a` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alliance of the Democratic Centre (Spain)) | 2016 |
| P3 | `cives` | CIVES | `#729e2a` | https://en.wikipedia.org/wiki/Module:Political_party/C (Cives) | 2000 |
| P3 | `h-d` | H.D. | `#4f6179` | https://en.wikipedia.org/wiki/Module:Political_party/D (Democratic Hygiene) | 2011 |
| P3 | `pld` | PLD | `#4955a1` | https://en.wikipedia.org/wiki/Module:Political_party/L (Liberal Party of the Right) | 2015 |
| P3 | `pnm` | PNM | `#313131` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Nationalist Party of Melilla) | 1996 |
| P3 | `fme` | FME | `#0c87b3` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spain Elders' Force) | 2016 |
| P3 | `paie` | PAIE | `#42046b` | https://en.wikipedia.org/wiki/Module:Political_party/E (European Ibero-American Alliance Party) | 2008 |
| P3 | `sxt` | SXT | `#cc3433` | https://en.wikipedia.org/wiki/Module:Political_party/S (Socialists for Teruel) | 2011 |
| P3 | `rds` | +RDS+ | `#7ffb84` | https://en.wikipedia.org/wiki/Module:Political_party/S (System Money Referendum) | 2023 |
| P3 | `c-21` | C 21 | `#fdb812` | https://en.wikipedia.org/wiki/Module:Political_party/C (Converxencia XXI) | 2019, 2019 |
| P3 | `ave` | AVE | `#006563` | https://en.wikipedia.org/wiki/Module:Political_party/E (Electronic Voting Assembly) | 2008 |
| P3 | `axb` | AxB | `#9f9152` | https://en.wikipedia.org/wiki/Module:Political_party/A (Alliance for Burgos) | 2008 |
| P3 | `mash` | MASH | `#ffea3f` | https://en.wikipedia.org/wiki/Module:Political_party/M (Movement for Humanist Socialism) | 2000 |
| P3 | `oe` | OE | `#76dd58` | https://en.wikipedia.org/wiki/Module:Political_party/O (Ongi Etorri) | 2015 |
| P3 | `i-c-bur` | I.C.Bur | `#7bbea5` | https://en.wikipedia.org/wiki/Module:Political_party/B (Burgalese Citizen Initiative) | 2008 |
| P3 | `udt` | UDT | `#95dc5b` | https://en.wikipedia.org/wiki/Module:Political_party/U (Union of Everyone) | 2016, 2019, 2019 |
| P3 | `ixc` | ixC | `#fbf104` | https://en.wikipedia.org/wiki/Module:Political_party/I (Independents for Cuenca) | 2008 |
| P3 | `hrts-ln` | HRTS-Ln | `#e30019` | https://en.wikipedia.org/wiki/Module:Political_party/N (Navarrese Freedom) | 2016 |
| P3 | `m-f-e` | M.F.E. | `#000000` | https://en.wikipedia.org/wiki/Module:Political_party/F (Falangist Movement of Spain) | 2008 |
| P3 | `an` | AN | `#313131` | https://en.wikipedia.org/wiki/Module:Political_party/S (Spanish Nationalist Party of Melilla) | 2000 |
| P3 | `pce-m-l` | PCE-(M.L.) | `#cd5c5c` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Party of Spain (Marxist–Leninist) (historical)) | 1989 |
| P3 | `lki` | LKI | `#df0101` | https://en.wikipedia.org/wiki/Module:Political_party/R (Revolutionary Communist League (Spain)) | 1986 |
| P3 | `emk` | EMK | `#bf4249` | https://en.wikipedia.org/wiki/Module:Political_party/C (Communist Movement (Spain)) | 1986 |

## 6. Pendientes sin fuente (`color IS NULL`)

Total pendientes con resultados nacionales: **56** (todos de Prioridad 3, micro-partidos sin entrada de color verificable en Wikipedia ni Wikidata). Se dejan intencionadamente a `NULL`:

| Slug | Nombre | Votos totales | Elecciones | Denominaciones registradas |
| --- | --- | ---: | --- | --- |
| `igc` | IGC | 6,351 | 1989 | INDEPENDIENTES DE GRAN CANARIA |
| `ped` | PED | 6,114 | 1986, 1989 | PARTIDO ESPAÑOL DEMOCRATA; UNIDAD CENTRISTA-P.E.D. |
| `cun` | CUN | 5,198 | 1986 | COALICION DE UNIDAD NACIONAL |
| `aci` | ACI | 4,700 | 1989, 1993 | A.C.I. PANTERAS GRISES DE ESPAÑA; AGRUPACION CIUDADANA INDEPENDIENTE |
| `adei` | ADEI | 3,918 | 1986 | AGRUPACION DE ELECTORES INDEPENDIENTES |
| `grm` | GRM | 3,371 | 1989 | GRUPO DE RADICALES EN MADRID |
| `ub` | UB | 2,902 | 1989 | UNIO BALEAR |
| `el-papi` | EL-PAPI | 2,713 | 2000 | PARTIDO DE AUTONOMOS, PENSIONISTAS E INDEPENDIENT. |
| `abla` | ABLA | 2,460 | 2008 | ALTERNATIVA EN BLANCO |
| `sees` | SEES | 1,959 | 1993 | SALUD Y ECOLOGIA EN SOLIDARIDAD |
| `pmcn` | PMCN | 1,932 | 1986 | PARTIDO MODERADO-CENTRISTAS DE NAVARRA |
| `pxcat` | PxCat | 1,919 | 2008 | PARTIT PER CATALUNYA |
| `prv` | PRV | 1,652 | 1996 | PARTIDO ROJI-VERDE |
| `usi` | USI | 1,416 | 2000 | UNION SALMANTINA INDEPENDIENTE |
| `sev` | SEV | 1,414 | 1989 | SIETE ESTRELLAS VERDES |
| `app` | APP | 1,410 | 1993 | AGRUPACION PALENTINA POPULAR |
| `arcoiris` | ARCOIRIS | 1,407 | 1993 | ARCOIRIS |
| `pvpa` | PVPA | 1,375 | 1993 | LOS VERDES DEL PAIS ALICANTINO |
| `mv` | MV | 1,339 | 1989 | MOVIMIENTO VERDE |
| `atf` | ATF | 1,159 | 1993 | ASAMBLEA TINERFEÑA |
| `coa` | COA | 1,041 | 1989 | COALICION ALICANTINISTA ALICANTON |
| `lg` | LG | 996 | 1993, 1996, 2004 | LA GENTE; PARTIDO DE LA GENTE |
| `up-can` | UP-CAN | 980 | 2000 | UNIDAD PROGRESISTAS DE CANARIAS |
| `pee-lv` | PEE-(LV) | 951 | 1989 | PARTIDO ECOLOGISTA DE EUSKADI (LISTA VERDE) |
| `r-x-c` | R. X C. | 900 | 1989 | RADICALES POR CANTABRIA |
| `fpe` | FPE | 862 | 1993 | FRENTE PROGRESISTA DE ESPAÑA |
| `alas` | ALAS | 741 | 1996, 2000 | AGRUPACION LIBERAL AUTONOMISTA Y SOCIAL |
| `pcn` | PCN | 722 | 1996 | PARTIDO CANARIO NACIONALISTA |
| `prb` | PRB | 676 | 1989, 1993 | PARTIDO RADICAL BALEAR |
| `upra` | UPRA | 651 | 1996 | UNION PROVINCIAL ALICANTINA |
| `csd-l` | CSD-L | 650 | 2000 | COALICION SOCIAL DEMOCRATA Y LIBERAL |
| `plrv` | plRV | 645 | 2008 | PER LA REPUBLICA VALENCIANA |
| `un` | UN | 632 | 2000, 2004 | UNION NACIONAL |
| `uad` | UAD | 627 | 1996 | UNIDAD ANDALUZA DEMOCRATICA |
| `fde` | FDE | 613 | 2004 | FRENTE DEMOCRATICO ESPAÑOL |
| `adec` | ADEC | 596 | 1996 | ACCION DEMOCRATICA CIUDADANA |
| `udla` | UDLA | 594 | 1993 | UNION DE AUTONOMIAS |
| `ae-aic` | AE-AIC | 586 | 1986 | AGRUPACION ELECTORAL"AGRUP INDEPENDIENTE DE CEUTA" |
| `conceyu` | CONCEYU | 528 | 1993 | CONCEYU INDEPENDIENTE D'ASTURIES |
| `tagoror` | TAGOROR | 469 | 1989 | TAGOROR O ASAMBLEA CONEJERA DE LANZAROTE |
| `piap` | PIAP | 466 | 1993 | PARTIDO DE INTEGRACION POR ALMERIA Y SUS PUEBLOS |
| `abe` | ABE | 416 | 1993 | ALTERNATIVA BALEAR ESPAÑOLA |
| `pitrcg` | PITRCG | 409 | 1993 | PART. POLITICO INDEPENDIENTE TOLERANTE REFERENDATA |
| `if` | IF | 303 | 1993 | INDEPENDIENTES FEDERADOS DE ARAGON |
| `lae` | LAE | 296 | 1996 | LIGA AUTONOMA ESPAÑOLA |
| `p-tagoror` | P. TAGOROR | 278 | 1993 | PARTIDO TAGOROR |
| `dsa` | DSA | 265 | 1996 | DINAMICA SOCIAL ARAGONESA |
| `mces` | MCES | 244 | 1993 | MONARQUIA CRISTIANA ESPAÑOLA SOCIALDEMOCRATA |
| `piz` | PIZ | 215 | 1996 | PARTIDO INTERZAMORANO |
| `fuerza-civica` | FUERZA CÍVICA | 115 | 2023 | FUERZA CÍVICA |
| `n-som` | N som | 105 | 2008 | NOSALTRES SOM |
| `us` | US | 98 | 1993 | UNION PROGRESISTA SORIANA |
| `pdep` | PDEP | 85 | 2000 | PARTIDO DEMOCRATICO DEL PUEBLO |
| `agruci` | AGRUCI | 79 | 2008 | AGRUPACION CIUDADANA |
| `gphae` | GPHAE | 52 | 2004 | GRUPO POLITICO HONRADEZ ABSOLUTA ESPAÑOLA |
| `ince` | INCE | 42 | 1993 | INICIATIVA POR CEUTA |

Adicionalmente existen **8** filas en `silver.party` sin resultados nacionales en `gold.result_by_area (level='national')` (`lki-emk`, `ccl`, `freixes`, `afit`, `ccv`, `eh`, `phache`, `dne`), que también permanecen `NULL`.

## 7. Comandos ejecutados y validaciones

```bash
# Inventario y verificación antes/después en Postgres
docker compose exec -T db psql -U votoscope -d votoscope -c "SELECT count(*) FILTER (WHERE color IS NULL OR color='') FROM silver.party;"

# Identificación visual antes/después con Chrome headless
'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' --headless=new --disable-gpu --no-sandbox --user-data-dir=/tmp/chrome-color-1 --dump-dom http://localhost:3000/elecciones/12

# Aplicación en una sola transacción + refresco gold
docker compose exec -T db psql -U votoscope -d votoscope -v ON_ERROR_STOP=1 -f - < apply_colors.sql
cd ingestor && uv run ingestor refresh-gold

# Tests y gates del repositorio
cd web && pnpm test
./init.sh
```

- `cd web && pnpm test`: **101 passed, 0 failed (`node --env-file-if-exists=.env.local --test`)**
- `./init.sh`: **exit 0 (`[OK] harness ready`: ruff check, ruff format, 381 pytest, 101 web tests, web lint, alembic check)**
