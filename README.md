# 🏠 Habitare

App de escritorio para Windows que te ayuda a administrar un residencial: inquilinos, recibos, pagos, contratos, notificaciones, inversión, ganancias y cobros del día.

Sin navegador raro ni instalar bases de datos a mano. Abres Habitare y listo.

**Versión actual:** `2.2.0` ✨

---

## 🚀 Para empezar

### 1. Instalar

1. Abre el instalador `Habitare Setup 2.2.0.exe` (queda en la carpeta `release/` al empaquetar).
2. Sigue el asistente (puedes elegir la carpeta).
3. Abre **Habitare** desde el menú Inicio o el acceso directo.

### 2. Primer uso

1. Inicia sesión con tu usuario.
2. Si es la **primera vez**, verás **Setup**: logo, datos de la empresa e importación opcional.
3. El administrador local se crea solo — cámbialo después en **Mi perfil**.

La app arranca sola: base de datos incluida + API local + pantalla de trabajo. 💪

---

## ✨ Qué puedes hacer

| Área                  | Para qué sirve                                                                   |
| --------------------- | -------------------------------------------------------------------------------- |
| 📊 **Dashboard**      | Resumen + periodo por mes (datos reales de recibos); contraste light/dark        |
| 👥 **Inquilinos**     | Alta, edición, baja, **ajuste de alquiler** con vigencia e importación CSV/Excel |
| 📁 **Expediente**     | Documentos del inquilino (PDF/imagen) + vencimiento de contrato en UI            |
| 📄 **Contratos**      | Quién tiene contrato, **inicio de alquiler**, vencidos o sin contrato            |
| 🧾 **Recibo**         | Generar, corregir **inicio de alquiler**, monto en letras, vista previa + PDF    |
| ✉️ **Notificaciones** | Aumento, desalojo, **personalizada** o **mora** + PDF + historial                |
| 🚨 **Cola de mora**   | Anidada en Notificaciones; elegibles (≥5 días); emitir / cobrar / desestimar     |
| 📧 **Correo**         | Recordatorios y mora por Gmail (configuración + envíos programados)              |
| 🔔 **Aviso de cobro** | Tray el día de pago (hora de inicio configurable; cada 2 h; Luego = hora)        |
| 🗂️ **Historial**      | Recibos y notificaciones; el admin puede editar (con contraseña)                 |
| 💵 **Pagos**          | Seguimiento de pagos por inquilino o unidad + **export CSV**                     |
| 🔧 **Inversión**      | Mantenimientos (tablero) + **gastos legales** por inquilino                      |
| 💰 **Contabilidad**   | Neto vs egresos, alquiler pendiente vs déficit, **export CSV** (admin)           |
| 👷 **Empleados**      | **Manejo de empleados**: nómina, horario, vacaciones (admin · menú cuenta)       |
| 🕘 **Acciones**       | Historial de quién creó, editó o borró datos (solo admin)                        |
| 👤 **Usuarios**       | Alta de usuarios, pantallas del menú y permisos (admin / super admin)            |
| ⚙️ **Configuración**  | Logo, branding, backup multi-día, mail, tema, **idioma** (ES/EN) y mes de cobro  |
| 🪄 **Setup inicial**  | Primera configuración si no hay instalación previa                               |

---

## 🌐 Idioma (ES / EN)

La interfaz está en **español** por defecto y se puede cambiar a **inglés**.

1. **Instalador Windows** — al inicio del Setup de Habitare eliges Español o English (NSIS). Ese idioma queda en `Documentos\Habitare\install-locale.txt` y la app lo usa en el primer arranque.
2. **Configuración inicial** (usuarios nuevos) — paso **1 · Idioma** antes de empresa/logo.
3. **Configuración → Idioma** — se puede cambiar en cualquier momento.

- El idioma de la UI se guarda en este equipo (`localStorage`).
- Aplica a menú, pantallas, toasts, roles y etiquetas de auditoría.
- Carpetas PDF de **recibos y notificaciones**: el **mes** del path sigue el idioma de la UI (ES/EN).

Pruebas: `src/i18n/i18n.coverage.test.ts` (paridad ES/EN) y `e2e/web/locale.e2e.ts` (ambos idiomas en pantallas).

