# Reporte · Contabilidad (cuadre exacto)

Oleada de los **contadores seniors** (`c01`–`c05`): validan **toda la app** (admin) y atacan con rigor **sumas / identidades / etiquetas de dinero** en Contabilidad (`/ganancias` + `GET /api/ganancias`). Defectos de cuadre $ aquí; ACL/UX/i18n de otras rutas → [BUGS-FULL-APP.md](./BUGS-FULL-APP.md).

Playbooks: [c01](./c01-nora-balanza.md) · [c02](./c02-hector-renta.md) · [c03](./c03-irene-egresos.md) · [c04](./c04-oscar-tendencia.md) · [c05](./c05-paula-cruce.md)

**UI:** el ítem de cuenta `/personal` se llama **Manejo de empleados** / **Employee management** (antes “Personal y sueldos”).

---

## Reglas de oro (fuente de verdad)

Todo en **céntimos enteros** (`round(monto*100)`), luego `/100` a 2 decimales UI.

| Identidad                       | Fórmula                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| Cobrado (recibo alquiler)       | `pagado` → amount; `parcial` → `details.cobro.partialAmount` (o `partialAmount`); else 0 |
| Egresos estructura              | mantApts + mantAreas + legales + salarios                                                |
| Neto estructura                 | income − egresos                                                                         |
| Ganancia / Déficit vs cobrado   | `max(0, neto)` / `max(0, −neto)`                                                         |
| Alquiler pendiente (tabla/hero) | `max(0, rentaEsperada − cobrado)` por apto **activo**                                    |
| Neto apto                       | cobrado − legales(apto) − mant(apto) · **sin** salarios ni mant. áreas                   |

**Dos “faltantes” distintos (no mezclar):**

1. **Alquiler pendiente** = shortfall de renta (hero `ganancias-faltante` + columna tabla).
2. **Déficit vs cobrado** = `structure.faltante` (egresos − cobrado cuando neto &lt; 0) · línea `ganancias-expense-gap` solo si &gt; 0.

---

## Abiertos

_(ninguno de cuadre tras C1–C5 + edges)_

---

## Fixed / mejoras esta oleada

- Export CSV balanza Contabilidad (`Exportar CSV` / `ganancias-export-csv`) · 2026-12-10
