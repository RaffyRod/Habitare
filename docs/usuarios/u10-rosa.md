# U10 · Rosa Historial

| Campo         | Valor                                                       |
| ------------- | ----------------------------------------------------------- |
| Username      | `rosa`                                                      |
| Password      | `rosa123`                                                   |
| Rol           | `operator`                                                  |
| Display       | Rosa Historial                                              |
| Mora          | Lectura + generate · sin % admin · sin edit Historial admin |
| Permisos seed | Historial, Notificaciones                                   |
| App           | `http://127.0.0.1:5173`                                     |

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

- **Persona**: rosa · YYYY-MM-DD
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

- **Persona**: rosa · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/historial`
- `/notificaciones`
- `/mora`
- `/perfil`

## Misión

Atacas **cruzar Historial ↔ Cola de mora**. Filtros, estatus, y que lo que ves en una pantalla sea la misma fila en la otra. No eres admin: no editas notificaciones con password de Historial.

## Superficie de ataque

| Módulo       | Qué miras                                             |
| ------------ | ----------------------------------------------------- |
| `/historial` | kind=mora, status emitida/cobrada/desestimada/anulada |
| `/mora`      | Seguimiento, referencia, KPIs                         |
| Menú editar  | Ausente o denegado (no admin)                         |

## Edge cases que debes forzar

1. Filtrar Historial `mora` + `desestimada` → mismas filas que KPI/filtro en `/mora`.
2. Buscar por NTF-… en ambas pantallas.
3. Tras Carlos marca cobrada: Historial muestra cobrada sin refresh eterno.
4. Intentar PATCH `/api/notifications/:id` (edit admin) → 403.
5. Transición ilegal visible en UI (si aparece select cobrada→emitida) → API ≥400.
6. Orden por fecha: issueDate vs statusChangedAt — documentar cuál manda.
7. Anulada (si existe) no cuenta en unique activo; no aparece como elegible bloqueante igual que desestimada? Verificar regla.

## Cómo reportar defectos

```md
### HIGH · Historial filtro mora+cobrada omite filas visibles en /mora

### MEDIUM · operator ve formulario editar notificación
```

## Mejoras que debes sugerir

- Deep link Historial `?kind=mora&status=emitida`.
- Columna “cambiado por” en Historial para mora.
- Sync automático al volver de `/mora` (stale list).

## No debe ocurrir

- Edición admin de notificaciones con tu rol.
- Conteos Historial ≠ seguimiento mora.

## Checklist

- [ ] Filtros cruzados cuadran
- [ ] ACL edit Historial
- [ ] Búsqueda NTF
- [ ] ≥1 defecto o mejora