---

## 💰 Contabilidad

Solo **admin** (menú del avatar → **Contabilidad**):

- Hero **Cobrado** + **egresos** + **alquiler pendiente** (≠ **déficit vs cobrado**).
- Tabla por apto: cobrado − legales − mant.; pill a **Recibo** con `tenantId` + periodo.
- **Export CSV** de balanza (estructura + filas de apartamentos).
- Ingreso hero = solo inquilinos **activos**; periodos **futuros** en ceros (sin renta/nómina inventada).
- Alcance **mes** o **año entero**; identidades en **céntimos** en el API.
- SSOT de ocupación: `rentStartsOn`, o **alta** (`createdAt`) si el inicio es null — mismo tope que Recibo/Cobros.
- Abono **parcial** sin monto registrado cuenta **0** cobrado (Historial y Contabilidad alineados).

---

## 🚨 Cola de mora

- Vive bajo **Notificaciones** (pestaña Mora); no satura el menú principal.
- Elegibles automáticos: atraso ≥ **5 días**, modo de cobro (mismo mes / mes siguiente), periodo **manual**.
- Solo alquiler **pagado** limpia elegibilidad (`parcial` / depósito / pendiente siguen en cola).
- Respeta recurrencia **anual**, `rentStartsOn` y bajas.
- Flujos: emitir PDF, **confirmar** cobrada, desestimar/reabrir con contraseña admin (+ motivo), reimprimir con vencimiento real.
- `%` de mora: solo admin/superadmin; operator en solo lectura.

---

## 👷 Manejo de empleados (nómina)

Solo **admin / super_admin** (menú del avatar → **Manejo de empleados**):

- Alta y edición de empleados (cargo, salario, frecuencia, **horario** lun–vie / lun–sáb / todos).
- **Vacaciones** remuneradas: solo cuentan **días laborales** según el horario.
- **Desvincular** / editar / eliminar: confirman con contraseña admin y quedan en **Acciones**.
- La nómina se **prorratea** por ingreso/desvinculación; entra en **Contabilidad → salarios**.

---

## 🔧 Inversión y gastos legales

En **Inversión** eliges:

1. **Mantenimientos** — registro + tablero kanban.
2. **Gastos legales** — abogado, notario, demanda, etc., por inquilino (alta / edición / borrado con contraseña).

Esos legales entran en el cálculo de **Contabilidad**.

---

## 🔔 Recordatorio de cobro

El día de pago de un inquilino:

1. A partir de la **hora de inicio** (por defecto **8:00 AM**, configurable en Configuración) aparece el tray de cobro.
2. Suena un **chime suave**.
3. Si no atiendes, vuelve a avisar **cada 2 horas**.
4. **Generar recibo** → abre el recibo de ese inquilino.
5. **Luego** → eliges a qué hora te lo recuerda otra vez.

También puedes probarlo en **Configuración → Probar aviso de cobro + sonido**.

---

## 🖨️ Impresión y vista previa

Al imprimir un recibo o notificación, Habitare abre su **propia vista previa** (no el diálogo vacío de Windows):

1. Ves el PDF en pantalla.
2. Eliges impresora.
3. **Imprimir** envía el trabajo en silencio a impresoras físicas.
4. Si eliges “Microsoft Print to PDF” / XPS, se abre la carpeta: el PDF **ya está guardado** en Documentos.
5. **Abrir carpeta** lo muestra en el Explorador.

---

## 📁 Dónde se guardan los PDF

### Recibos

```text
Documentos\Habitare\{Inquilino}\{Mes Año}\{Inquilino} - {Mes} - 01.pdf
```

- Secuencia `01`…`05` por mes (al `06` se borra el más antiguo).

### Notificaciones

```text
Documentos\Habitare\Notificaciones\{Inquilino}\{Inquilino} - {Mes} {Año}.pdf
```

El mes/año del archivo es el de **emisión** de la carta (hoy).

> 💡 La carpeta puede llamarse `Documentos`, `Documents` o `Mis documentos` según el idioma de Windows.

En el navegador solo se imprime; el guardado en Documentos es de la **app de escritorio**.

