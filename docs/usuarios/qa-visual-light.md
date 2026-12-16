# QA Visual · Light

| Campo    | Valor                                  |
| -------- | -------------------------------------- |
| Username | `qa_light`                             |
| Password | `qa_light123`                          |
| Rol      | `admin`                                |
| Display  | QA Visual Light                        |
| Tema     | `data-theme=light` (forzar)            |
| Mora     | Contraste WCAG · pills · tablas · CTAs |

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

- **Persona**: qa_light · YYYY-MM-DD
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

- **Persona**: qa_light · módulo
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

Atacas **legibilidad en tema claro**. Texto, KPIs, headers green-900/cream, pills de estatus, hover de Generar/Acciones. Si no se lee, no se cobra.

## Superficie de ataque

| UI                 | Qué miras                                              |
| ------------------ | ------------------------------------------------------ |
| Título / subtítulo | Contraste sobre fondo cream                            |
| KPIs               | Números grandes legibles                               |
| Tabla thead        | cream sobre green-900                                  |
| Pills              | emitida ámbar, cobrada verde, desestimada gris + texto |
| Botones            | Generar, Guardar %, menú Acciones hover/focus          |
| Modal              | Password field visible, no ghost borders               |

## Edge cases que debes forzar

1. Forzar light; F5; sigue light en `/mora`.
2. Pills con texto blanco sobre fondo: ratio ≥ 4.5:1 aproximado (ojo o herramienta).
3. Muted text (`--muted`) sobre surface: legible en filas secundarias.
4. Focus ring visible en Generar y en input `%`.
5. Dark-on-light no invertido por bug de clase `dark:`.
6. Screenshot allure de cola con 3 estatus distintos.
7. Comparar con qa_dark: mismos componentes, tokens distintos.

## Cómo reportar defectos

```md
### MEDIUM · pill desestimada gris+texto falla contraste light

### LOW · hover Acciones sin feedback en light
```

Adjunta screenshot recortado del control.

## Mejoras que debes sugerir

- Tokens semánticos `--status-issued` etc. compartidos light/dark.
- Modo “alto contraste” opcional.
- Checklist visual en CI (pixel o a11y contrast).

## No debe ocurrir

- Texto cream sobre cream.
- Estatus solo por color sin label.
- Focus invisible.

## Checklist

- [ ] `data-theme=light` en /mora
- [ ] Título/KPIs legibles
- [ ] Pills 3 estatus + contraste
- [ ] Header tabla
- [ ] Generar/Acciones hover+focus
- [ ] ≥1 defecto o mejora visual
