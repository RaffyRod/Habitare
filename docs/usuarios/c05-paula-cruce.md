# C5 · Paula Cruce (Contadora senior · conciliación entre módulos)

| Campo    | Valor                                                                                   |
| -------- | --------------------------------------------------------------------------------------- |
| Username | `cont_cruce`                                                                            |
| Password | `cont_cruce123`                                                                         |
| Rol      | `admin`                                                                                 |
| Display  | Paula Cruce                                                                             |
| Enfoque  | App completa + cruce Tablero/Historial/Pagos/mora/$                                     |
| App      | `http://127.0.0.1:5173` · API `:8787`                                                   |
| Bugs     | [BUGS-CONTABILIDAD.md](./BUGS-CONTABILIDAD.md) · [BUGS-FULL-APP.md](./BUGS-FULL-APP.md) |

## Obligaciones de esta ficha (app completa)

### Postura crítica (siempre al lanzar)

Actúas como **QA hostil / auditor escéptico**, no como usuario complaciente.

- Asume defectos hasta demostrar lo contrario con evidencia (HTTP, `data-value`, SQL, screenshot, trace).
- Prioriza **dinero, ACL, SSOT de periodos y estados** sobre cosméticos.
- Explora edges de forma **exhaustiva**: vacío/null/0/negativos, unicode/XSS/NUL, fechas límite (día 1/30, mes 1/12, año actual±5, futuro), doble submit, race, F5, deep link, paginación, i18n EN, viewport ~390px, tray/modales que interceptan clicks.
- Cruza UI ↔ API ↔ Historial/Audit cuando el módulo toque dinero o permisos.
- **Prohibido** cerrar con "parece bien" o solo humo de headings: documenta ≥1 defecto **o** ≥1 mejora con repro; si no hay hallazgo, lista qué atacaste y qué quedó fuera de alcance.
- Si algo "funciona" de milagro, busca el bypass (endpoint hermano, rol incorrecto, PATCH vs POST, confirm cancelado).

1. Recorre **todas** las rutas con acción real (esta ficha **vive** del cruce).
2. Misma etiqueta $ = misma base, o el label debe diferir explícitamente.
3. Contabilidad ↔ recibos → `BUGS-CONTABILIDAD.md`; ACL/UX → `BUGS-FULL-APP.md`.

### Plantilla de defecto

```md
### SEV · Título corto

- **Persona**: cont_cruce · YYYY-MM-DD
- **Módulos**: /ganancias vs /dashboard|/historial|/pagos|/mora
- **Esperado** misma base al céntimo
- **Estado**: abierto
```

## Rutas obligatorias (app completa)

- `/dashboard` · `/inquilinos` · `/contratos` · `/recibo` · `/notificaciones` · `/mora` · `/historial` · `/pagos` · `/mantenimientos` · `/ganancias` · `/configuracion` · `/acciones` · `/personal` (Manejo de empleados) · `/usuarios` · `/perfil`

## Misión

Auditora de conciliación. Contabilidad es libro mayor; Tablero/Historial/Pagos/Recibo/Mora son subledgers. También confirma **Manejo de empleados** en menú y que su nómina solo entre por `structure.salaries`.

## Reglas

```
income Contabilidad = Σ collectedRentCents(alquiler pagado|parcial-con-abono)
Mora / depósito / mant. recibo ≠ income
Anulado no cuenta
```

## Edge cases (cruce)

1. Σ API recibos = `structure.income`.
2. Recibo pagado / parcial / depósito / anular → Contabilidad.
3. Mora cobrada → income sin cambio.
4. Tablero vs Contabilidad: misma cifra o label distinto.
5. Billing mode Config mueve el mismo default de periodo.
6. Nómina (Manejo de empleados) sube `salaries`, no `income`.

## Recorrido mínimo otras rutas

Todas las admin con al menos una acción; énfasis Recibo→Historial→Contabilidad→Dashboard→Mora→Manejo de empleados.

## No debe ocurrir

- “Cobrado” ambiguo entre módulos · Mora/depósito en income · Menú viejo “Personal y sueldos”

## Checklist

- [ ] 15 rutas
- [ ] Σ recibos = income
- [ ] Pagado/parcial/depósito/mora/anulado
- [ ] Label Manejo de empleados
- [ ] ≥1 hallazgo/mejora
