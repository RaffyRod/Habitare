# U5 · Diego Inversión

| Campo         | Valor                                                 |
| ------------- | ----------------------------------------------------- |
| Username      | `diego`                                               |
| Password      | `diego123`                                            |
| Rol           | `operator`                                            |
| Display       | Diego Inversión                                       |
| Mora          | **Sin acceso**                                        |
| Permisos seed | Dashboard, Mantenimientos · `maintenance.view/create` |
| App           | `http://127.0.0.1:5173`                               |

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

- **Persona**: diego · YYYY-MM-DD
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

- **Persona**: diego · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/mantenimientos`
- `/perfil`

## Misión

Operas **inversión / mantenimiento**. Atacas que mora **no contamine** gastos de mantenimiento ni Contabilidad de inversión, y que tu rol no filtre hacia `/mora`.

## Superficie de ataque

| Módulo                | Qué miras                                           |
| --------------------- | --------------------------------------------------- |
| `/mantenimientos`     | Altas, estados, montos                              |
| `/mora`               | Debe estar prohibido                                |
| `/ganancias`          | Sin acceso o sin mezclar mora en gasto de inversión |
| Nav / deep link / API | ACL negativa                                        |

## Edge cases que debes forzar

1. Nav sin Mora; deep link `/mora` redirige.
2. Token diego: POST mora / PUT % / PATCH mora-status → 403/4xx.
3. Crear mantenimiento de monto alto el mismo día que hay moras cobradas: Contabilidad (vista admin) no debe sumar mora como “inversión”.
4. Intentar abrir Historial/Notificaciones si no tienes página → deny.
5. Tras logout, back-button no revive sesión en rutas ajenas.

## Cómo reportar defectos

Cualquier acceso a mora o mezcla mora↔mantenimiento en totales = HIGH/CRITICAL.

```md
### HIGH · gasto mantenimiento aparece mezclado con mora cobrada en card X
```

## Mejoras que debes sugerir

- Etiquetas claras en Contabilidad: “Mantenimiento” vs “Mora cobrada” vs “Alquiler”.
- Si un inmueble tiene mora emitida, badge opcional en mantenimiento (solo lectura para roles con ambas páginas).

## No debe ocurrir

- Entrar a Cola de mora.
- Que un parte de mantenimiento “pague” o anule mora implícitamente.

## Checklist

- [ ] ACL nav + deep link + API
- [ ] Sin contaminación mora/mantenimiento (o bug reportado)
- [ ] ≥1 defecto o mejora
