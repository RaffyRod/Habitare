# Habitare · escenarios críticos (regresión e2e)

Catálogo SSOT para la suite **`@critical`**.  
On-commit corre solo los marcados **GATE** (rápidos, bloquean commit).  
El resto es backlog de la misma suite (expandir sin diluir el gate).

```bash
pnpm test:e2e:critical          # Playwright --grep @critical + Allure/bug-report
# Antes de cada push de branch: docs/e2e/PREPUSH-WEEKLY-BUGS.md
pnpm test:e2e:critical:raw      # Solo Playwright, sin reportes
```

Escape hatch local: `HABITARE_SKIP_CRITICAL=1` (pre-commit).

**Tag Playwright:** `{ tag: "@critical" }` (no confundir con `allure.severity("critical")` del resto del e2e).

---

## Leyenda

| Columna | Significado                                    |
| ------- | ---------------------------------------------- |
| ID      | Estable · usar en títulos `CR-xxx · …`         |
| Gate    | `G` = on-commit · `F` = full critical (expand) |
| Módulo  | Superficie Habitare                            |
| Persona | Actor mínimo recomendado                       |
| Assert  | Qué debe pasar / no pasar                      |

---

## 1. Auth · sesión · guards

| ID         | Gate | Escenario                                     | Persona | Assert                        |
| ---------- | ---- | --------------------------------------------- | ------- | ----------------------------- |
| CR-AUTH-01 | G    | Login admin válido → Dashboard                | admin   | Heading Tablero/Dashboard     |
| CR-AUTH-02 | G    | Contraseña incorrecta → error, sigue en login | admin   | `role=alert`, no entra        |
| CR-AUTH-03 | G    | Ruta protegida sin sesión → login             | anónimo | `/recibo` pide Iniciar sesión |
| CR-AUTH-04 | F    | Usuario inexistente → error                   | anónimo | alert                         |
| CR-AUTH-05 | F    | Sesión inválida/expirada no deja mutar API    | —       | 401 en POST recibos           |
| CR-AUTH-06 | F    | Logout limpia sesión y bloquea deep link      | admin   | vuelve a login                |

---

## 2. ACL · permisos · deep link

| ID        | Gate | Escenario                                             | Persona      | Assert                     |
| --------- | ---- | ----------------------------------------------------- | ------------ | -------------------------- |
| CR-ACL-01 | G    | Operator sin Contabilidad → API ganancias 403         | operator     | GET `/api/ganancias` 403   |
| CR-ACL-02 | G    | Operator no permanece en `/ganancias` (UI)            | operator     | URL no es ganancias        |
| CR-ACL-03 | G    | Laura (solo pagos) no abre Generar recibo             | laura        | sin nav recibo / redirect  |
| CR-ACL-04 | F    | Sofía no genera recibo API                            | sofia        | 403 POST receipts          |
| CR-ACL-05 | F    | Diego no abre Inquilinos                              | diego        | deny path                  |
| CR-ACL-06 | F    | Carlos cobrador: rutas propias OK + deny Config/Users | carlos       | mora/recibo/pagos OK       |
| CR-ACL-07 | F    | F5 en Contabilidad conserva acceso admin              | cont_balanza | heading + hero tras reload |
| CR-ACL-08 | F    | qa_api: UUID basura / 401-403 schemas                 | qa_api       | status esperados           |

---

## 3. Dinero · recibos · historial

| ID        | Gate | Escenario                                        | Persona    | Assert                          |
| --------- | ---- | ------------------------------------------------ | ---------- | ------------------------------- |
| CR-RCP-01 | G    | Pantalla Generar recibo carga campos clave       | admin      | fechas + Imprimir               |
| CR-RCP-02 | G    | Seleccionar inquilino rellena alquiler           | admin      | monto ≠ vacío                   |
| CR-RCP-03 | G    | POST recibo alquiler pagado → 2xx + id           | admin      | API create OK                   |
| CR-RCP-04 | F    | Recibo depósito no suma a income Contabilidad    | cont_cruce | income invariante               |
| CR-RCP-05 | F    | Recibo anulado no cuenta en income               | cont_cruce | income baja/no cuenta           |
| CR-RCP-06 | F    | Pago parcial respeta PARTIAL_AMOUNT / details    | admin      | validación o UI                 |
| CR-RCP-07 | F    | Confirm+print happy path (o skip print en CI)    | admin      | confirmación visible            |
| CR-RCP-08 | F    | Historial lista recibo recién creado             | admin      | fila / NTF o número             |
| CR-RCP-09 | F    | Anular recibo exige password admin               | luis       | 401 sin pass / OK con pass      |
| CR-HIS-01 | G    | Historial abre en período de cobro (mes vencido) | admin      | label = getDefaultBillingPeriod |

