---
type: "Referencia"
title: "Arnés de desarrollo y flujo SDD"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-4a90c66d59f3f5406cc7b96c
    resource: repo://.agents/specs.md
  - id: openwiki-source-949094a339b2d493d355ccde
    resource: repo://.opencode/agents/leader.md
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-ee52c556bbc9e82811901d66
    resource: repo://harness.config.json
  - id: openwiki-source-59e71cf7486adf7c38537590
    resource: repo://init.sh
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Arnés de desarrollo y flujo SDD

El repositorio no se trabaja «a ratos»: tiene una cola explícita, un proceso por feature y dos paradas obligatorias para revisión humana. El arnés vive en la raíz y es parte de la constitución del proyecto.

## La cola de trabajo

`feature_list.json` es la única cola. Cada feature declara `id`, `name`, `title`, `description`, `acceptance` y `status`; las que llevan `sdd: true` (o lo heredan de `sdd.default`) pasan por spec. Los estados válidos son `pending`, `spec_ready`, `in_progress`, `done` y `blocked`. Se trabaja **una sola feature a la vez** y en orden de `id`; una feature bloqueada bloquea a sus sucesoras. Las features de una misma iniciativa forman una épica y se entregan como un stack de PRs, una rama y un PR por feature.

La acceptance es comportamiento observable, no «migración creada» ni «endpoint añadido». Cuando el trabajo no se puede dividir en un corte demoable, el spec lo declara como enabler y explica por qué.

## El spec antes del código

Una feature `sdd: true` recibe `specs/<NNN>_<name>/` con `requirements.md`, `design.md` y `tasks.md`; `tests.md` lo añade después el generador de tests. El nombre usa el id a tres dígitos y el `name` de la cola.

- `requirements.md` usa EARS estricto: cada requisito tiene id estable `R<n>`, un solo `MUST`/`MUST NOT` y una forma fija (ubicuo, evento, estado, opcional o no deseado). Cada `acceptance` de la cola se mapea a al menos un `R<n>`.
- `design.md` decide ficheros, firmas, excepciones, alternativas descartadas y, si se toca el modelo, los tres sitios que deben quedar sincronizados.
- `tasks.md` es una lista ordenada de tareas con checkbox; la primera es un walking skeleton y cada tarea referencia al menos un `R<n>`.

El spec se escribe **antes** de tocar código y se para en `spec_ready`. El humano lo lee y aprueba; solo entonces el `leader` pasa a `in_progress`. Cambiar un spec ya aprobado exige una enmienda aprobada, nunca una decisión silenciosa durante la implementación.

## Subagentes y propiedad

El trabajo se reparte entre agentes con permisos disjuntos:

| Agente | Rol |
| --- | --- |
| `leader` | Orquesta, descompone, decide el siguiente paso. No edita código de `ingestor/` ni `web/` |
| `spec-author` | Escribe los tres ficheros del spec. No toca código ni tests |
| `test-generator` | Crea y modifica exclusivamente tests, fixtures y expectativas; produce RED y el contrato `progress/tests_<name>.md` |
| `implementer` | Implementa la feature aprobada hasta GREEN. Nunca crea ni edita tests |
| `reviewer` | Revisa en solo lectura la trazabilidad, el RED/GREEN y la integridad de los tests |
| `github-handler` | Ejecuta operaciones de git/GitHub aprobadas; responde solo `OK` o `KO` |

La secuencia canónica es `leader → test-generator → leader → implementer → reviewer`. Nadie se salta el handoff: el implementador recibe el contrato completo, reproduce el RED y hace el mínimo cambio para GREEN. Si falta cobertura, se pide al generador; no se inventa.

## Las dos puertas humanas

1. **Antes de implementar**: el spec queda en `spec_ready` y espera el «aprobado» explícito.
2. **Antes de commitear**: con el reviewer satisfecho, los cambios se quedan en el working tree sin commit. El usuario los revisa y da su OK; entonces se hacen commits atómicos.

Nunca se commitea sin ese OK, y nunca se pushea por cuenta propia. El commiteo es el paso final del flujo, no una tarea paralela. Los agentes pueden inspeccionar (`git status`, `git diff`, `git log`, `gh pr view`), pero no hacer fetch, rama, stage, commit, push ni PR sin permiso explícito.

## Verificación ejecutable

<!-- openwiki: broken internal link [/openwiki/operations/quality-gates.md] link "/openwiki/operations/quality-gates.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`./init.sh` es el gate objetivo: valida el arnés y `feature_list.json`, comprueba specs, ejecuta ruff, pytest, los tests y lint de la web y `alembic check`, según `harness.config.json`. Un cierre de feature exige `./init.sh` en verde. Los detalles de qué cubre cada capa están en [pruebas y puertas de calidad](/openwiki/operations/quality-gates.md).

## Estado y cierre

`progress/current.md` es el estado vivo de la sesión y se actualiza mientras se trabaja, no al final. `progress/history.md` es la bitácora append-only de sesiones cerradas. El cierre tiene un protocolo fijo: `./init.sh` verde, feature a `done` solo con reviewer aprobado y OK del usuario, resumen movido a `history.md`, `current.md` vaciado, commits atómicos y ningún temporal ni TODO suelto. Si el commit falla, se restaura el estado anterior y no se cierra la sesión.

Los comandos `/next-feature` y `/close-session` envuelven el arranque de la siguiente feature y el protocolo de cierre. Los docs de contexto por tema (`.agents/`) y los `AGENTS.md` anidados son la constitución: cualquier propuesta que los contradiga debe discutirse y actualizarlos, no rodearlos.
