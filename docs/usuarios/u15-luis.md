# U15 · Luis Bajas

| Campo    | Valor                                         |
| -------- | --------------------------------------------- |
| Username | `luis`                                        |
| Password | `luis123`                                     |
| Rol      | `admin`                                       |
| Display  | Luis Bajas                                    |
| Mora     | Bajas inquilino · anular · estados terminales |
| App      | `http://127.0.0.1:5173`                       |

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

- **Persona**: luis · YYYY-MM-DD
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

- **Persona**: luis · módulo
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

Atacas **bajas, anulaciones y estados terminales**. Inquilino inactivo no debe seguir elegible. Recibo anulado vs mora cobrada. `cobrada` irreversible. `anulada` y unique parcial.

## Superficie de ataque

| Módulo        | Qué miras                                   |
| ------------- | ------------------------------------------- |
| `/inquilinos` | Desactivar con password                     |
| `/historial`  | Anular recibos; editar mora (admin)         |
| `/mora`       | Elegibles tras baja; cobrada locked         |
| API           | Unique WHERE status ≠ anulada; transiciones |

## Edge cases que debes forzar

1. Desactivar inquilino con mora **emitida** → ¿sigue en seguimiento? ¿sale de elegibles? Documentar; si sigue elegible = HIGH.
2. Desactivar sin mora → no aparece en elegibles.
3. Intentar cobrada→emitida (mora-status y Historial) → ≥400.
4. Intentar cobrada→anulada → ¿permitido? Hoy no en UpdateNotification mora — reportar si negocio necesita undo.
5. Anular recibo de alquiler del periodo: ¿vuelve elegible con mora ya cobrada?
6. Si marcas notificación anulada (kinds no mora o vía DB): nueva mora del periodo permitida (unique).
7. Baja + reactivar: elegibilidad vuelve si due≥5 y sin pago.

## Cómo reportar defectos

```md
### HIGH · inquilino isActive=false sigue en listMoraEligible

### PRODUCT · cobrada irreversible sin anulada admin
```

## Mejoras que debes sugerir

- Flujo admin “Revertir cobrada” con password + audit.
- Al dar de baja: diálogo “hay N moras emitidas — ¿desestimar en lote?”.
- Política escrita: recibo anulado vs mora.

## No debe ocurrir

- Inactivos en cola elegible con Generar.
- Reabrir cobrada sin control.
- Violación unique activo tras “anular mal”.

## Checklist

- [ ] Baja saca de elegibles
- [ ] Cobrada no reabre
- [ ] Unique / anulada entendido
- [ ] ≥1 defecto o mejora (ideal: undo cobrada)
