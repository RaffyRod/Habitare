# Reporte · edge Cola de mora (panel personas)

Fecha: 2026-12-10 · Suite: `e2e/web/personas-edge-mora.e2e.ts` + unit eligibility / UpdateMoraPercent

Playbooks: cada `u*.md` / `qa*.md` (Obligaciones + edges + reporte + mejoras).  
**Humo full-app ≠ cierre de checklist.**

El walk full-app anterior era humo (abre pantallas). Este pase atacó checklists QA1/QA3/QA5.

## Bugs encontrados

### 0. HIGH · Recibo `parcial` eximía de cola de mora — FIXED

- **Quién**: revalidación cálculo automático · 2026-12-10
- **Repro**: inquilino con alquiler `parcial` (abono) para el periodo → no aparecía en Elegibles
- **Esperado**: solo `pagado` limpia mora; parcial/pendiente/depósito siguen elegibles
- **Fix**: `listMoraEligible` exige `status === "pagado"` + type alquiler; tests parcial/depósito/anual/paymentDay 31
- **Estado**: fixed

### 1. CRITICAL · Guardar % de mora → 500 INTERNAL — FIXED

- **Quién**: QA1 Strict-Money (`qa_money`)
- **Repro**: `PUT /api/settings/mora-percent` con password válido (p. ej. `7.5`)
- **Causa**: `UpdateMoraPercent` auditaba `entityId: "1"`; `audit_logs.entity_id` es UUID → Postgres falla → `Error interno`
- **Efecto**: GET leía el % (a veces residual), pero **nadie podía persistir un cambio de %** de forma fiable vía API/UI
- **Fix**: `entityId: actorUserId` en `UpdateMoraPercent.ts` + unit test

### 2. MEDIUM · Reimpresión de mora con vencimiento/días falsos — FIXED

- **Quién**: cualquier operador al “Reimprimir” (cobrada) o re-emitir
- **Causa**: `reprint()` usaba `dueIso: n.issueDate` y `daysLate: 5` hardcodeado
- **Efecto**: carta PDF con fecha de vencimiento = emisión y siempre “5 días”
- **Fix**: `dueDateForPeriod(period, paymentDay)` + días reales; toast distinto “reimpresa” vs “emitida”

### 3. PRODUCT · `cobrada` es irreversible — FIXED

- **Quién**: Carlos / QA3
- **Hallazgo**: `emitida→cobrada` no pedía password; luego **no había** `cobrada→emitida`
- **Riesgo**: click erróneo de cobrador dejaba la mora cerrada
- **Fix**: Admin/superadmin puede `cobrada→emitida` con password (API `UpdateMoraStatus` + UI Mora/Historial)

## Controles que sí pasaron (edge)

| Check                                                         | Resultado        |
| ------------------------------------------------------------- | ---------------- |
| Carlos (operator) desestimar → 403                            | OK               |
| Carlos cambiar % → ≥400                                       | OK               |
| cobrada→emitida (mora-status + Historial) → ≥400              | OK               |
| POST mora duplicada tras desestimada → 409                    | OK               |
| Password incorrecta desestimar → 401                          | OK               |
| Password vacío al guardar % → ≥400                            | OK               |
| `%` 7.5 persiste + redondeo 12345.67×7.5%=925.93              | OK (tras fix #1) |
| Elegibilidad: &lt;5 días / inactivo / cobrada bloquea Generar | OK (unit)        |

## Cómo re-correr

```bash
pnpm exec playwright test e2e/web/personas-edge-mora.e2e.ts --project=chromium-web
pnpm exec vitest run src/lib/moraEligibility.test.ts server/src/application/settings/UpdateMoraPercent.test.ts
```