---

## 4. Contabilidad · identidades $

| ID        | Gate | Escenario                                            | Persona      | Assert                |
| --------- | ---- | ---------------------------------------------------- | ------------ | --------------------- |
| CR-ACC-01 | G    | GET ganancias mes: egresos/net/gain/faltante cuadran | cont_balanza | identidades structure |
| CR-ACC-02 | G    | Contabilidad UI: hero faltante/income visible        | elena        | testids hero          |
| CR-ACC-03 | F    | Mes futuro en ceros                                  | cont_renta   | income 0              |
| CR-ACC-04 | F    | income = Σ cobrado alquiler del periodo              | cont_cruce   | paridad API           |
| CR-ACC-05 | F    | Mant apto vs área separados                          | cont_egresos | structure fields      |
| CR-ACC-06 | F    | Legal expense entra en egresos                       | cont_egresos | delta legal           |
| CR-ACC-07 | F    | Baja inquilino saca cobrado del hero                 | cont_renta   | income baja           |
| CR-ACC-08 | F    | Annual + rentStartsOn + billingMonth                 | cont_renta   | expected rent         |
| CR-ACC-09 | F    | Export Contabilidad CSV descarga                     | elena        | download event        |
| CR-ACC-10 | F    | Pill faltante abre flujo recibo                      | elena        | nav recibo            |

---

## 5. Pagos · dashboard · tray

| ID        | Gate | Escenario                                            | Persona    | Assert                        |
| --------- | ---- | ---------------------------------------------------- | ---------- | ----------------------------- |
| CR-PAY-01 | G    | Pagos abre y Export CSV dispara download             | admin      | `habitare-pagos-*.csv`        |
| CR-PAY-02 | F    | Dashboard cobrado/pending coherente con periodo      | qa_billing | cards visibles                |
| CR-PAY-03 | F    | Paridad pending dashboard ↔ ganancias                | qa_money   | montos                        |
| CR-PAY-04 | F    | Collection tray no tapa acción crítica (dismiss)     | admin      | export/nav usable             |
| CR-PAY-05 | F    | Tray off en e2e por default (localStorage)           | —          | no bloquea clicks             |
| CR-PAY-06 | G    | Falta Tablero = rentPending; baja al pagar recibo    | admin      | data-value + owing count      |
| CR-PAY-07 | G    | Cobrar en Recibo (×4): Cobrado↑ Falta↓ owing−1       | admin      | deltas = renta exacta         |
| CR-REM-01 | G    | Pagado del período de cobro no sale en Cobros de hoy | admin      | unpaid visible · paid ausente |

---

## 6. Mora · notificaciones

| ID         | Gate | Escenario                                                 | Persona     | Assert                       |
| ---------- | ---- | --------------------------------------------------------- | ----------- | ---------------------------- |
| CR-MORA-01 | G    | Operator no puede PUT mora-percent                        | qa_operator | ≥400                         |
| CR-MORA-02 | G    | Admin ve Guardar %; operator solo lectura                 | admin / op  | botón / disabled             |
| CR-MORA-03 | F    | Desestimar mora exige password                            | mariel      | vacío → fail                 |
| CR-MORA-04 | F    | Password incorrecta en dismiss → 401                      | admin       | 401                          |
| CR-MORA-05 | F    | POST mora duplicada periodo → 409                         | admin       | 409                          |
| CR-MORA-06 | F    | Transiciones ilegales de status                           | admin       | 4xx                          |
| CR-MORA-07 | F    | % persistido + moraAmount 2 decimales                     | admin       | redondeo                     |
| CR-MORA-08 | F    | Personalizada: create + list + ACL deny                   | andres      | UI/API                       |
| CR-MORA-09 | F    | `/mora` sin sesión → login                                | anónimo     | Sign in                      |
| CR-NTF-01  | G    | Fecha contrato = rentStartsOn · path sin nombre duplicado | admin       | #n-contract + preview + ruta |