---

## ✏️ Editar un recibo

1. Ve a **Historial**.
2. Abre el recibo y elige editar (rol admin).
3. Corrige tipo, estado, fechas, monto o período.
4. Confirma con la **contraseña de administrador**.
5. Verás un aviso al guardar. ✅

---

## 📅 Periodo en Dashboard

En el encabezado del Dashboard puedes cambiar el **mes / año** del resumen:

- Solo aparecen periodos con **recibos reales** (más el mes actual para “Hoy”).
- Icono de calendario con el día; tipografía de marca en saludo y periodo.
- Hover sobre el mes muestra tooltip **Cambiar fecha** / **Change date** (debajo, sin underline).
- Por defecto abre el **mes anterior** (cobro al mes siguiente); configurable en Configuración.
- Cards **Cobrado** / **Falta por cobrar** llevan el nombre del mes del periodo.
- Sin chips invasivos: el selector es discreto y usable en light y dark.

---

## 💾 Backup y restore

- **Automático multi-día**: en Configuración marcas los días de la semana + hora; con la app abierta guarda JSON en `Documentos\Habitare\backups`.
- Puedes **exportar** / **generar ahora** / **guardar en PC** y **cargar** un backup completo desde el mismo panel.
- Tras restaurar, la sesión se **renueva** (token nuevo) y se **sanitizan** FKs rotas para no romper el arranque.
- Al **desinstalar**, el instalador guarda un snapshot automático en:

```text
Documentos\Habitare\DB Backups\uninstall-YYYY-MM-DD_HH-mm-ss\
  appdata\              ← pgdata + runtime + perfil Electron
  documents-Habitare\   ← recibos PDF, notificaciones, backups JSON
  README.txt
```

---

## 📝 Cambios

### 2.2.0

- 📷 **QR de veracidad** en recibos, depósitos, mora y notificaciones (abajo a la derecha, junto a la firma).
- 📱 Escaneo **offline**: el QR lleva texto legible (empresa, fechas, usuario impresor, monto, huella); no requiere Habitare ni internet. Se registra también en DB cuando la API está arriba.
- 🧪 Gate **CR-PAY-07**: cobrar en Recibo (×4) → Cobrado↑ Falta↓ owing−1.
- 📋 Checklist pre-push bugs semanales: `docs/e2e/PREPUSH-WEEKLY-BUGS.md`.

### 2.1.5

- 💰 **Falta por cobrar**: monto y conteo = Contabilidad (`rentPending` + saldos > 0); ya no marca “pagado” si aún hay faltante tras un recibo.
- 🔄 Tablero refresca al volver / foco tras cobrar.
- 🧪 Gate `@critical` CR-PAY-06 (paridad + baja al pagar).

### 2.1.4

- 💰 **Cobros de hoy**: excluye inquilinos ya pagados del período de cobro.
- 📅 **Historial**: período por defecto = cobro a mes vencido (`getDefaultBillingPeriod`).
- ✉️ **Notificaciones**: fecha de contrato = inicio de alquiler; ruta PDF sin nombre duplicado.
- 📋 Tablas Inquilinos/Historial/Contratos más densas (sin scroll horizontal innecesario).
- 🧪 Gates `@critical` (REM/HIS/NTF) + CI attack sin 429 en ola hostil.

### 2.1.3

- 🧪 E2E alineados a gates (parcial sin abono, `periodYear` máx. año actual) + tray/nav flakes.
- 📊 Contabilidad: serie mensual incluye legales de inactivos (parity chart ↔ cards).

### 2.1.2

- 📅 **Contratos ↔ Recibo**: columna **Inicio de alquiler**, Gestionar abre edición (`?edit=`), actualizar inicio en Recibo con aviso si hay recibos previos (`RENT_START_AFTER_RECEIPTS`).
- 🐛 Editar inquilino con inicio null **ya no inventa** fecha desde alta; cancelar el confirm no muestra toast de error.
- 🧾 **Depósito** permitido antes del inicio; alquiler anual fuera de `billingMonth` rechazado en API.
- 📥 Import: no pisa teléfono/vencimiento vacíos; create fija `rentStartsOn` = hoy.
- 💰 Contabilidad/Cobros: mismo floor null→`createdAt`; parcial sin abono = 0; mora usa `rentStartsOn` en la carta.
- 🗓️ Fechas de contrato en local (`T00:00:00`) para evitar off-by-one UTC−4.

