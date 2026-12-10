# Reporte · oleada “romper la app” (usuarios reales)

**Fecha:** 2026-12-10  
**Rama:** `chore/v2.0.4`  
**Método:** cada persona del panel actúa como usuario real — entra a **sus** pantallas, fuerza filtros/búsqueda/Escape/tabs/F5, deep-link a lo prohibido, y (admins/QA) golpea API basura. Contadores además cuadra Contabilidad.

Playbooks: [README](./README.md) · bugs: [BUGS-FULL-APP](./BUGS-FULL-APP.md) · [BUGS-CONTABILIDAD](./BUGS-CONTABILIDAD.md) · [BUGS-EDGE-MORA](./BUGS-EDGE-MORA.md)

---

## Resultado de suites (esta oleada)

| Suite                                     | Qué hace                                                                                                           | Resultado                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `personas-break-full-app.e2e.ts`          | **27 personas** × rutas propias con ataque hostil + focalizados Mariel/Carlos/operadores/contadores/API/i18n/theme | **35/35**                             |
| `contadores-full-app.e2e.ts`              | C1–C5: 15 rutas + balanza + futuro 0 + cruce + edges renta/egresos/ACL/CSV                                         | **13/13**                             |
| **Break + contadores (corrida conjunta)** | Misma oleada                                                                                                       | **48/48**                             |
| Oleadas previas (mismo día)               | `personas-full-app` + `personas-edge-full-app` + mora + theme                                                      | **57+6+4** verdes (ver BUGS-FULL-APP) |

---

## Quién atacó qué

### Panel usuarios (15)

| Persona  | Rol / foco           | Superficie atacada                                              | Veredicto                                       |
| -------- | -------------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| Mariel   | Admin dueña          | 15 rutas + Contabilidad/mora/recibo/usuarios/config             | Estable                                         |
| Elena    | Contabilidad         | 15 rutas + hero/tabs Contabilidad                               | Estable                                         |
| Carlos   | Cobrador             | recibo/pagos/notif/mora + ACL fuera (ganancias/usuarios/config) | Estable · `%` mora disabled · API ganancias 403 |
| Sofía    | Inquilinos           | inquilinos/contratos + deny ganancias/usuarios/config           | Estable                                         |
| Diego    | Inversión            | mantenimientos + ACL                                            | Estable                                         |
| Laura    | Solo pagos           | pagos + ACL                                                     | Estable                                         |
| Andrés   | Notif + mora         | notif/mora/historial                                            | Estable                                         |
| Patricia | Contratos            | contratos/inquilinos + ACL                                      | Estable                                         |
| Miguel   | Config/backup        | 15 rutas admin                                                  | Estable (sin restore destructivo)               |
| Rosa     | Historial            | historial/notif/mora                                            | Estable                                         |
| Tomás    | Móvil 390px          | rutas operator + F5                                             | Estable                                         |
| Helen    | EN                   | Config→EN + dashboard/mora/historial/ganancias                  | Estable                                         |
| Javier   | Filtros Contabilidad | 15 rutas admin                                                  | Estable                                         |
| Carmen   | Alcance año          | 15 rutas admin                                                  | Estable                                         |
| Luis     | Bajas/anular         | 15 rutas admin                                                  | Estable                                         |

### Panel QA (7)

| Persona            | Foco                                | Veredicto                        |
| ------------------ | ----------------------------------- | -------------------------------- |
| qa_money           | Identidades $                       | Estable                          |
| qa_i18n            | EN + a11y                           | Estable                          |
| qa_api             | UUID basura / 401-403 / PATCH vacío | Estable · no-UUID → 4xx (no 500) |
| qa_billing         | Periodos / mes futuro 0             | Estable                          |
| qa_regress         | Regresión full admin                | Estable                          |
| qa_light / qa_dark | Contraste + Contabilidad            | Estable                          |

### Contadores seniors (5)