---

## 7. Inquilinos · contratos · expediente · renta

| ID        | Gate | Escenario                                 | Persona  | Assert           |
| --------- | ---- | ----------------------------------------- | -------- | ---------------- |
| CR-TNT-01 | G    | Lista inquilinos carga                    | sofia    | tabla/heading    |
| CR-TNT-02 | F    | Crear inquilino + unidad válida           | sofia    | aparece en lista |
| CR-TNT-03 | F    | Editar renta / rent-adjust con ACL        | admin    | monto nuevo      |
| CR-TNT-04 | F    | Operator no ajusta renta privilegiada     | operator | deny             |
| CR-TNT-05 | F    | Baja inquilino                            | luis     | inactive         |
| CR-TNT-06 | F    | Expediente abre docs / taboo operator     | admin/op | ACL              |
| CR-TNT-07 | F    | Contratos filtros columna no rompen lista | patricia | filas            |

---

## 8. Config · billing · backup · i18n · theme

| ID        | Gate | Escenario                               | Persona       | Assert                  |
| --------- | ---- | --------------------------------------- | ------------- | ----------------------- |
| CR-CFG-01 | G    | Configuración abre (admin)              | miguel        | heading Settings/Config |
| CR-CFG-02 | F    | Billing mode / periodo afecta dashboard | qa_billing    | periodo coherente       |
| CR-CFG-03 | F    | Backup export JSON/DB path feliz        | miguel        | download o toast OK     |
| CR-CFG-04 | F    | EN landmarks Helen tras locale          | helen         | Dashboard/Mora EN       |
| CR-CFG-05 | F    | Theme light/dark: Contabilidad legible  | qa_light/dark | hero visible            |
| CR-CFG-06 | F    | Móvil 390px: nav secciones usable       | tomas         | iconos/links            |

---

## 9. Usuarios · personal · auditoría · inversión

| ID        | Gate | Escenario                               | Persona | Assert            |
| --------- | ---- | --------------------------------------- | ------- | ----------------- |
| CR-ADM-01 | F    | Usuarios: listar + no romper ACL create | mariel  | tabla             |
| CR-ADM-02 | F    | Personal/empleados board carga          | admin   | heading empleados |
| CR-ADM-03 | F    | Acciones/audit table visible            | admin   | filas o empty OK  |
| CR-ADM-04 | F    | Mantenimiento: registrar gasto apto     | diego   | card/board        |
| CR-ADM-05 | F    | Legales: create expense                 | diego   | aparece           |

---

## Gate on-commit (checklist)

Implementados / a implementar en `e2e/web/critical-regression.e2e.ts` con `@critical`:

1. CR-AUTH-01 · CR-AUTH-02 · CR-AUTH-03
2. CR-ACL-01 · CR-ACL-02 · CR-ACL-03
3. CR-RCP-01 · CR-RCP-02 · CR-RCP-03
4. CR-ACC-01 · CR-ACC-02
5. CR-PAY-01 · CR-PAY-06 · CR-PAY-07
6. CR-REM-01
7. CR-MORA-01 · CR-MORA-02
8. CR-HIS-01
9. CR-NTF-01
10. CR-TNT-01
11. CR-CFG-01

**Objetivo runtime:** ≤ ~5–8 min local con `dev:all` ya arriba (o webServer Playwright).

---

## Política commit

1. `lint-staged` (Prettier)
2. `pnpm test:e2e:critical`
3. Si falla → `bug-report.html` + Allure · **commit abortado**
4. Skip explícito: `HABITARE_SKIP_CRITICAL=1 git commit …` (solo emergencia)

CI push sigue con `pnpm test:e2e:attack` (ola hostil completa ≠ gate).
