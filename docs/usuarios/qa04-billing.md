# QA4 · Billing

| Campo    | Valor                                                        |
| -------- | ------------------------------------------------------------ |
| Username | `qa_billing`                                                 |
| Password | `qa_billing123`                                              |
| Rol      | `admin`                                                      |
| Display  | QA4 Billing                                                  |
| Mora     | Periodos · `paymentDay` · next_month/same_month · ≥5 días    |
| Refs     | `moraEligibility.ts`, `billingPeriod.ts`, `dueDateForPeriod` |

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

- **Persona**: qa_billing · YYYY-MM-DD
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

- **Persona**: qa_billing · módulo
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

Atacas **calendario de cobro**. La mora debe usar el periodo de renta correcto y el due real. `daysLate >= 5`. Pagado/parcial del periodo saca de elegibles. Config billing mode no puede dejar la cola “ciega al mes de hoy”.

## Superficie de ataque

| Capa               | Qué atacas                                                                   |
| ------------------ | ---------------------------------------------------------------------------- |
| `listMoraEligible` | period = mes anterior; due = paymentDay mes siguiente (next_month semantics) |
| Config             | `same_month` vs `next_month`                                                 |
| Recibos            | pagado/parcial/pendiente/anulado del periodo                                 |
| UI                 | periodLabel, dueLabel, daysLate badge                                        |

## Edge cases que debes forzar

1. `todayIso` con paymentDay=5: elegible solo si daysLate≥5 (unit ya cubre Dec 8 vs Dec 11).
2. Recibo pagado mismo periodYear/Month → 0 elegibles ese tenant.
3. Recibo parcial → también excluye.
4. Recibo pendiente / anulado → sigue elegible si días≥5.
5. Enero: periodo diciembre año-1 (Carmen); due enero.
6. paymentDay 31 en febrero → due clamp al último día.
7. Config `same_month`: documentar si mora sigue usando mes anterior + due M+1; si negocio espera otra cosa → **defect/mejora de producto**.
8. Carta reprint: due = `dueDateForPeriod(period, paymentDay)`, no issueDate.

## Cómo reportar defectos

```md
### HIGH · elegible con 3 días de atraso

### HIGH · same_month en Config no afecta periodo de mora (si negocio lo exige)

### MEDIUM · dueLabel muestra issueDate en reimpresión
```

## Mejoras que debes sugerir

- Parámetro `billingMode` en `listMoraEligible`.
- Selector de periodo manual en `/mora` para auditorías.
- Tabla de verdad en docs: period / due / daysLate ejemplos.

## No debe ocurrir

- Usar “mes de hoy” a ciegas como periodo de renta.
- Ignorar paymentDay del inquilino.
- Incluir pagados en elegibles.

## Checklist

- [ ] Due = dueDateForPeriod
- [ ] Elegible solo daysLate≥5
- [ ] Periodo = renta cerrada (mes anterior default)
- [ ] Pagado/parcial excluye
- [ ] same_month impacto documentado o bug
- [ ] ≥1 defecto o mejora
