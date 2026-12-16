# U12 · Helen English

| Campo    | Valor                                 |
| -------- | ------------------------------------- |
| Username | `helen`                               |
| Password | `helen123`                            |
| Rol      | `admin`                               |
| Display  | Helen English                         |
| Mora     | Admin en locale EN                    |
| App      | `http://127.0.0.1:5173` · Config → EN |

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

- **Persona**: helen · YYYY-MM-DD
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

- **Persona**: helen · módulo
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

Atacas **i18n de Cola de mora y chrome relacionado**. Cero literales ES hardcodeados en UI EN. Labels, toasts, KPIs, filtros, modales password, errores API traducidos o mapeados.

## Superficie de ataque

| Módulo           | Qué miras                                              |
| ---------------- | ------------------------------------------------------ |
| `/configuracion` | Switch EN                                              |
| `/mora`          | Title Late-fee queue, Save %, Dismissed, Issue, toasts |
| `/historial`     | Status Collected / Dismissed                           |
| Errores          | Mensajes 401/403/409 en UI                             |

## Edge cases que debes forzar

1. Locale EN: heading `/mora` = Late-fee queue (o key i18n), no “Cola de mora”.
2. Botones Save %, Mark collected, Dismiss, Issue / Re-issue.
3. Toast tras guardar % y tras cobrada en inglés.
4. Filtros All / Issued / Collected / Dismissed.
5. Modal password: title + hint + Confirm en EN; `label` asociado al input.
6. Meses en periodo: ¿quedan en español (“noviembre”)? Si sí → defecto MEDIUM o mejora (Intl).
7. Recargar en EN: locale persiste.
8. Mezcla EN UI + error API en español crudo → reportar inconsistencia.

## Cómo reportar defectos

```md
### MEDIUM · toast “Mora emitida · PDF guardado” hardcode ES en locale EN

### LOW · monthLabel noviembre no respeta EN
```

## Mejoras que debes sugerir

- `monthLabel` vía `Intl.DateTimeFormat(locale)`.
- Catálogo de errores API con códigos → mensajes i18n en cliente.
- Screenshot checklist EN en CI (qa_i18n).

## No debe ocurrir

- Chrome acentuado ES con locale EN en rutas críticas mora.
- Botones sin `t(...)`.

## Checklist

- [ ] EN cobertura `/mora` chrome
- [ ] Toasts/modales
- [ ] Persistencia locale
- [ ] ≥1 defecto o mejora i18n
