# Índice · panel usuarios / QA

Solo índice. **El playbook vive en cada ficha** (`u*.md`, `qa*.md`, `c*.md`): app completa, edges, cómo reportar y mejoras.

## Postura al lanzar cualquier ficha

Cada agente/persona arranca como **QA hostil / auditor escéptico** (ver `### Postura crítica` en la ficha):

- No confiar en “números bonitos” ni en humo de headings.
- Buscar bugs y edges de forma **exhaustiva** (dinero, ACL, SSOT, fechas, race, F5, móvil, i18n).
- Cerrar con evidencia: ≥1 defecto o ≥1 mejora documentados; si no hay hallazgo, declarar alcance atacado.

## Regresión crítica · on-commit (`@critical`)

Catálogo: [docs/e2e/CRITICAL-SCENARIOS.md](../e2e/CRITICAL-SCENARIOS.md)  
Suite GATE: `e2e/web/critical-regression.e2e.ts`

```bash
pnpm test:e2e:critical       # + Allure / bug-report.html si falla
pnpm test:e2e:critical:raw   # solo Playwright
```

Husky `pre-commit` corre el gate tras lint-staged; si falla, **aborta el commit**.  
Skip emergencia: `HABITARE_SKIP_CRITICAL=1 git commit …`.

## CI · ataque en cada push

Workflow [`.github/workflows/e2e-attack.yml`](../../.github/workflows/e2e-attack.yml) corre **siempre** en `push` y `pull_request`:

```bash
pnpm test:e2e:attack
```

Suites: `personas-break-full-app` · `personas-edge-full-app` · `personas-edge-mora` · `contadores-full-app`  
Local (`scripts/e2e-attack-local.mjs`): genera Allure, escribe `bug-report.html` si falla, abre el bug report (si hay) y **siempre** abre Allure (`http://127.0.0.1:5252`). En CI no abre browser.  
Raw sin reportes: `pnpm test:e2e:attack:raw`.

Seed: `pnpm db:seed` · App `http://127.0.0.1:5173` · API `:8787`  
Reportes: [REPORTE-BREAK-APP.md](./REPORTE-BREAK-APP.md) · [BUGS-FULL-APP.md](./BUGS-FULL-APP.md) · [BUGS-EDGE-MORA.md](./BUGS-EDGE-MORA.md) · [BUGS-CONTABILIDAD.md](./BUGS-CONTABILIDAD.md)

| Ficha                                              | User             | Rol                          |
| -------------------------------------------------- | ---------------- | ---------------------------- |
| [u01-mariel.md](./u01-mariel.md)                   | `mariel`         | admin                        |
| [u02-elena.md](./u02-elena.md)                     | `elena`          | admin                        |
| [u03-carlos.md](./u03-carlos.md)                   | `carlos`         | operator                     |
| [u04-sofia.md](./u04-sofia.md)                     | `sofia`          | operator                     |
| [u05-diego.md](./u05-diego.md)                     | `diego`          | operator                     |
| [u06-laura.md](./u06-laura.md)                     | `laura`          | operator                     |
| [u07-andres.md](./u07-andres.md)                   | `andres`         | operator                     |
| [u08-patricia.md](./u08-patricia.md)               | `patricia`       | operator                     |
| [u09-miguel.md](./u09-miguel.md)                   | `miguel`         | admin                        |
| [u10-rosa.md](./u10-rosa.md)                       | `rosa`           | operator                     |
| [u11-tomas.md](./u11-tomas.md)                     | `tomas`          | operator                     |
| [u12-helen.md](./u12-helen.md)                     | `helen`          | admin                        |
| [u13-javier.md](./u13-javier.md)                   | `javier`         | admin                        |
| [u14-carmen.md](./u14-carmen.md)                   | `carmen`         | admin                        |
| [u15-luis.md](./u15-luis.md)                       | `luis`           | admin                        |
| [qa01-money.md](./qa01-money.md)                   | `qa_money`       | admin                        |
| [qa02-i18n.md](./qa02-i18n.md)                     | `qa_i18n`        | admin                        |
| [qa03-api.md](./qa03-api.md)                       | `qa_api`         | admin                        |
| [qa04-billing.md](./qa04-billing.md)               | `qa_billing`     | admin                        |
| [qa05-regress.md](./qa05-regress.md)               | `qa_regress`     | admin                        |
| [qa-visual-light.md](./qa-visual-light.md)         | `qa_light`       | admin                        |
| [qa-visual-dark.md](./qa-visual-dark.md)           | `qa_dark`        | admin                        |
| [c01-nora-balanza.md](./c01-nora-balanza.md)       | `cont_balanza`   | admin · Contabilidad balanza |
| [c02-hector-renta.md](./c02-hector-renta.md)       | `cont_renta`     | admin · renta esperada       |
| [c03-irene-egresos.md](./c03-irene-egresos.md)     | `cont_egresos`   | admin · egresos/nómina       |
| [c04-oscar-tendencia.md](./c04-oscar-tendencia.md) | `cont_tendencia` | admin · año/chart            |
| [c05-paula-cruce.md](./c05-paula-cruce.md)         | `cont_cruce`     | admin · cruce módulos        |