### 2.1.1

- 🐛 **Inicio de alquiler** editable al corregir un inquilino (ya no queda gray out ni depende de Ajustar alquiler).
- Ajustar alquiler sigue siendo solo para **monto** con fecha de efectividad.

### 2.1.0

- 💾 **Backup multi-día**: elige uno o varios días + hora; panel unificado crear/guardar/cargar en Configuración.
- 💰 **Falta por cobrar** alineado con Cobros (SSOT `rentStartsOn` + reparación de datos en migración).
- ✉️ Validación de **correo** con TLD (`.com`, `.net`, `.do`…) en Gmail del admin e Inquilinos.
- 📊 Contabilidad / Tablero: montos `RD$ …` en **una sola línea** (responsive).
- 📱 Nav mobile: solo iconos (sin labels truncados `Ta…` / `Inq…`).
- 🧾 Tablero cobros: **Monto** a la izquierda; header **Acciones** en hoy / próximos / del mes.
- 🎨 Config: inputs más compactos, placeholders muted, campos de clave/hora más cortos.

### 2.0.5

- 📁 **Expediente** del inquilino: documentos PDF/imagen, servir/borrar, restore en backup.
- 📅 UX de **vencimiento** de contrato (Contratos / Inquilinos) + sleep logout de sesión.
- ✉️ Notificación **personalizada**; cola de **mora** anidada bajo Notificaciones.
- 💰 **Ajuste de alquiler** versionado (`rent rates`) con fecha de efectividad + password admin.
- 📧 Correos de cobro/mora vía **Gmail** (settings + jobs de envío).
- 📊 Contabilidad: egresos de mantenimiento alineados; pending collect parity Tablero/Contabilidad.
- 🛡️ ACL: techo de grants al crear usuarios; `users.manage` / `groups.manage` / `audit.view` sin 403 falso.
- 💾 Backup/restore: rates, documentos, emails; sin demote del actor; MIME seguro; historial mant. (`maintenanceId`); rent import solo admin y alquiler > 0.
- 🧪 E2E: expediente, rent-adjust, personalizada, pending parity, mora reason.

### 2.0.4

- 🚨 **Cola de mora**: elegibles automáticos, periodo manual, confirmación al marcar cobrada, ACL y reimpresión correcta.
- 📅 Inquilinos: recurrencia **mensual/anual**, `billingMonth` y fecha de efectividad `rentStartsOn`.
- 💰 Contabilidad: alquiler pendiente ≠ déficit; export **CSV**; meses futuros en ceros; link a Recibo.
- 👷 Menú **Manejo de empleados** / Employee management (antes “Personal y sueldos”).
- 📁 Paths PDF con mes ES/EN; Tablero: montos Cobrado/Falta en una sola línea; dark con bordes más visibles.
- 🛡️ API: `parseUuidParam`, bodyLimit restore 48MB, validaciones ES, backup/restore más robusto.
- 🧪 E2E: contadores Contabilidad, break full-app por persona, edges de mora y cuadre $.

### 2.0.3

