# U9 · Miguel Config

| Campo    | Valor                             |
| -------- | --------------------------------- |
| Username | `miguel`                          |
| Password | `miguel123`                       |
| Rol      | `admin`                           |
| Display  | Miguel Config                     |
| Mora     | Configura `%` · backup / settings |
| App      | `http://127.0.0.1:5173`           |

## Obligaciones de esta ficha (app completa)

No uses un README como fuente de verdad: **todo el método está aquí**.

1. Recorre **todas** las rutas listadas abajo con acción real (buscar, filtrar, menú, guardar, generar…). Humo de headings no cuenta.
2. Fuerza los **edge cases** de esta ficha + transversales (F5/sesión, deep link, API 401/403 en lo prohibido).
3. **Reporta defectos** en `BUGS-FULL-APP.md` (o `BUGS-EDGE-MORA.md` si es solo mora) con la plantilla de abajo.
4. **Sugiere mejoras** aunque no haya crash (sección Mejoras).
5. Cierra la sesión con checklist avanzada solo si hay evidencia (trace, HTTP, screenshot, SQL).

### Plantilla de defecto (copiar a BUGS-*.md)

```md
### SEV · Título corto

- **Persona**: miguel · YYYY-MM-DD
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

- **Persona**: miguel · módulo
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

Atacas **configuración, backup y persistencia**. El `%` de mora vive en `app_settings`; si backup/restore o migraciones lo rompen, es tuyo. También atacas que settings no dejen la API en 500.

## Superficie de ataque

| Módulo           | Qué miras                                    |
| ---------------- | -------------------------------------------- |
| `/mora`          | Guardar % con password                       |
| `/configuracion` | Backup/export/import, branding, billing mode |
| `/acciones`      | Audit “Actualizó % de mora…”                 |
| DB               | `app_settings.mora_percent`                  |

## Edge cases que debes forzar

1. PUT `%` 0, 100, 7.5, -1, 101 → validación (0–100); sin 500.
2. Password incorrecta → 401; vacía → 4xx; **nunca** INTERNAL por audit uuid.
3. Cambiar `%` → fila audit con entityId UUID válido.
4. Export/restore backup: `%` y notificaciones mora intactas.
5. Billing `same_month` vs `next_month` (Config) + impacto en cola (coordinar QA4).
6. Tras migraciones 0022/0023, columna `mora_percent` NOT NULL default 5.
7. Dos admins cambian `%` casi a la vez: último gana; ambos quedan auditados.

## Cómo reportar defectos

```md
### CRITICAL · UpdateMoraPercent 500 por entityId="1" no uuid

### HIGH · restore backup deja mora_percent null / default silencioso
```

## Mejoras que debes sugerir

- Settings de mora también en `/configuracion` (single source) además de `/mora`.
- Historial de cambios de % (tabla pequeña).
- Validación UI antes de PUT (min/max) con mensaje i18n.

## No debe ocurrir

- 500 al guardar settings.
- Backup que silencie o resetee `%` sin avisar.

## Checklist

- [ ] % bordes 0/100/decimal
- [ ] Sin 500; audit UUID
- [ ] Backup/restore coherente
- [ ] ≥1 defecto o mejora