| Persona                  | Foco Contabilidad                           | Veredicto |
| ------------------------ | ------------------------------------------- | --------- |
| Nora (`cont_balanza`)    | Identidades net/egresos + F5/ACL/CSV Pagos  | Estable   |
| Héctor (`cont_renta`)    | annual / rentStartsOn / parcial bare / baja | Estable   |
| Irene (`cont_egresos`)   | mant apto≠área + doble faltante UI          | Estable   |
| Óscar (`cont_tendencia`) | 15 rutas + chart año                        | Estable   |
| Paula (`cont_cruce`)     | depósito/mora≠income · anular revierte      | Estable   |

---

## Qué tenemos estable (por módulo)

| Módulo              | Estado  | Notas                                                                      |
| ------------------- | ------- | -------------------------------------------------------------------------- |
| Login / sesión      | Estable | F5 conserva sesión en rutas atacadas                                       |
| Tablero             | Estable | Periodo + KPIs; operadores sin Contabilidad no rompen                      |
| Inquilinos          | Estable | Alta visible; inactivos toggle; recurrencia/fechas validadas en API        |
| Contratos           | Estable | Listado usable                                                             |
| Recibo              | Estable | Selector inquilino; deep-link desde Contabilidad                           |
| Notificaciones      | Estable | **ID `NTF-…` readonly** (no se puede forjar a mano)                        |
| Mora                | Estable | Admin edita `%`; operator disabled; password incorrecta → 401              |
| Historial           | Estable | Filtros / búsqueda                                                         |
| Pagos               | Estable | Export CSV descarga `habitare-pagos-*.csv`                                 |
| Inversión           | Estable | Tablero / CTA alta                                                         |
| Contabilidad        | Estable | Hero alquiler pendiente ≠ déficit; futuro en ceros; activos only en income |
| Manejo de empleados | Estable | Label nuevo; nómina no mezcla con shortfall                                |
| Usuarios            | Estable | Tabla admin                                                                |
| Config              | Estable | Idioma EN/ES; backup UI (restore no forzado en break)                      |
| Acciones / Perfil   | Estable | Búsqueda audit + perfil                                                    |
| ACL                 | Estable | Deep-link deny + API 401/403 en ganancias/operator                         |

---

## Hallazgos de esta oleada

### Comportamiento confirmado (no es bug)

1. **ID de notificación readonly** — el campo `#n-id` viene precargado `NTF-YYYYMMDD-XXXX` y no es editable. Un usuario real no puede tipear `NTF-BAD`. El ataque lo valida explícitamente.
2. **Contabilidad sin export CSV propio** — la mejora “export balanza” sigue abierta; el export estable está en **Pagos**.
3. **Cobros de inactivos** — pueden quedar en filas API de auditoría; el **hero** solo suma activos (producto intencional).

### Mejoras aplicadas (2026-12-10 · v2)

- Confirmación UI antes de marcar mora `cobrada`
- Selector manual de periodo en `/mora` (elegibles + seguimiento + KPIs)
- Export CSV balanza Contabilidad (`ganancias-export-csv`)
- Carpetas/nombres PDF de recibo y notificaciones siguen locale EN/ES
- Dark: `--line` más visible + bordes de tablas densas

**Contabilidad $:** sin abiertos de cuadre en [BUGS-CONTABILIDAD](./BUGS-CONTABILIDAD.md) tras C1–C5 + edges automatizados.

---

## Cobertura automatizada nueva

- `e2e/web/helpers/breakApp.ts` — ataques por pantalla (usuario real)
- `e2e/web/personas-break-full-app.e2e.ts` — 27 personas + focalizados
- `e2e/web/helpers/contadores.ts` + edges en `contadores-full-app.e2e.ts`

---

## Cómo re-correr

```bash
# Oleada romper-app (todas las personas)
pnpm exec playwright test --project=chromium-web e2e/web/personas-break-full-app.e2e.ts

# Contadores + Contabilidad edges
pnpm exec playwright test --project=chromium-web e2e/web/contadores-full-app.e2e.ts
```

Con API/Vite ya arriba: `$env:HABITARE_E2E_SKIP_WEBSERVER='1'`.
