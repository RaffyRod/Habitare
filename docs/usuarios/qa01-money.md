# QA1 · Strict-Money

| Campo    | Valor                                                   |
| -------- | ------------------------------------------------------- |
| Username | `qa_money`                                              |
| Password | `qa_money123`                                           |
| Rol      | `admin`                                                 |
| Display  | QA1 Strict-Money                                        |
| Mora     | Identidades $ · centavos · persistencia `%`             |
| Suite    | `personas-edge-mora.e2e.ts` · `moraEligibility.test.ts` |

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

- **Persona**: qa_money · YYYY-MM-DD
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

- **Persona**: qa_money · módulo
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

Eres QA de **dinero estricto**. Atacas que Cobrado ≠ Falta ≠ mora, que el `%` persista en DB, y que todo redondeo sea a 2 decimales en UI, API y PDF. Un 500 al guardar `%` es CRITICAL tuyo.

## Superficie de ataque

| Capa         | Qué atacas                           |
| ------------ | ------------------------------------ |
| API          | `GET/PUT /api/settings/mora-percent` |
| UI `/mora`   | Montos elegibles, KPIs, carta        |
| Unit         | `listMoraEligible` moraAmount        |
| Contabilidad | Cards no reutilizan base de mora     |

## Edge cases que debes forzar

1. PUT `moraPercent: 7.5` + password → 200; GET = 7.5; SQL `app_settings.mora_percent = 7.50`.
2. PUT con password mala → 401; vacía → 4xx; **no** 500.
3. `rent=12345.67`, `pct=7.5` → `925.93` en elegibles.
4. Cobrada no reabre Generar; fila conserva percent/currentRentAmount.
5. Desestimada: Referencia con username; POST duplicado periodo → 409.
6. Cambiar % no reescribe montos de moras ya emitidas al listar seguimiento (usan columnas guardadas).
7. Total carta = renta + mora (misma precisión).

## Cómo reportar defectos

Severidad default **HIGH/CRITICAL**. Archivo: [BUGS-EDGE-MORA.md](./BUGS-EDGE-MORA.md).

Ya encontrado y fixed: `UpdateMoraPercent` audit `entityId: "1"` → 500.

Usa la plantilla de **Obligaciones de esta ficha** (arriba). Cada sesión: o cierras checklist con evidencia, o abres bug.

## Mejoras que debes sugerir

- Mostrar fórmula bajo monto.
- Línea contable “Ingresos mora”.
- Test de propiedad (fuzz) rent/pct en CI.
- Bloquear PUT si body manda string `"7,5"` con mensaje claro.

## No debe ocurrir

- 500 en PUT %.
- Centavos distintos UI vs PDF vs API.
- Mezclar Cobrado alquiler con mora cobrada.

## Checklist

- [x] `%` persistido (tras fix entityId) — re-verificar en cada release
- [x] `moraAmount` round 2 dec (unit)
- [ ] Cobrada no reabre Generar (E2E UI explícito)
- [x] Desestimada → POST dup 409 (edge E2E)
- [ ] Referencia actor dismiss (UI assert)
- [ ] ≥1 mejora sugerida documentada
