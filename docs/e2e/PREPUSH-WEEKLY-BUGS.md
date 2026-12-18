# Pre-push · bugs de la última semana (antes de cada push de branch)

Validar que **siguen cerrados** antes de `git push` en `chore/v2.2.0` (y branches hijos).  
Gate automático: `pnpm test:e2e:critical` (incluye CR-PAY-06/07, CR-REM-01, CR-HIS-01, CR-NTF-01).

Fecha de corte: bugs reportados / hotfixeados **2026-12-11 → 2026-12-18** (+ oleada panel 22 si aún aplica).

---

## Checklist dinero / Tablero (alta prioridad)

| #   | Bug (síntoma)                                                                                                                       | Fix esperado                                                                                  | Cómo validar                                                            | Gate                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------- |
| 1   | **Ajuste de alquiler / fecha efectividad** mal aplicada (renta vieja o nueva en el mes equivocado) — _fix 2026-12-16 `0a27515`_     | `effectiveFrom` + rates; próximo ajuste después del último; Contabilidad usa tasa al due date | Inquilinos → Ajustar alquiler con fecha; Contabilidad/Falta del período | `rent-adjust.e2e` + smoke |
| 2   | **Falta por cobrar** monto ≠ pendientes; “faltan 2” pero deben más (también reparación `rentStartsOn` import) — _`e5b1ccc` + 2.1.5_ | `rentPending` + conteo `faltante>0`; migración 0035 floor starts                              | Tablero = Contabilidad; meta cobros del mes                             | CR-PAY-06                 |
| 3   | Tras **pagar recibo**, sigue en Falta / no sube Cobrado                                                                             | Shortfall SSOT; refresh al volver                                                             | Recibo Completo → Tablero: Cobrado↑ Falta↓ owing−1 (×4)                 | CR-PAY-07                 |
| 4   | **Cobros de hoy** muestra quien ya pagó el período de cobro (p. ej. Luis)                                                           | Filtro `fullyPaidCollectionIds`                                                               | Pagado del mes de cobro ausente en panel hoy                            | CR-REM-01                 |
| 5   | Confundir Falta (~pendientes mes) con total “hoy + pendientes”                                                                      | Copy: Falta = Contabilidad; hoy es otro panel                                                 | UI hints Tablero                                                        | manual                    |

## Checklist fechas / recibo / contratos

| #   | Bug                                                                             | Fix esperado                            | Cómo validar                               | Gate               |
| --- | ------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------ | ------------------ |
| 5   | **Historial** abre en mes calendario, no período de cobro                       | `getDefaultBillingPeriod`               | Historial label = mes vencido (next_month) | CR-HIS-01          |
| 6   | **Notificaciones**: fecha contrato ≠ inicio alquiler; path con nombre duplicado | `rentStartsOn` + path limpio            | Preview + `#n-contract` + ruta             | CR-NTF-01          |
| 7   | **Inicio de alquiler** gray-out / no editable al corregir                       | Campo editable en edit                  | Inquilinos → editar → inicio               | (2.1.1) smoke      |
| 8   | Editar inicio inventa fecha desde alta / cancel toast error                     | null no inventa; cancel sin toast error | Edit null + cancel confirm                 | (2.1.2) smoke      |
| 9   | Contabilidad/Cobros diverge por `rentStartsOn` null                             | floor null→`createdAt`                  | Contabilidad = Cobros shortfalls           | CR-ACC / CR-PAY-06 |

## Checklist UX / CI / ocupancia

| #   | Bug                                                                     | Fix esperado                                        | Cómo validar                            | Gate            |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------- | --------------- |
| 10  | **Pagos** Export CSV no descarga                                        | Download `habitare-pagos-*.csv`                     | Pagos → Export                          | CR-PAY-01       |
| 11  | **Ocupancia / unidad** edges (doble activo, apto ocupado)               | Reject / mensajes claros                            | Crear inquilino en apto ocupado → error | (2.1.3) smoke   |
| 12  | Tablas Inquilinos/Historial/Contratos con scroll horizontal innecesario | Density denser                                      | Abrir 3 páginas, sin scroll H forzado   | smoke           |
| 13  | Diálogo **Windows/Cursor Print** en vez de preview Habitare/Sumatra     | Solo en **browser**; Electron → `printHtml` preview | Imprimir en `.exe`, no en Vite          | manual Electron |
| 14  | CI **429** en ola attack / dual trigger                                 | Rate relax CI + attack push-only                    | Push branch → CI verde                  | CI              |

## Oleada panel 22 (2026-12-10) — ya fixed; no reabrir sin evidencia

Contabilidad déficit≠pendiente, parciales Historial, mora %, UUID→400, futuro sin renta, i18n EN, ACL Carlos/Sofía, etc. → ver [BUGS-FULL-APP.md](../usuarios/BUGS-FULL-APP.md) / [BUGS-CONTABILIDAD.md](../usuarios/BUGS-CONTABILIDAD.md).  
**Abiertos reales allí:** polish LOW bordes dark (opcional).

---

## Ritual pre-push (v2.2.0)

1. `pnpm test:e2e:critical` → debe pasar (bloquea commit/push local vía hook).
2. Si tocaste dinero/Tablero/renta: smoke filas **1–4** (efectividad + Falta + cobro + Cobros de hoy).
3. Si tocaste print: validar en **Electron**, no en Cursor browser.
4. Solo entonces `git push -u origin HEAD`.
