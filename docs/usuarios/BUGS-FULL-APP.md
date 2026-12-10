# Reporte · app completa (panel 22 · 2026-12-10)

Oleada + **fixes** aplicados en la misma sesión. Re-validación: suites personas edge + unit mora.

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

### MEDIUM · Backup restore E2E flaky / sin toast

- Re-verificar **en aislamiento** (falló con suites en paralelo + ENOENT traces)
- **Estado**: abierto · no confirmado como bug de producto

---

## Mejoras sugeridas (siguen)

- Confirmación UI antes de marcar cobrada (ahora hay undo admin, pero el click sigue siendo 1-tap)
- Selector manual de periodo en `/mora`
- CI: no mezclar backup+receipts en paralelo sin DB dedicada