- 👷 **Personal**: empleados, horario laboral, vacaciones por días laborales, desvinculación y nómina (admin).
- 💰 Contabilidad: egresos incluyen **salarios** del Personal (prorrateo por ingreso/desvinculación).
- 🔐 Editar / desvincular / eliminar empleado exige contraseña admin; auditoría create/update/deactivate/delete.
- 🎨 Salario visible en light/dark; menú **Acciones** en portal (sin estirar la fila).
- 🧾 **Anular recibo** (admin): motivo + contraseña obligatoria; queda en Historial como Anulado.
- 📉 El monto anulado **no suma** a Cobrado / Contabilidad / Pagos (sí queda en auditoría).
- 🕘 Historial de acciones registra quién anuló, cuándo y el motivo (ES/EN).
- ↕️ Sorting ASC/DESC por columnas en **Inquilinos** y **Apartamentos / unidades**.
- 🗑️ Borrar unidad/apto con contraseña de administrador (bloquea si hay inquilino activo).
- 🏠 Baja de inquilino: la unidad pasa a **Disponible** (opción A).
- ⏰ **Hora de inicio** del aviso de cobro configurable (default 8:00 AM).
- 📅 Dashboard: selector de **periodo mensual** con datos reales de recibos (`/api/receipts/periods`).
- 💬 Tooltip **Cambiar fecha** / **Change date** bajo el mes del Dashboard (sin underline).
- 📆 **Mes de cobro** en Config (admin/super_admin): mismo mes o mes siguiente (default: nov. se cobra en dic.).
- 🏷️ Dashboard: `Cobrado (noviembre)` / `Falta por cobrar (noviembre)` según el periodo; Cobrado 0 → Falta en alerta.
- 💰 Renombre UI **Ganancias → Contabilidad** (EN: Accounting) en título, menú y permisos.
- 📊 Contabilidad: faltante = alquiler − cobrado; **Menor neto** desempatado por peor cobro.
- 🎨 Contraste dark: Pagos, formularios, pills de neto, botones Acciones (Tablero/Archivar/Borrar).
- ↔️ Columna **Acciones** alineada a la izquierda con los botones de fila.
- 🔤 Headers de tabla con fuente UI (Manrope); contraste ink light/dark.
- 💾 Restore de backup: remint de JWT + sanitizado de FKs para no dejar la app en blanco.
- 🛡️ Recuperación ante pantalla negra en Electron (reintentos de carga + `AppErrorBoundary`).
- 🧱 Superficies opacas (sin glassmorph) en paneles y modales.
- 🧪 E2E: Personal, Usuarios, contraste light/dark (`qa_light` / `qa_dark`), periodo de cobro, Contabilidad.

### 2.0.2

- 🧩 Tablero de mantenimiento estilo **Trello/Jira** (listas, clave `MNT-`, avatar, labels).
- 💬 Tooltip de incidencia hacia abajo (creador + fecha/hora) legible en light/dark.
- 📄 Paginación de 5 cards por columna + filtros de categoría/año.
- 🎛️ Mejoras UI dark (historial chips, slider, contraste en Inversión).
- 🧪 E2E del tablero (columnas, tooltip, pager) y ajustes auth/inquilinos.

### 2.0.0

- 🌐 **Multilenguaje ES/EN** en toda la UI (instalador NSIS + Setup inicial + Configuración; default español).
- 👤 Rol **super_admin**, página **Usuarios** y permisos por pantallas del menú.
- 💰 **Ganancias** (admin): neto + egresos, tabla por apto, mes/año; math en centavos en el servidor.
- ⚖️ **Gastos legales** dentro de Inversión (CRUD + auditoría).
- 🕘 **Historial de acciones** en menú de cuenta.
- ✉️ Notificaciones persistidas + Historial con pestañas Recibos / Notificaciones / Todos.
- 🔧 Inversión con tabs Mantenimientos / Gastos legales.
- 🛡️ Rate limit: respuesta `429 RATE_LIMIT` (no 500 falso); más headroom en desktop.
- 🧪 Unit + E2E ampliados (Ganancias, legales, acciones, notificaciones, historial, **locale ES/EN**).

### 0.1.11

- 🔔 Tray de cobro: desde 8:00 AM, cada 2 h, Luego con elegir hora + sonido suave.
- 💾 Restore de backup completo (no solo importar inquilinos).
- 🧪 E2E del tray de cobro, backups y notificaciones.
- 📄 Notificaciones: ID único, wording de contrato / 10%, espaciado de impresión.

### 0.1.10

- Studio de notificaciones (aumento / desalojo), logo, firma, % configurable, PDF.
- Página de **Contratos**.
- **Setup inicial** en el primer arranque.
- Vista previa de impresión propia de Habitare.
- Backup automático al desinstalar.
- Husky + Prettier en cada commit.

### 0.1.9 y anteriores

- App Windows (Electron) con Postgres embebido.
- Recibos, historial editable, pagos, mantenimientos, importación CSV/Excel.
- Branding, usuarios, permisos y tema.
- E2E Playwright + Allure; tests Vitest.

