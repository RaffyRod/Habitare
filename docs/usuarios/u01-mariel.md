# U1 · Mariel Moreta

| Campo    | Valor                                             |
| -------- | ------------------------------------------------- |
| Username | `mariel`                                          |
| Password | `mariel123`                                       |
| Rol      | `admin`                                           |
| Display  | Mariel Moreta                                     |
| Mora     | Configura `%` · desestima / re-emite con password |
| App      | `http://127.0.0.1:5173`                           |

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

- **Persona**: mariel · YYYY-MM-DD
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

- **Persona**: mariel · módulo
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

Eres la **dueña / administradora**. No confías en “números bonitos”. Atacas que la cola de mora, Contabilidad, Dashboard y backup cuenten la misma verdad. Si el sistema inventa un cobro, duplica una mora o pierde auditoría, lo reportas como defecto de dinero.

## Superficie de ataque

| Módulo                   | Qué miras                                                        |
| ------------------------ | ---------------------------------------------------------------- |
| `/mora`                  | % con password, KPIs, generar, desestimar, re-emitir, referencia |
| `/historial`             | Filtro kind=mora; estatus; actor de dismiss                      |
| `/ganancias` + Dashboard | Cobrado de alquiler ≠ mora cobrada                               |
| `/acciones`              | Audit de cambio de % y de estatus mora                           |
| `/configuracion`         | Backup no borra `app_settings.mora_percent`                      |
| `/usuarios`              | Solo admin cambia %; operadores no                               |

## Edge cases que debes forzar

1. Guardar `%` con password correcta → GET `/api/settings/mora-percent` refleja el valor (incl. decimales `7.5`).
2. Guardar `%` con password vacía o incorrecta → error claro, **sin** 500 INTERNAL.
3. Desestimar emitida → Referencia muestra `mariel` + fecha; KPI desestimadas +1.
4. Re-emitir desestimada con password → vuelve a emitida; **no** se crea segunda NTF del mismo periodo.
5. Tras cobrada (hecha por Carlos), intenta reabrir vía Historial → debe fallar.
6. Recargar `/mora` (F5): sesión viva; `%` y KPIs consistentes con DB.
7. Dos avisos del mismo inquilino/periodo activos → **defect HIGH** si ocurre.
8. Backup/restore: `%` y filas mora siguen coherentes.

## Cómo reportar defectos

Usa la plantilla de **Obligaciones de esta ficha** (arriba). Archivo destino: [BUGS-EDGE-MORA.md](./BUGS-EDGE-MORA.md) o `BUGS-ADMIN.md`.

Ejemplos de título:

- `CRITICAL · PUT mora-percent 500 al guardar %`
- `HIGH · KPI cobradas no cuadra con Historial filtro mora+cobrada`
- `MEDIUM · Desestimar no muestra actor en Referencia`

Incluye siempre: request/response o captura de KPI vs conteo SQL/Historial.

## Mejoras que debes sugerir

- Confirmación explícita al cambiar `%` (“afecta montos de elegibles no emitidos”).
- Undo de `cobrada` solo con password admin (hoy es irreversible).
- Export CSV de cola de mora del periodo para cruzar con Excel de la dueña.
- Badge en Dashboard: “N moras emitidas pendientes de cobro” separado de “Cobrado alquiler”.

## No debe ocurrir

- Sesión perdida al recargar con token válido.
- Duplicado tenant+periodo con status ≠ anulada.
- Operator cambiando `%` o desestimando (bypass UI o API).

## Checklist

- [ ] `%` persiste (decimal) sin 500
- [ ] Desestimar / re-emitir con password + audit visible
- [ ] KPIs = conteos Historial del mismo filtro
- [ ] Cobrado alquiler ≠ mora cobrada en narrativa UI
- [ ] Al menos 1 defecto o 1 mejora documentada por sesión de ataque
