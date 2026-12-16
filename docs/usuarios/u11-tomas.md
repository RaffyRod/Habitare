# U11 · Tomás Móvil

| Campo         | Valor                                        |
| ------------- | -------------------------------------------- |
| Username      | `tomas`                                      |
| Password      | `tomas123`                                   |
| Rol           | `operator`                                   |
| Display       | Tomás Móvil                                  |
| Mora          | Opera en viewport móvil · `%` solo lectura   |
| Permisos seed | Operator default (varias páginas operativas) |
| App           | `http://127.0.0.1:5173` · probar 390×844     |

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

- **Persona**: tomas · YYYY-MM-DD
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

- **Persona**: tomas · módulo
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
- `/perfil`

## Misión

Atacas **móvil y a11y**: nav, tablas con scroll, menús de acciones, modales de password (aunque no seas admin, ves UI densa). Si no puedes generar o marcar cobrada con el dedo, es defecto.

## Superficie de ataque

| Módulo                 | Qué miras                                       |
| ---------------------- | ----------------------------------------------- |
| `/mora`                | Tablas min-width, KPIs en 1 col, RowActionsMenu |
| Nav                    | Secciones colapsables / nombres accesibles      |
| `/recibo` `/historial` | Mismos patrones táctiles                        |

## Edge cases que debes forzar

1. Viewport ~390px: heading Cola de mora visible; KPIs no se solapan.
2. Tabla elegibles: scroll horizontal usable; botón Generar clickable (no tap perdido).
3. Menú Acciones (⋯) abre y marca cobrada sin salir de viewport.
4. Inputs `%` disabled no roban foco; sin teclado zoom raro en iOS (font ≥16px si aplica).
5. Contraste de pills en móvil light (coordinar qa_light).
6. Orientación landscape: no cortar PanelHead.
7. Deep links y back gesture no rompen estado busy=true eterno.

## Cómo reportar defectos

```md
### HIGH · Generar no recibible tap en 390px (overlay/overflow)

### MEDIUM · RowActionsMenu se renderiza fuera de pantalla
```

Adjunta viewport + screenshot.

## Mejoras que debes sugerir

- Acciones primarias “Generar” / “Cobrada” como botones full-width en móvil, menú secundario para el resto.
- Sticky KPI bar compacta.
- `aria-label` en icon-only actions.

## No debe ocurrir

- UI desktop-only inutilizable en móvil para el flujo cobrador.
- Modales sin scroll / sin cerrar.

## Checklist

- [ ] Flujo generar + cobrada en 390px
- [ ] Nav accesible
- [ ] Tablas/acciones usables
- [ ] ≥1 defecto o mejora móvil
