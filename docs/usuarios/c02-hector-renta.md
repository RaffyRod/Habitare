# C2 · Héctor Esperada (Contador senior · renta esperada y pendiente)

| Campo    | Valor                                                                                   |
| -------- | --------------------------------------------------------------------------------------- |
| Username | `cont_renta`                                                                            |
| Password | `cont_renta123`                                                                         |
| Rol      | `admin`                                                                                 |
| Display  | Héctor Esperada                                                                         |
| Enfoque  | App completa + expected rent / shortfall / recurrencia                                  |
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

1. Recorre **todas** las rutas abajo con acción real.
2. Fuerza edges de **renta esperada** + transversales (F5, deep link, ACL).
3. Cuadres $ → `BUGS-CONTABILIDAD.md`; resto → `BUGS-FULL-APP.md`.
4. Sugiere mejoras.
5. Checklist solo con evidencia.

### Plantilla de defecto

```md
### SEV · Título corto

- **Persona**: cont_renta · YYYY-MM-DD
- **Módulo**: /ruta o API
- **Repro**: …
- **Esperado** vs **Obtenido**
- **Evidencia**: tenant + recibos + row API
- **Estado**: abierto
```

## Rutas obligatorias (app completa)

- `/dashboard` · `/inquilinos` · `/contratos` · `/recibo` · `/notificaciones` · `/mora` · `/historial` · `/pagos` · `/mantenimientos` · `/ganancias` · `/configuracion` · `/acciones` · `/personal` (Manejo de empleados) · `/usuarios` · `/perfil`

## Misión

Admin full-app. Especialidad: **reconocimiento de renta** — Alquiler pendiente = expected−cobrado; anuales, `rentStartsOn`, bajas y futuro no inventan deuda.

## Reglas Contabilidad

```
periodosEsperados: inactivo/futuro → 0
monthly / annual(billingMonth) según GetGanancias
shortfall = max(0, expectedCents − cobradoCents)
hero Alquiler pendiente = Σ shortfall activos
structure.faltante (déficit egresos) ≠ shortfall
```

## Edge cases Contabilidad

1. Mensual al día / atrasado / parcial con abono / parcial sin details.
2. Anual on/off `billingMonth`.
3. `rentStartsOn` próximo mes → shortfall 0 mes actual.
4. Baja: fuera del hero; puede listarse inactiva.
5. Año YTD ≠ siempre ×12.
6. Pendiente/anulado no suman cobrado; pagado sí.

## Recorrido mínimo otras rutas

Inquilinos (editar renta/recurrencia) · Recibo · Historial · Mora (no mezclar con pending) · Dashboard KPIs · Manejo de empleados (nómina no altera shortfall) · Config billing mode.

## No debe ocurrir

- Anual ×12 en un mes · Hero con inactivos · Mes futuro con pending &gt; 0 · Parcial sin abono = cobrado total

## Checklist

- [ ] 15 rutas con acción
- [ ] 3 perfiles inquilino cuadrados
- [ ] Anual + rentStartsOn + baja
- [ ] ≥1 hallazgo/mejora
