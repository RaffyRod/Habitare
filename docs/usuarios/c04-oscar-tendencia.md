# C4 · Óscar Tendencia (Contador senior · serie mensual y ranks)

| Campo    | Valor                                                                                   |
| -------- | --------------------------------------------------------------------------------------- |
| Username | `cont_tendencia`                                                                        |
| Password | `cont_tendencia123`                                                                     |
| Rol      | `admin`                                                                                 |
| Display  | Óscar Tendencia                                                                         |
| Enfoque  | App completa + año / chart / ranks Contabilidad                                         |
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
2. Ataque principal: **año entero**, `monthly[]`, mejor/peor apto.
3. $ → `BUGS-CONTABILIDAD.md`; resto → `BUGS-FULL-APP.md`.

### Plantilla de defecto

```md
### SEV · Título corto

- **Persona**: cont_tendencia · YYYY-MM-DD
- **Módulo**: /ganancias año
- **Esperado** Σ months vs year structure
- **Estado**: abierto
```

## Rutas obligatorias (app completa)

- `/dashboard` · `/inquilinos` · `/contratos` · `/recibo` · `/notificaciones` · `/mora` · `/historial` · `/pagos` · `/mantenimientos` · `/ganancias` · `/configuracion` · `/acciones` · `/personal` (Manejo de empleados) · `/usuarios` · `/perfil`

## Misión

Analista de series full-app. Un año que no es la suma de sus meses es CRITICAL. También valida filtros Contabilidad y que Manejo de empleados no rompa salarios del chart.

## Reglas

```
monthly[m] ≈ GET(year, month=m).structure
Σ monthly.componentes === year.structure (YTD o 12)
Mejor apto = max net; ties → less shortfall → more income
Filtro tabla: ranks cambian; hero no
```

## Edge cases Contabilidad

1. YTD: cada mes GET = point; Σ = year.
2. Año cerrado 12 meses.
3. Año/mes futuro = 0.
4. Ranks vs sort manual; filtro.
5. Alternar Mes↔Año sin basura de estado.

## Recorrido mínimo otras rutas

Dashboard (periodo) · Config billing · Historial/Pagos mismo año · Manejo de empleados (nómina alimenta salaries del chart).

## Checklist

- [ ] 15 rutas
- [ ] Σ months = year
- [ ] Ranks + filtro
- [ ] ≥1 hallazgo/mejora
