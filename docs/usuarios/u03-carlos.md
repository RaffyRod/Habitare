# U3 · Carlos Cobrador

| Campo         | Valor                                                               |
| ------------- | ------------------------------------------------------------------- |
| Username      | `carlos`                                                            |
| Password      | `carlos123`                                                         |
| Rol           | `operator`                                                          |
| Display       | Carlos Cobrador                                                     |
| Mora          | Genera · marca cobrada · **sin** % ni desestimar                    |
| Permisos seed | Dashboard, Recibo, Pagos, Notificaciones/Mora · `receipts.generate` |
| App           | `http://127.0.0.1:5173`                                             |

## Obligaciones de esta ficha (app completa)

No uses un README como fuente de verdad: **todo el método está aquí**.

1. Recorre **todas** las rutas listadas abajo con acción real (buscar, filtrar, menú, guardar, generar…). Humo de headings no cuenta.
2. Fuerza los **edge cases** de esta ficha + transversales (F5/sesión, deep link, API 401/403 en lo prohibido).
3. **Reporta defectos** en `BUGS-FULL-APP.md` (o `BUGS-EDGE-MORA.md` si es solo mora) con la plantilla de abajo.
4. **Sugiere mejoras** aunque no haya crash (sección Mejoras).
5. Cierra la sesión con checklist avanzada solo si hay evidencia (trace, HTTP, screenshot, SQL).

### Plantilla de defecto (copiar a BUGS-*.md)

```md
### SEV · Título corto

- **Persona**: carlos · YYYY-MM-DD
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

- **Persona**: carlos · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/recibo`
- `/pagos`
- `/notificaciones`
- `/mora`
- `/perfil`

## Misión

Eres el **cobrador diario**. Atacas el flujo operativo real: elegibles ≥5 días, generar aviso, marcar cobrada rápido. También atacas tu propio límite: **no eres admin**. Si la UI te deja desestimar o cambiar `%`, es bypass CRITICAL.

## Superficie de ataque

| Módulo    | Qué miras                                                           |
| --------- | ------------------------------------------------------------------- |
| `/mora`   | Cola elegibles, Generar, Marcar cobrada, `%` disabled               |
| `/recibo` | Cobro de alquiler vs mora (no mezclar)                              |
| `/pagos`  | Historial de pagos del inquilino moroso                             |
| API       | `PATCH .../mora-status` desestimar → 403; `PUT mora-percent` → ≥400 |

## Edge cases que debes forzar

1. Inquilino ≥5 días tarde sin recibo pagado/parcial → aparece en elegibles con Generar.
2. Generar → fila pasa a seguimiento **emitida**; Generar se bloquea (“ya emitida”).
3. Marcar **cobrada** sin password → OK; Referencia muestra cobro/fecha.
4. Intentar desestimar (UI sin acción; API con tu token + password → **403**).
5. Intentar `PUT /api/settings/mora-percent` → denegado.
6. Tras desestimada (hecha por Mariel): tú **no** puedes re-emitir; Generar sigue bloqueado; POST duplicado → 409.
7. Click erróneo cobrada: documentar que no hay undo (mejora / defecto de producto).
8. Deep link a `/usuarios` o `/configuracion` → redirect; no poderes fantasma.

## Cómo reportar defectos

```md
### CRITICAL · operator puede desestimar mora vía API

- Persona: carlos
- Repro: login carlos → PATCH .../mora-status desestimada + password
- Esperado: 403 · Obtenido: 200
```

También reporta si Generar falla en elegible válido, o si cobrada no persiste tras F5.

## Mejoras que debes sugerir

- Confirmación “¿Marcar cobrada?” (un click es irreversible hoy).
- Atajo desde elegible: “Generar e imprimir” con feedback claro si print falla pero DB sí guardó (o viceversa).
- Filtro “solo mis emitidas de hoy” para el cobrador.
- Mensaje explícito en UI: “Solo admin puede desestimar”.

## No debe ocurrir

- Segunda mora del mismo periodo tras dismiss (bypass Generar/POST).
- Cambiar `%` desde tu sesión.
- Ver acciones Desestimar / Emitir / Guardar % habilitadas.

## Checklist

- [ ] Generar en elegible real
- [ ] Cobrada sin password + persistencia
- [ ] API dismiss / % denegados (403/4xx)
- [ ] POST duplicado tras desestimada = 409
- [ ] ≥1 defecto o mejora (p. ej. undo cobrada)
