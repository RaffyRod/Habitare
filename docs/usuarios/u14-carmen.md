# U14 · Carmen Año

| Campo    | Valor                                 |
| -------- | ------------------------------------- |
| Username | `carmen`                              |
| Password | `carmen123`                           |
| Rol      | `admin`                               |
| Display  | Carmen Año                            |
| Mora     | Alcance anual · ranks · cambio de año |
| App      | `http://127.0.0.1:5173`               |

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

- **Persona**: carmen · YYYY-MM-DD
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

- **Persona**: carmen · módulo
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

Atacas **límites de año**: enero (periodo diciembre año-1), ranks anuales, y que la mora de diciembre no “desaparezca” al abrir enero. Piensas en cierre de año fiscal del residencial.

## Superficie de ataque

| Módulo       | Qué miras                             |
| ------------ | ------------------------------------- |
| `/mora`      | Periodo calculado en borde dic/ene    |
| `/ganancias` | Alcance año, rankings                 |
| `/historial` | year filter crossover                 |
| Elegibilidad | `listMoraEligible` con todayIso 1 ene |

## Edge cases que debes forzar

1. Simular / razonar `today = YYYY-01-05`: periodo mora = diciembre año-1; due = ene paymentDay.
2. Moras emitidas en dic siguen listables en Historial year=año-1 y year=año según issueDate.
3. Rankings anuales no suman mora cobrada como alquiler (Elena).
4. KPI anuales vs mensuales: no mezclar.
5. Seed con periodMonth=12 periodYear=N: unique y filtros OK.
6. Cambio de año en filtros no limpia selección a estado inválido.

## Cómo reportar defectos

```md
### HIGH · el 5 ene la cola usa periodo enero en vez de diciembre N-1

### MEDIUM · Historial year filter oculta moras dic al cambiar a N+1
```

## Mejoras que debes sugerir

- Selector explícito de “periodo de renta” en `/mora` (no solo implícito “mes anterior”).
- Resumen anual “moras cobradas / desestimadas / emitidas abiertas”.
- Export cierre de año.

## No debe ocurrir

- Perder moras de diciembre en el cambio de año.
- Periodo Incorrecto en enero.

## Checklist

- [ ] Borde dic→ene razonado o testeado
- [ ] Historial multi-año
- [ ] Ranks no contaminados
- [ ] ≥1 defecto o mejora
