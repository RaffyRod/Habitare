# U13 · Javier Filtros

| Campo    | Valor                                         |
| -------- | --------------------------------------------- |
| Username | `javier`                                      |
| Password | `javier123`                                   |
| Rol      | `admin`                                       |
| Display  | Javier Filtros                                |
| Mora     | Cruza filtros Contabilidad / Historial / Mora |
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

- **Persona**: javier · YYYY-MM-DD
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

- **Persona**: javier · módulo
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

Atacas **filtros y periodos**. Si cambias mes/año en Contabilidad o Historial, la narrativa de mora del mismo periodo no debe mentir. Odias filtros que “parecen aplicados” y no filtran.

## Superficie de ataque

| Módulo       | Qué miras                            |
| ------------ | ------------------------------------ |
| `/ganancias` | Filtros mes/año, cards               |
| `/historial` | year/month/type/status               |
| `/mora`      | statusFilter, search `q`, paginación |
| Dashboard    | Periodo billing                      |

## Edge cases que debes forzar

1. Historial: type=mora + status vacío → solo moras; + status=emitida → subset.
2. Search en mora: nombre parcial, apto, NTF; case-insensitive.
3. Paginación: page 2 no duplica page 1; total en “Mostrando” correcto.
4. Cambiar filtro resetea a page 1.
5. Contabilidad en mes M vs mora periodo M: etiquetas alineadas (Nov vs Dic due).
6. Filtro basura / status inventado en querystring: no crash.
7. Combinar q + status + muchas filas: performance aceptable.

## Cómo reportar defectos

```md
### HIGH · filtro status=cobrada en Historial lista emitidas

### MEDIUM · paginación mora “Mostrando 1–10” con 3 filas
```

## Mejoras que debes sugerir

- Querystring compartida Historial↔Mora.
- Chip “filtros activos” con clear all.
- Contador por estatus al lado del select.

## No debe ocurrir

- Filtros cosméticos que no filtran.
- Page > pages sin clamp.

## Checklist

- [ ] Filtros Historial mora
- [ ] Search + status + pages en /mora
- [ ] Alineación etiquetas periodo Contabilidad
- [ ] ≥1 defecto o mejora
