# Habitare

Aplicación de escritorio para Windows que ayuda a administrar un residencial: inquilinos, recibos, pagos y mantenimientos.

Pensada para uso diario en la oficina — no hace falta abrir el navegador ni instalar bases de datos a mano.

---

## Para empezar (usuario)

### Instalador

1. Instala `Habitare Setup *.exe` (carpeta `release/` tras empaquetar).
2. Abre **Habitare** desde el menú Inicio.
3. Inicia sesión con tu usuario.
4. En el primer arranque se crea el administrador local — cámbialo en **Mi perfil**.

La app arranca sola: base de datos incluida, API local y pantalla de trabajo.

### Qué puedes hacer

| Área | Acciones |
|------|----------|
| **Dashboard** | Resumen del residencial |
| **Inquilinos** | Alta, edición, baja e importación CSV/Excel |
| **Recibo** | Generar, ver monto en letras, imprimir y guardar PDF |
| **Contratos** | Tabla de inquilinos con / sin contrato o vencidos |
| **Notificaciones** | Aumento de alquiler o petición de desalojo (Studio) + PDF |
| **Historial** | Buscar recibos; el admin puede editarlos (con contraseña) |
| **Pagos / Mantenimientos** | Seguimiento por inquilino o unidad |
| **Configuración** | Logo, branding, usuarios, permisos, tema, importar datos |

### Dónde se guardan los PDF

Al imprimir desde la app de escritorio:

**Recibos**

```text
Documentos\Habitare\{Inquilino}\{Mes Año}\{Inquilino} - {Mes} - 01.pdf
```

- Secuencia `01`…`05` por mes (al `06` se borra el más antiguo).

**Notificaciones de aumento**

```text
Documentos\Habitare\Notificaciones\{Inquilino}\{Inquilino} - {Mes} {Año}.pdf
```

El mes/año del archivo es el de **emisión** de la carta (hoy), no la fecha en que entra el aumento.

La carpeta `Documentos` / `Documents` / `Mis documentos` depende del idioma del Windows.

En el navegador solo se imprime; el guardado en Documentos es de la app de escritorio.

### Editar un recibo

1. Ve a **Historial**.
2. Abre el recibo y elige editar (rol admin).
3. Corrige tipo, estado, fechas, monto o período.
4. Confirma con la **contraseña de administrador**.
5. Verás un aviso al guardar.

---

## Para desarrollar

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

También puedes usar solo web + API:

```bash
pnpm dev:all
```

- UI: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:8787`

> En desarrollo, Vite y Electron usan `127.0.0.1` (no solo `localhost`) para evitar ventana en blanco en Windows.

### Scripts útiles

| Comando | Para qué |
|---------|----------|
| `pnpm test` | Tests unitarios |
| `pnpm test:e2e` | Playwright (UI + API arriba) |
| `pnpm test:e2e:allure` | E2E + reporte Allure |
| `pnpm allure:open` | Abrir el reporte HTML |
| `pnpm lint` | Linter |
| `pnpm build` | Build web |
| `pnpm dist:win` | Instalador en `release/` |
| `pnpm db:up` / `db:migrate` / `db:seed` | Base de datos |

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

Suite en `e2e/web/`: login, dashboard, inquilinos, recibos, historial, pagos, mantenimientos y configuración (casos positivos y negativos).

### Empaquetar Windows

```bash
pnpm dist:win
```

Al abrir la app instalada:

1. Arranca Postgres en `%APPDATA%/habitare/pgdata`
2. Aplica migraciones y crea el admin si la DB está vacía
3. Levanta la API en `127.0.0.1:8787`
4. Abre la ventana de Electron

### Backup al desinstalar

Al desinstalar Habitare, el instalador guarda automáticamente un snapshot en:

```text
Documentos\Habitare\DB Backups\uninstall-YYYY-MM-DD_HH-mm-ss\
  appdata\              ← pgdata + runtime + perfil Electron
  documents-Habitare\   ← recibos PDF, notificaciones, backups JSON
  README.txt
```

Importante: esa lógica viaja en el instalador que estás instalando ahora; se ejecuta la próxima vez que desinstales **esa** versión (ciclo normal de NSIS/electron-builder).

### Importar inquilinos

**Configuración → Importar base de datos** acepta `.xlsx`, `.xls`, `.csv` o `.json`.

Columnas típicas: Seccion, Apt, Nombre, Nuevo alquiler, Actual Alquiler, Numero de Telefono, Vencimiento.

### Stack

| Capa | Tecnología |
|------|------------|
| UI | React 19 + TypeScript + Vite + Tailwind |
| Desktop | Electron |
| API | Fastify (`127.0.0.1`) |
| DB | PostgreSQL + Drizzle |
| Auth | Argon2id + JWT |
| Tests | Vitest · Playwright · Allure |

### Estructura

```text
server/src/     # dominio, casos de uso, HTTP, Postgres
src/            # UI React
e2e/web/        # Playwright
electron/       # app de escritorio + PDF en Documentos
```

### Variables de entorno

Copia `.env.example` → `.env`. Lo habitual en desarrollo:

- `DATABASE_URL` — Postgres local
- `JWT_SECRET` — cámbialo en entornos reales
- `API_HOST` / `API_PORT` — `127.0.0.1:8787`
- `VITE_API_URL` — URL de la API para la UI

No subas un `.env` con secretos reales.

---

## Licencia

Uso privado / residencial.
