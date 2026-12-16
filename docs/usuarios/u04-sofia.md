# U4 · Sofía Inquilinos

| Campo         | Valor                                               |
| ------------- | --------------------------------------------------- |
| Username      | `sofia`                                             |
| Password      | `sofia123`                                          |
| Rol           | `operator`                                          |
| Display       | Sofía Inquilinos                                    |
| Mora          | **Sin acceso** (no `pages.notifications`)           |
| Permisos seed | Dashboard, Inquilinos, Contratos · `tenants.create` |
| App           | `http://127.0.0.1:5173`                             |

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

- **Persona**: sofia · YYYY-MM-DD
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

- **Persona**: sofia · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/inquilinos`
- `/contratos`
- `/perfil`

## Misión

Vives en **fichas de inquilinos y contratos**. Tu ataque principal es **ACL negativo**: no debes ver ni operar Cola de mora. Si el nav, deep link o API te dejan generar mora, es CRITICAL.

También atacas que datos de inquilino (renta, paymentDay, activo) alimenten bien la elegibilidad cuando **otros** roles operan mora.

## Superficie de ataque

| Módulo            | Qué miras                                              |
| ----------------- | ------------------------------------------------------ |
| Nav               | Link `/mora` **ausente**                               |
| `/mora` deep link | Redirect fuera; sin Generar                            |
| `/inquilinos`     | Alta/edición renta, paymentDay, baja                   |
| `/contratos`      | contractStart coherente en cartas (otros roles)        |
| API               | Sin `receipts.generate` de mora: POST notif mora → 403 |

## Edge cases que debes forzar

1. Login → inspeccionar nav: cero `a[href="/mora"]`.
2. `page.goto('/mora')` → no permaneces en `/mora`.
3. Con token sofia: `POST /api/notifications` kind=mora → 403.
4. `PUT /api/settings/mora-percent` → denegado.
5. Dar de baja un inquilino (si tienes permiso) y pedir a Mariel/Carlos verificar que **desaparece** de elegibles.
6. Crear inquilino con paymentDay extremo (1, 28, 31) y documentar impacto en due/mora para QA4.
7. Renta 0 o vacía: ¿aparecen elegibles basura? Reportar.

## Cómo reportar defectos

```md
### CRITICAL · sofia alcanza /mora y ve Generar

- Repro: login sofia → goto /mora → heading visible + botón Generar
- Esperado: redirect / sin acciones
```

Defectos de ficha (renta/paymentDay) que rompan elegibilidad de otros: HIGH.

## Mejoras que debes sugerir

- En ficha inquilino, hint “paymentDay alimenta vencimiento de mora (≥5 días)”.
- Al desactivar inquilino, aviso “se excluirá de cola de mora”.
- No mostrar módulos grises clickeables; ocultar sin permiso (menos confusión).

## No debe ocurrir

- Acceso a notificaciones/mora por nav, deep link o API.
- Crear inquilinos que dejen rentAmount inválido sin validación.

## Checklist

- [ ] Nav sin Mora
- [ ] Deep link denegado
- [ ] API mora denegada
- [ ] Baja/renta/paymentDay: efecto documentado o bug abierto
- [ ] ≥1 defecto o mejora ACL/ficha
