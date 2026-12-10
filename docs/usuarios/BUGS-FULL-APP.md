# Reporte · app completa (panel 22 · 2026-12-10)

Oleada + **fixes** aplicados en la misma sesión. Re-validación: suites personas edge + unit mora.

**Re-validación v2.0.4 (recurrencia / efectividad / Contabilidad→recibo):**  
`personas-full-app.e2e.ts` + `personas-edge-full-app.e2e.ts` → **57/57 passed** (chromium-web).  
`personas-edge-mora.e2e.ts` → **6/6 passed**.  
`theme-visibility.e2e.ts` (light+dark + contraste Contabilidad faltante) → **4/4 passed** (helper de contraste ahora compone fondos semitransparentes).

Incluye: pill clickable de alquiler pendiente en Contabilidad (tooltip ES/EN) → `/recibo?tenantId=…` (Elena edge + Mariel humo).

---

## Fixed en esta pasada

| SEV          | Título                                            | Fix                                                               |
| ------------ | ------------------------------------------------- | ----------------------------------------------------------------- |
| CRITICAL     | PATCH Historial mora → periodo duplicado 500      | Pre-check unique + map PG `23505` → 409                           |
| HIGH         | GET `/api/notifications` con solo `receipts.view` | Requiere `pages.notifications` **o** `pages.receipts_history`     |
| HIGH         | Mora ignora `billingMode`                         | `listMoraEligible({ billingMode })` + `dueDateInCalendarMonth`    |
| HIGH/PRODUCT | `cobrada` irreversible                            | Admin puede `cobrada→emitida` con password (API + UI + Historial) |
| MEDIUM       | Toasts mora hardcode ES                           | `pages.mora.issuedToast` / `reprintedToast`                       |
| MEDIUM       | Meses/fechas mora siempre ES                      | `Intl.DateTimeFormat` según locale                                |
| MEDIUM       | Nav móvil solo iconos                             | Labels siempre visibles en `AppShell`                             |
| MEDIUM       | Pagos traga errores de carga                      | toast en fallos de fetch                                          |
| PRODUCT      | PUT `%` solo `receipts.generate`                  | Guard HTTP rol admin/superadmin → 403                             |
| MEDIUM       | Usuarios E2E strict/paginación                    | Assert por celda + paginar tabla                                  |
| MEDIUM       | Board maint card no visible                       | E2E pagina columna todo hasta encontrar card                      |
| MEDIUM       | Audit notifs/mora como `settings`                 | Enum `notification` + migración `0024` + i18n                     |

## Aún abiertos / seguimiento

### MEDIUM · PATCH `/api/units/:id` vacío / campos desconocidos → 200 + audit

- **Persona**: hunt API · 2026-12-10
- **Fix**: schema rechaza vacío + campos desconocidos en ES (“No hay cambios…” / “Campos no permitidos”)
- **Estado**: fixed

### LOW · Zod mensajes en inglés (`paymentDay`, monto, mora %)

- **Fix**: mensajes ES en paymentDay / rentAmount / amount / moraPercent; login E2E reintenta ECONNREFUSED
- **Estado**: fixed

### HIGH · Varios `:id` no-UUID → 500 INTERNAL

- **Hallazgo**: oleada API 2026-12-10 — `PATCH tenants/units/maintenance/legal-expenses`, `POST reactivate`, `GET next-number`, `DELETE employees`, etc.
- **Fix**: `parseUuidParam` en tenants/units/users/groups/employees/vacations/legal/maintenance
- **Estado**: fixed

### MEDIUM · Backup restore E2E flaky / sin toast

- **Causa**: Fastify default `bodyLimit` 1MB → `ERR_CONNECTION_RESET` en backups reales (~1.5MB JSON / ~2MB base64); assert frágil en toast; `confirm` en `onChange` de file input
- **Fix**: `POST /api/backup/restore` `bodyLimit` 48MB; panel `data-testid`; defer + stub `confirm` en E2E; audit best-effort; E2E serial + wait response + `trace: off`
- **Estado**: fixed

### HIGH · GET `/api/notifications/:id` y `/api/receipts/:id` con id no-UUID → 500

- **Persona**: mariel · 2026-12-10 (API + [Mariel hunt](3f96adc9-d107-4278-bfba-a7174920226a))
- **Fix**: `parseUuidParam` → **400** `Id inválido` en receipts/notifications `:id`
- **Estado**: fixed

### HIGH · Contabilidad mes futuro acumula renta esperada + salarios

- **Persona**: mariel · 2026-12-10 ([Mariel hunt](3f96adc9-d107-4278-bfba-a7174920226a))
- **Fix**: `isFuturePeriod` en expected rent + `yearMonthCount<=0` corta salarios; verificado `2027-01` → 0
- **Estado**: fixed

### MEDIUM · Tabla Contabilidad suma cobrado de inactivos; hero no

- **Persona**: mariel · 2026-12-10
- **Fix**: UI Contabilidad filtra `activeApartments` (inactivos fuera de tabla/hero); API sigue listando inactivos con actividad para auditoría
- **Estado**: fixed

### HIGH · Contabilidad: card “Déficit” ≠ suma “Alquiler pendiente”

- **Persona**: elena · 2026-12-10 ([Elena](24991132-919a-4205-bdf6-e1d6a7ba8d25))
- **Fix**: hero muestra **Alquiler pendiente** (= suma aptos activos); hint cableado; “Déficit vs cobrado” queda como línea secundaria (`ganancias-expense-gap`) solo si > 0
- **Estado**: fixed

### HIGH · Historial parciales muestran renta/monto completo; `details` null

