# C3 · Irene Egresos (Contadora senior · costos y nómina)

| Campo    | Valor                                                                                   |
| -------- | --------------------------------------------------------------------------------------- |
| Username | `cont_egresos`                                                                          |
| Password | `cont_egresos123`                                                                       |
| Rol      | `admin`                                                                                 |
| Display  | Irene Egresos                                                                           |
| Enfoque  | App completa + mant/legal/nómina + doble faltante                                       |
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

1. Recorre **todas** las rutas con acción real.
2. Ataque principal: **egresos** (Inversión + Manejo de empleados + Contabilidad).
3. $ → `BUGS-CONTABILIDAD.md`; resto → `BUGS-FULL-APP.md`.
4. Mejoras + evidencia obligatoria.

### Plantilla de defecto

```md
### SEV · Título corto

- **Persona**: cont_egresos · YYYY-MM-DD
- **Módulo**: /ganancias · /mantenimientos · /personal
- **Repro**: …
- **Esperado** vs **Obtenido** (céntimos)
- **Estado**: abierto
```

## Rutas obligatorias (app completa)

- `/dashboard` · `/inquilinos` · `/contratos` · `/recibo` · `/notificaciones` · `/mora` · `/historial` · `/pagos` · `/mantenimientos` · `/ganancias` · `/configuracion` · `/acciones` · `/personal` (**Manejo de empleados**) · `/usuarios` · `/perfil`

## Misión

Controller de costos full-app. Verifica clasificación apto vs área, nómina (incl. mes futuro = 0) y que Déficit vs cobrado ≠ Alquiler pendiente. Confirma que el menú diga **Manejo de empleados** / **Employee management**.

## Reglas

```
egresos = maintApts + maintAreas + legal + salaries
neto apto = cobrado − legal(apto) − maint(apto)  // sin salarios/áreas
salaries futuro → 0
```

## Edge cases Contabilidad

1. Σ cuatro componentes = egresos.
2. Mant. área no infla columna Mant. de aptos.
3. Nómina mes vs futuro 0; año YTD no ×12 ciego.
4. Hire/leave cortan prorrateo.
5. Doble faltante visible y distinto cuando ambos &gt; 0.
6. Archivar mant/legal → Contabilidad baja al refresh.

## Recorrido mínimo otras rutas

Inversión (crear/ver card) · Manejo de empleados (alta/editar con password, vacaciones) · Contabilidad refresh · Dashboard · Acciones (audit empleado).

## No debe ocurrir

- Salarios en mes futuro · Área en Σ Mant. aptos · Neto apto con nómina · Menú “Personal y sueldos”

## Checklist

- [ ] 15 rutas
- [ ] Egresos cuadrados
- [ ] Label Manejo de empleados
- [ ] Nómina futuro 0
- [ ] ≥1 hallazgo/mejora
