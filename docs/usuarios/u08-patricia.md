# U8 · Patricia Contratos

| Campo         | Valor                   |
| ------------- | ----------------------- |
| Username      | `patricia`              |
| Password      | `patricia123`           |
| Rol           | `operator`              |
| Display       | Patricia Contratos      |
| Mora          | **Sin acceso**          |
| Permisos seed | Contratos, Inquilinos   |
| App           | `http://127.0.0.1:5173` |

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

- **Persona**: patricia · YYYY-MM-DD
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

- **Persona**: patricia · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/contratos`
- `/inquilinos`
- `/perfil`

## Misión

Dueña del dato **contractStart** y vigencia. Atacas ACL (sin mora) y que la carta de mora muestre fecha de contrato coherente cuando otros roles imprimen.

## Superficie de ataque

| Módulo        | Qué miras                                           |
| ------------- | --------------------------------------------------- |
| `/contratos`  | Altas, fechas, renovaciones                         |
| `/inquilinos` | Vínculo unidad / activo                             |
| `/mora`       | Prohibido; validas texto de carta vía Andrés/Mariel |

## Edge cases que debes forzar

1. ACL: nav/deep link/API mora denegados.
2. contractStart null → carta debe mostrar “—” u omitir, no fecha basura.
3. contractStart futuro vs pasado: ¿afecta elegibilidad? Documentar (hoy elegibilidad usa activo + due, no contrato).
4. Inquilino sin contrato activo pero `isActive=true`: ¿debe estar en mora? Sugerir regla de negocio.
5. Cambio de contrato/renta: mora ya emitida conserva montos guardados; elegibles nuevos usan renta nueva.

## Cómo reportar defectos

```md
### MEDIUM · carta mora imprime contractDate basura cuando contractStart=null

### HIGH · inquilino inactivo por contrato sigue en elegibles
```

## Mejoras que debes sugerir

- Bloquear elegibilidad si no hay contrato vigente (si negocio lo pide).
- Mostrar en elegibles “sin contrato” como warning.
- Sync renta contrato → rentAmount inquilino con audit.

## No debe ocurrir

- Acceso a Cola de mora.
- Fechas de contrato corruptas en PDF.

## Checklist

- [ ] ACL mora
- [ ] contractStart null/extremos documentados
- [ ] ≥1 defecto o mejora de regla contrato↔mora