- **Persona**: elena · 2026-12-10 ([Elena](24991132-919a-4205-bdf6-e1d6a7ba8d25))
- **Fix**: Historial usa `receiptListedAmount` (abono desde `details.cobro.partialAmount` cuando existe). Históricos sin `details` siguen mostrando `amount` almacenado (dato de import)
- **Estado**: fixed (parcial — legacy sin details no inventa abono)

### MEDIUM · Mora: `newRentAmount` null en parte de avisos

- **Persona**: elena · 2026-12-10
- **Fix**: CreateNotification calcula `newRentAmount`; GET list enriquece nulls con rent+%
- **Estado**: fixed

### MEDIUM · Locale EN deja español (historial, mora, shell, inquilinos, recibo)

- **Persona**: mariel / helen / elena / [qa_dark/helen](cb138abe-4506-4a41-8687-2f5284565a7a) · 2026-12-10
- **Fix**: Modal/`Cuenta`/filtros/Quitar/Unidad/mora status/historial aria + líneas/meta recibo i18n; rutas de carpeta PDF siguen ES (paths)
- **Estado**: fixed

### HIGH · Editar inquilino de sección fuera de A–F puede corromper sección

- **Persona**: qa_money · 2026-12-10 ([qa_dark/money](cb138abe-4506-4a41-8687-2f5284565a7a))
- **Fix**: opciones = A–F ∪ secciones de tenants ∪ sección del form
- **Estado**: fixed

### MEDIUM · Recibo en mes fuera de cobro anual prellena monto anual completo

- **Persona**: qa_money · 2026-12-10
- **Fix**: banner `recibo-annual-off-month` cuando periodo ≠ `billingMonth` (monto sigue editable)
- **Estado**: fixed

### LOW · Contabilidad: hints no cableados; ganancia `0` usa pill de pérdida

- **Persona**: elena · 2026-12-10
- **Fix**: hints en hero; gain `0` → `tone-pill--neutral`
- **Estado**: fixed

### LOW · Dark: bordes tenues; pill ganancia ~3.8:1

- **Persona**: qa_dark · 2026-12-10 ([qa_dark/money](cb138abe-4506-4a41-8687-2f5284565a7a))
- **Fix**: `.tone-pill--gain` → `#047857` (mejor contraste AA)
- **Estado**: fixed (bordes tenues: polish menor, abierto sin cambio)

### LOW · Operador ve CTAs a rutas prohibidas

- **Persona**: carlos · 2026-12-10 ([Carlos/Sofía](9419d16a-227e-4eae-a36d-a0f9dd2b638e))
- **Fix**: Dashboard/Recibo ocultan historial/config/recibo según permisos
- **Estado**: fixed

### MEDIUM · Carlos: KPIs de dinero en Tablero muestran “—”

- **Persona**: carlos · 2026-12-10 ([Carlos/Sofía](9419d16a-227e-4eae-a36d-a0f9dd2b638e))
- **Fix**: sin `pages.ganancias`, cobrado/falta desde recibos (`receiptListedAmount`) + tenants
- **Estado**: fixed

### MEDIUM · Sofía ve acción Recibo sin `pages.receipts_new`

- **Persona**: sofia · 2026-12-10
- **Fix**: link Recibo solo si `canPrintReceipts` (`receipts.generate`)
- **Estado**: fixed

### MEDIUM · Sofía ve UI de unidades que la API niega

- **Persona**: sofia · 2026-12-10
- **Fix**: UnitsAdminSection usa `units.create` / `units.update` (no `tenants.*`)
- **Estado**: fixed

### MEDIUM · Lista de inquilinos no muestra `billingMonth` ni `rentStartsOn`

- **Persona**: sofia · 2026-12-10
- **Fix**: bajo día de pago: mes de cobro anual + “Desde {date}”
- **Estado**: fixed

### LOW · `rentStartsOn` null: create default hoy vs update limpia

- **Persona**: sofia · 2026-12-10 (API)
- **Fix**: PATCH `null`/vacío → hoy (misma regla que create)
- **Estado**: fixed

### MEDIUM · `rentStartsOn` posterior a `contractExpiresOn` se acepta

- **Persona**: sofia · 2026-12-10 (API create tenant Z/95Z “Bad Dates”)
- **Fix**: schema + Create/UpdateTenant → 400
- **Estado**: fixed

### MEDIUM · Mensajes de validación Zod en inglés mezclados con ES

- **Persona**: sofia / elena · 2026-12-10
- **Fix**: `billingMonth` y `adminPassword` con mensajes ES
- **Estado**: fixed

---

## Probe limpio (esta oleada exploratoria)

- Annual sin `billingMonth` → 400 ES OK; annual `billingMonth=3` aparece en Contabilidad mar-2026 y **no** en dic-2026
- `rentStartsOn` futuro (2027-06) ausente en ganancias 2026; presente jun-2027 con faltante=renta
- Carlos: `GET /api/ganancias` 403 · `PUT mora-percent` 403 · create tenant 403
- Password mora incorrecta → 401 (no 500); vacía → 400
- Contabilidad pills clickables con `aria-label`/tooltip hacia `/recibo?tenantId&year&month`
- Units recientes: rentRecurrence / moraEligibility / paymentHistory / receiptPrint / GetGanancias → 49/49

---

## Mejoras sugeridas (siguen)

- CI: no mezclar backup+receipts en paralelo sin DB dedicada

## Mejoras aplicadas · 2026-12-10

- Confirmación UI antes de marcar mora `cobrada` (modal)
- Selector manual de periodo en `/mora`
- Export CSV balanza Contabilidad
- Carpetas PDF recibo/notif: mes según locale EN/ES
- Bordes dark más visibles (`--line` + tablas)