---

## 🛠️ Para desarrollar

### Requisitos

- Node 20+
- pnpm 10+
- Docker Desktop (PostgreSQL en desarrollo)

### Arranque rápido

```bash
pnpm install
copy .env.example .env
pnpm db:setup
pnpm electron:dev
```

Solo web + API:

```bash
pnpm dev:all
```

- UI: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8787`

> En desarrollo, Vite y Electron usan `127.0.0.1` (no solo `localhost`) para evitar ventana en blanco en Windows.

### Scripts útiles

| Comando                                 | Para qué                                                                   |
| --------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm test`                             | Tests unitarios                                                            |
| `pnpm test:e2e`                         | Playwright (UI + API)                                                      |
| `pnpm test:e2e:attack`                  | Oleada hostil + Allure 3; abre Allure y `bug-report.html` (ES/EN) si falla |
| `pnpm test:e2e:allure`                  | E2E + reporte Allure                                                       |
| `pnpm allure:open`                      | Abrir el reporte HTML                                                      |
| `pnpm lint`                             | Chequeo TypeScript                                                         |
| `pnpm format`                           | Formatear con Prettier                                                     |
| `pnpm dist:win`                         | Instalador en `release/`                                                   |
| `pnpm db:up` / `db:migrate` / `db:seed` | Base de datos                                                              |

En cada `git commit`, Husky ejecuta **lint-staged** → Prettier solo sobre los archivos staged.

### E2E con Allure

```bash
pnpm dev:all
pnpm test:e2e:allure
```

Si API y UI ya están corriendo:

```powershell
$env:HABITARE_E2E_SKIP_WEBSERVER='1'
pnpm test:e2e:allure
```

Suite en `e2e/web/`: login, dashboard, inquilinos, recibos, historial, pagos, inversión, Contabilidad, **mora**, **empleados**, **Usuarios**, contraste light/dark, personas/break, contadores, backup, tray y **locale ES/EN**.

Seed de desarrollo (`pnpm db:seed`): `admin` / `admin123`, `superadmin` / `super123`, más revisores de tema `qa_light` / `qa_light123` y `qa_dark` / `qa_dark123` (cambiar en producción).

### Empaquetar Windows

```bash
pnpm dist:win
```

Al abrir la app instalada:

1. Arranca Postgres en `%APPDATA%/habitare/pgdata`
2. Aplica migraciones y crea el admin si la DB está vacía
3. Levanta la API en `127.0.0.1:8787`
4. Abre la ventana de Electron

### Importar inquilinos

**Configuración → Importar** (o Setup inicial) acepta `.xlsx`, `.xls`, `.csv` o `.json`.

Columnas típicas: Seccion, Apt, Nombre, Nuevo alquiler, Actual Alquiler, Numero de Telefono, Vencimiento.

### Stack

| Capa    | Tecnología                              |
| ------- | --------------------------------------- |
| UI      | React 19 + TypeScript + Vite + Tailwind |
| Desktop | Electron                                |
| API     | Fastify (`127.0.0.1`)                   |
| DB      | PostgreSQL + Drizzle                    |
| Auth    | Argon2id + JWT                          |
| Print   | Vista previa Habitare + pdf-to-printer  |
| Format  | Prettier · Husky · lint-staged          |
| Tests   | Vitest · Playwright · Allure            |

### Estructura

```text
server/src/     # dominio, casos de uso, HTTP, Postgres
src/            # UI React
e2e/web/        # Playwright
electron/       # app de escritorio + PDF + vista previa
design/mocks/   # prototipos UI
build/          # NSIS + backup al desinstalar
```

### Variables de entorno

Copia `.env.example` → `.env`. Lo habitual en desarrollo:

- `DATABASE_URL` — Postgres local
- `JWT_SECRET` — cámbialo en entornos reales
- `API_HOST` / `API_PORT` — `127.0.0.1:8787`
- `VITE_API_URL` — URL de la API para la UI

⚠️ No subas un `.env` con secretos reales.

---

## 📜 Licencia

Uso privado / residencial.
