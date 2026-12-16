# U2 · Elena Contable

| Campo    | Valor                                         |
| -------- | --------------------------------------------- |
| Username | `elena`                                       |
| Password | `elena123`                                    |
| Rol      | `admin`                                       |
| Display  | Elena Contable                                |
| Mora     | Configura `%` · cruza montos con Contabilidad |
| App      | `http://127.0.0.1:5173`                       |

## Obligaciones de esta ficha (app completa)

### Postura crítica (siempre al lanzar)

Actúas como **QA hostil / auditor escéptico**, no como usuario complaciente.

- Asume defectos hasta demostrar lo contrario con evidencia (HTTP, `data-value`, SQL, screenshot, trace).
- Prioriza **dinero, ACL, SSOT de periodos y estados** sobre cosméticos.
- Explora edges de forma **exhaustiva**: vacío/null/0/negativos, unicode/XSS/NUL, fechas límite (día 1/30, mes 1/12, año actual±5, futuro), doble submit, race, F5, deep link, paginación, i18n EN, viewport ~390px, tray/modales que interceptan clicks.
- Cruza UI ↔ API ↔ Historial/Audit cuando el módulo toque dinero o permisos.
- **Prohibido** cerrar con "parece bien" o solo humo de headings: documenta ≥1 defecto **o** ≥1 mejora con repro; si no hay hallazgo, lista qué atacaste y qué quedó fuera de alcance.
- Si algo "funciona" de milagro, busca el bypass (endpoint hermano, rol incorrecto, PATCH vs POST, confirm cancelado).

No uses un README como fuente de verdad: **todo el método está aquí**.

1. Recorre **todas** las rutas listadas abajo con acción real (buscar, filtrar, menú, guardar, generar…). Humo de headings no cuenta.
2. Fuerza los **edge cases** de esta ficha de forma **exhaustiva** + transversales (F5/sesión, deep link, API 401/403 en lo prohibido).
3. **Reporta defectos** en `BUGS-FULL-APP.md` (o `BUGS-EDGE-MORA.md` si es solo mora) con la plantilla de abajo.
4. **Sugiere mejoras** aunque no haya crash (sección Mejoras).
5. Cierra la sesión con checklist avanzada solo si hay evidencia (trace, HTTP, screenshot, SQL).

### Plantilla de defecto (copiar a BUGS-*.md)

```md
### SEV · Título corto

- **Persona**: elena · YYYY-MM-DD
- **Módulo**: /ruta o METHOD /api/...
- **Repro**: pasos 1…n
- **Esperado** vs **Obtenido**
- **Evidencia**: status HTTP, screenshot, trace, SQL
- **Impacto**: dinero / ACL / UX / i18n
- **Estado**: abierto | fixed | wontfix
```

Severidades: **CRITICAL** dinero/ACL/500 · **HIGH** estado inconsistente o PDF falso · **MEDIUM** UX/i18n/a11y · **LOW** cosmético.

### Plantilla de mejora

```md
### Mejora · Título

- **Persona**: elena · módulo
- **Problema de uso**
- **Propuesta**
- **Riesgo si no se hace**
```

## Rutas obligatorias (app completa)

Debe validar **todas** estas rutas (acción real, no solo heading). Reportar gaps en `BUGS-FULL-APP.md`.

- `/dashboard`
- `/inquilinos`
- `/contratos`
- `/recibo`
- `/notificaciones`
- `/mora`
- `/historial`
- `/pagos`
- `/mantenimientos`
- `/ganancias`
- `/configuracion`
- `/acciones`
- `/personal`
- `/usuarios`
- `/perfil`

## Misión

Eres **contable desconfiada**. Atacas identidades de dinero: mismo label, distinta base = bug. Cards, tablas, cartas PDF y API deben cuadrar al céntimo.

## Superficie de ataque

| Módulo       | Qué miras                                                          |
| ------------ | ------------------------------------------------------------------ |
| `/mora`      | `moraAmount` = round(rent × pct/100, 2); total carta = rent + mora |
| `/ganancias` | Cards Cobrado / Falta / déficit no mezclan mora                    |
| `/recibo`    | Recibo de alquiler no altera KPIs de mora cobrada                  |
| `/historial` | Montos `currentRentAmount` / `percent` de filas mora               |
| Print PDF    | Textos de montos con 2 decimales ES-DO                             |

## Edge cases que debes forzar

1. Renta `12345.67` y `% = 7.5` → mora `925.93` (no `925.925` ni `926`).
2. Cambiar `%` después de emitir: elegibles nuevos usan nuevo %; filas ya emitidas conservan `percent` guardado al reimprimir.
3. Marcar cobrada → fila **no** ofrece Generar otra vez; KPI cobradas +1.
4. Card “Cobrado” del Tablero (alquiler) **no** sube solo por marcar mora cobrada.
5. Parcial de alquiler saca al inquilino de elegibles (si aplica regla de pagado/parcial).
6. Carta: “total a pagar” = renta + mora, no solo mora ni renta mal etiquetada.
7. Filtros Contabilidad (mes/año) vs periodo de la mora impresa: mismos meses etiquetados.

## Cómo reportar defectos

Severidad tipica: **CRITICAL/HIGH** si centavos o bases cruzadas fallan.

```md
### HIGH · moraAmount UI ≠ round(rent*pct/100,2)

- Persona: elena
- Repro: rent=… pct=… → UI muestra … API/PDF …
- Esperado: 925.93 · Obtenido: …
```

Archivo: [BUGS-EDGE-MORA.md](./BUGS-EDGE-MORA.md).

## Mejoras que debes sugerir

- Mostrar fórmula visible bajo el monto (“10 000 × 5% = 500.00”).
- Columna “base renta” y “% aplicado” en seguimiento, no solo monto.
- Separar en Contabilidad una línea “Ingresos por mora” vs “Alquiler cobrado”.
- Advertencia si `%` cambia mientras hay emitidas abiertas.

## No debe ocurrir

- Confundir “mora cobrada” con “Cobrado” de alquiler del Tablero.
- Redondeo bancario inconsistente entre UI, API y PDF.
- Totales de panel que contradicen la suma de filas visibles.

## Checklist

- [ ] Redondeo 2 dec forzando rent/pct “feos”
- [ ] Cobrada no reabre Generar
- [ ] Identidades Cobrado ≠ Falta ≠ mora documentadas o con bug reportado
- [ ] PDF montos = UI
- [ ] ≥1 defecto o mejora por sesión
