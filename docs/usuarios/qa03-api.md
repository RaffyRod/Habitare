# QA3 · API-Edges

| Campo    | Valor                                           |
| -------- | ----------------------------------------------- |
| Username | `qa_api`                                        |
| Password | `qa_api123`                                     |
| Rol      | `admin`                                         |
| Display  | QA3 API-Edges                                   |
| Mora     | HTTP schemas · ACL · carreras · 409/400/401/403 |
| Suite    | `e2e/web/personas-edge-mora.e2e.ts`             |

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

- **Persona**: qa_api · YYYY-MM-DD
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

- **Persona**: qa_api · módulo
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

Atacas la **API como superficie primaria** (UI es secundaria). Schemas Zod, roles, password, unique parcial, optimistic lock `expectedStatus`, Historial PATCH vs `mora-status`.

## Superficie de ataque

| Endpoint                                   | Ataques                                           |
| ------------------------------------------ | ------------------------------------------------- |
| `PUT /api/settings/mora-percent`           | rol, password, rango 0–100, audit uuid            |
| `PATCH /api/notifications/:id/mora-status` | transiciones, 403 operator, 401 bad pwd, 409 race |
| `POST /api/notifications`                  | dup periodo incl. desestimada → 409               |
| `PATCH /api/notifications/:id`             | cobrada→emitida bloqueada; mora transitions       |

## Edge cases que debes forzar

1. Operator (`carlos`) dismiss → 403; PUT % → ≥400.
2. emitida→emitida / cobrada→emitida → ≥400.
3. Historial PATCH cobrada→emitida + password admin → ≥400.
4. emitida→desestimada sin password → 4xx; password wrong → 401; OK → 200 + statusChangedByUsername.
5. Tras desestimada, POST otra mora mismo tenant/periodo → **409**.
6. Carrera: dos PATCH cobrada en paralelo con expectedStatus (segundo → 409 Conflict).
7. Body Zod inválido (status “foo”, pct 101) → 400 VALIDATION.
8. kind≠mora en mora-status → 400.
9. Token ausente → 401.

## Cómo reportar defectos

```md
### CRITICAL · operator dismiss 200

### HIGH · POST tras desestimada 201 (rompe unique de negocio)

### HIGH · carrera sin 409 (last write wins silencioso)
```

Incluye status, body, headers Authorization (redacta token en docs públicos).

## Mejoras que debes sugerir

- Exponer `expectedStatus` en body de mora-status desde UI para lock explícito.
- Código de error estable `MORA_PERIOD_CONFLICT` además del message.
- OpenAPI/snippet en docs para el panel QA.
- entityType audit `notification` en vez de `settings` para mora-status.

## No debe ocurrir

- 500 en flujos de validación.
- Bypass ACL por endpoint “hermano” (Historial vs mora-status).
- Dup activo mismo periodo.

## Checklist

- [x] PUT % ACL operator
- [x] Transiciones ilegales + cobrada→emitida
- [x] Dup tras desestimada 409
- [x] Password incorrecta 401
- [ ] Carrera 409 demostrada E2E paralelo
- [ ] ≥1 mejora API documentada
