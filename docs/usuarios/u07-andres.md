# U7 · Andrés Notificaciones

| Campo         | Valor                                          |
| ------------- | ---------------------------------------------- |
| Username      | `andres`                                       |
| Password      | `andres123`                                    |
| Rol           | `operator`                                     |
| Display       | Andrés Notificaciones                          |
| Mora          | Opera cola · `%` solo lectura · sin desestimar |
| Permisos seed | Notificaciones, Historial, `receipts.generate` |
| App           | `http://127.0.0.1:5173`                        |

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

- **Persona**: andres · YYYY-MM-DD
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

- **Persona**: andres · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/notificaciones`
- `/mora`
- `/historial`
- `/perfil`

## Misión

Eres el operador de **notificaciones + mora**. Atacas el ciclo emitir → seguimiento → cobrada, la carta PDF, y que `/notificaciones` (aumento/desalojo) no rompa kind=mora. Sin poderes de admin sobre `%` ni dismiss.

## Superficie de ataque

| Módulo            | Qué miras                                                       |
| ----------------- | --------------------------------------------------------------- |
| `/mora`           | Generar, cobrada, reimpresión, filtros, paginación              |
| `/notificaciones` | Otros kinds; no crear mora “por la puerta de atrás” sin periodo |
| `/historial`      | Filtrar mora; no editar admin (sin rol)                         |
| Print             | HTML mora con periodo, due, días, montos                        |

## Edge cases que debes forzar

1. Generar mora desde elegible → NTF-* en seguimiento emitida.
2. Reimprimir / re-generar PDF: due y días **reales** (no issueDate ni “5” fijo).
3. Marcar cobrada; F5; sigue cobrada.
4. `%` input disabled; sin botón Guardar %.
5. Sin menú Desestimar / Emitir (solo admin).
6. Filtro estatus + búsqueda por nombre/apto + paginación 10/página.
7. Desde `/notificaciones`, crear aumento no debe chocar unique con mora del mismo periodo (kinds distintos OK).
8. POST mora duplicada mismo periodo → 409.

## Cómo reportar defectos

```md
### HIGH · reimpresión muestra daysLate=5 siempre

### MEDIUM · toast “Mora emitida” al solo reimprimir cobrada
```

## Mejoras que debes sugerir

- Preview de carta antes de commit a DB.
- Columna “impreso OK / falló print” si el PDF no se guardó.
- Atajo Historial filtrado al número NTF desde seguimiento.

## No debe ocurrir

- Cambiar `%` o desestimar.
- Carta con vencimiento/días inventados.
- Duplicar mora activa del periodo.

## Checklist

- [ ] Ciclo generar → cobrada
- [ ] PDF due/días correctos
- [ ] ACL admin actions ausentes
- [ ] Filtros/búsqueda/paginación
- [ ] ≥1 defecto o mejora
