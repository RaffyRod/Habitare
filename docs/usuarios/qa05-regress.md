# QA5 · Regression

| Campo    | Valor                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| Username | `qa_regress`                                                                  |
| Password | `qa_regress123`                                                               |
| Rol      | `admin`                                                                       |
| Display  | QA5 Regression                                                                |
| Mora     | No reabrir bugs Bugbot / edge · suites verdes                                 |
| Suites   | `mora.e2e.ts`, `mora-personas.e2e.ts`, `personas-edge-mora.e2e.ts`, unit mora |

## Obligaciones de esta ficha (app completa)

### Postura crítica (siempre al lanzar)

Actúas como **QA hostil / auditor escéptico**, no como usuario complaciente.

- Asume defectos hasta demostrar lo contrario con evidencia (HTTP, `data-value`, SQL, screenshot, trace).
- Prioriza **dinero, ACL, SSOT de periodos y estados** sobre cosméticos.
- Explora edges de forma **exhaustiva**: vacío/null/0/negativos, unicode/XSS/NUL, fechas límite (día 1/30, mes 1/12, año actual±5, futuro), doble submit, race, F5, deep link, paginación, i18n EN, viewport ~390px, tray/modales que interceptan clicks.
- Cruza UI ↔ API ↔ Historial/Audit cuando el módulo toque dinero o permisos.
- **Prohibido** cerrar con "parece bien" o solo humo de headings: documenta ≥1 defecto **o** ≥1 mejora con repro; si no hay hallazgo, lista qué atacaste y qué quedó fuera de alcance.
- Si algo "funciona" de milagro, busca el bypass (endpoint hermano, rol incorrecto, PATCH vs POST, confirm cancelado).

No uses un README como fuente de verdad: **todo el método está aquí**.

1. Recorre **todas** las rutas listadas abajo con acción real (buscar, filtrar, menú, guardar, generar…). Humo de headings no cuenta.
2. Fuerza los **edge cases** de esta ficha de forma **exhaustiva** + transversales (F5/sesión, deep link, API 401/403 en lo prohibido).
3. **Reporta defectos** en `BUGS-FULL-APP.md` (o `BUGS-EDGE-MORA.md` si es solo mora) con la plantilla de abajo.
4. **Sugiere mejoras** aunque no haya crash (sección Mejoras).
5. Cierra la sesión con checklist avanzada solo si hay evidencia (trace, HTTP, screenshot, SQL).

### Plantilla de defecto (copiar a BUGS-*.md)

```md
### SEV · Título corto

- **Persona**: qa_regress · YYYY-MM-DD
- **Módulo**: /ruta o METHOD /api/...
- **Repro**: pasos 1…n
- **Esperado** vs **Obtenido**
- **Evidencia**: status HTTP, screenshot, trace, SQL
- **Impacto**: dinero / ACL / UX / i18n
- **Estado**: abierto | fixed | wontfix
```

Severidades: **CRITICAL** dinero/ACL/500 · **HIGH** estado inconsistente o PDF falso · **MEDIUM** UX/i18n/a11y · **LOW** cosmético.

### Plantilla de mejora

```md
### Mejora · Título

- **Persona**: qa_regress · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/inquilinos`
- `/contratos`
- `/recibo`
- `/notificaciones`
- `/mora`
- `/historial`
- `/pagos`
- `/mantenimientos`
- `/ganancias`
- `/configuracion`
- `/acciones`
- `/personal`
- `/usuarios`
- `/perfil`

## Misión

Atacas **regresión**. Cada fix (entityId %, reprint due, unique 0023, ACL dismiss) debe tener un test que falle si vuelve. No das por cerrado un smoke de pantallas.

## Superficie de ataque

| Capa        | Qué atacas                                                               |
| ----------- | ------------------------------------------------------------------------ |
| Migraciones | `0022_notification_mora`, `0023_notification_period_unique`              |
| Unit        | UpdateMoraStatus, CreateNotification, UpdateMoraPercent, moraEligibility |
| E2E         | multi-rol, personas, **edges**                                           |
| Historial   | Transiciones mora siguen bloqueadas                                      |

## Edge cases / regresiones a re-probar

1. PUT % no 500 (audit uuid) — `UpdateMoraPercent.test` + edge E2E.
2. reprint due/días no hardcode — code review + E2E print stub si existe.
3. desestimada bloquea Generar UI y POST 409.
4. Unique parcial: dos activas mismo periodo imposibles.
5. Operator dismiss 403; bad password 401.
6. cobrada→emitida bloqueada (mora-status + Historial).
7. Typecheck / vitest limpios en archivos mora.
8. Full-app 26 personas sigue verde **después** de edges (no basta solo humo).

## Cómo reportar defectos

Cualquier regresión de ítem fixed en [BUGS-EDGE-MORA.md](./BUGS-EDGE-MORA.md) = **CRITICAL/HIGH** con link al bug original.

```md
### CRITICAL · REGRESSION · PUT mora-percent vuelve a 500

- Persona: qa_regress
- Antes: fixed entityId actorUserId
- Ahora: …
```

## Mejoras que debes sugerir

- Job CI que corra `personas-edge-mora` en cada PR que toque `**/mora*` o `UpdateMora*`.
- Lista “bugs fixed → test id” en este mismo MD.
- Prohibir merge si solo pasó full-app humo sin edges cuando el diff es mora.

## Mapa fix → test

| Fix                       | Test de regresión                     |
| ------------------------- | ------------------------------------- |
| Audit entityId %          | `UpdateMoraPercent.test.ts`, edge QA1 |
| Dup periodo / desestimada | CreateNotification tests, edge QA3    |
| ACL operator              | edge Carlos, mora.e2e PUT             |
| Eligibility desestimada   | `moraEligibility.test.ts`             |
| Reprint due               | (añadir E2E stub print si falta)      |

## No debe ocurrir

- “Verde” solo con walk de headings.
- Reintroducir entityId `"1"` o daysLate=5 fijo.

## Checklist

- [ ] Migraciones 0022+0023 aplicadas en env
- [ ] Unique parcial verificado
- [ ] E2E mora + personas + **edge** verdes
- [ ] Unit UpdateMora* / CreateNotification / eligibility / UpdateMoraPercent
- [ ] Typecheck limpio
- [ ] ≥1 mejora de CI/proceso documentada
