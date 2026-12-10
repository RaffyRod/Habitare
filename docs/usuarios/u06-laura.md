# U6 · Laura Pagos

| Campo         | Valor                   |
| ------------- | ----------------------- |
| Username      | `laura`                 |
| Password      | `laura123`              |
| Rol           | `operator`              |
| Display       | Laura Pagos             |
| Mora          | **Sin acceso**          |
| Permisos seed | Dashboard, Pagos        |
| App           | `http://127.0.0.1:5173` |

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

- **Persona**: laura · YYYY-MM-DD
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

- **Persona**: laura · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/pagos`
- `/perfil`

## Misión

Solo ves **Pagos**. Atacas ACL (no mora) y la coherencia: un pago de alquiler registrado debe sacar al inquilino de elegibles de mora cuando un cobrador refresca `/mora`.

## Superficie de ataque

| Módulo   | Qué miras                                           |
| -------- | --------------------------------------------------- |
| `/pagos` | Historial / estados de pago del periodo             |
| `/mora`  | Prohibido para ti; validas efecto vía Carlos/Mariel |
| API      | Sin generate mora                                   |

## Edge cases que debes forzar

1. Nav y deep link `/mora` denegados; API mora denegada.
2. Coordinar: inquilino elegible → registras/confirmas pago alquiler pagado o parcial del periodo → en `/mora` (otro usuario) **desaparece** de elegibles.
3. Pago de **otro** periodo no debe limpiar elegibilidad del periodo de mora actual.
4. Pago anulado/void (si visible): ¿vuelve a elegibles? Documentar regla real vs esperada.
5. Buscar en Pagos por nombre mientras hay muchas moras: performance/UX.

## Cómo reportar defectos

```md
### HIGH · inquilino sigue elegible tras recibo pagado del mismo periodo

- Persona: laura (+ verificación carlos en /mora)
- Periodo: YYYY-MM · tenant · receipt id
```

## Mejoras que debes sugerir

- Desde Pagos, link “ver mora del periodo” solo si el usuario tiene permiso.
- Indicador “tiene mora emitida” en la fila de pago (read-only).
- Mensaje si intentas deep-link a mora: “Sin permiso” en vez de redirect silencioso confuso.

## No debe ocurrir

- Acceso a generar/desestimar mora.
- Que un pago a destiempo limpie la cola incorrectamente sin documentarlo.

## Checklist

- [ ] ACL completa contra mora
- [ ] Efecto pago→elegibles verificado o bug abierto
- [ ] Periodo cruzado documentado
- [ ] ≥1 defecto o mejora
