# QA Visual · Dark

| Campo    | Valor                                       |
| -------- | ------------------------------------------- |
| Username | `qa_dark`                                   |
| Password | `qa_dark123`                                |
| Rol      | `admin`                                     |
| Display  | QA Visual Dark                              |
| Tema     | `data-theme=dark` (forzar)                  |
| Mora     | Contraste WCAG dark · pills · tablas · CTAs |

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

- **Persona**: qa_dark · YYYY-MM-DD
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

- **Persona**: qa_dark · módulo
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

Atacas **legibilidad en tema oscuro**. Los mismos controles que qa_light, con tokens dark. Fallos típicos: muted demasiado bajo, thead ok pero body ilegible, pills “apagadas”, bordes `--line` invisibles.

## Superficie de ataque

| UI           | Qué miras                                 |
| ------------ | ----------------------------------------- |
| Título       | `cream-100` sobre fondo dark              |
| KPIs / cards | Bordes `--line` visibles                  |
| Tabla        | thead green-900; filas border-t visibles  |
| Pills        | Mismos colores semánticos; texto blanco   |
| Inputs       | `%` y password contrastados               |
| Modal        | Overlay + surface; no texto negro perdido |

## Edge cases que debes forzar

1. Forzar dark; navegar `/mora`; F5 mantiene dark.
2. Comparar screenshot side-by-side con qa_light (mismos datos).
3. Badge daysLate rojo + texto blanco: contraste OK.
4. Disabled `#mora-pct` (simular operator en otra cuenta) legible en dark.
5. RowActionsMenu panel: fondo/texto/hover en dark.
6. Toast success/error legible sobre dark.
7. Scrollbar / overflow tablas no “tragan” el último botón.

## Cómo reportar defectos

```md
### MEDIUM · --muted en dark hace “Referencia” ilegible

### HIGH · modal password texto casi invisible en dark
```

## Mejoras que debes sugerir

- Revisar pareja light/dark de cada token usado en MoraPage.
- Preferir status tokens compartidos.
- Evitar `bg-white` hardcode en menús.

## No debe ocurrir

- Componentes “light only” dentro de dark.
- Focus ring negro invisible.
- Separadores de fila desaparecidos.

## Checklist

- [ ] `data-theme=dark` en /mora
- [ ] Título/KPIs/borders
- [ ] Pills + daysLate
- [ ] Inputs/modal/menú
- [ ] Paridad visual con light documentada
- [ ] ≥1 defecto o mejora visual
