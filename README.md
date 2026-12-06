# Habitare

App de escritorio Windows para administrar recibos, inquilinos, pagos y mantenimientos de un residencial (p. ej. **Moreta Reyes Residencial**).

## Qué incluye

- Login local con roles (`admin` / `subadmin` / `operator`) y permisos por página
- Dashboard, inquilinos (alta/edición/baja, CSV), unidades
- Generar recibo con vista previa e **impresión nativa** (cualquier impresora del sistema o PDF)
- Historial de recibos y de pagos
- Mantenimientos por apto / área / inquilino
- Perfil de usuario (usuario de login, nombre, correo, foto, contraseña)
- Configuración: branding, logo, usuarios, grupos, auditoría, tema
- Importar inquilinos desde Excel / CSV / JSON (upsert por sección + apto)
- Instalador Windows (NSIS) con Postgres embebido: la app y la DB corren solas
- Toasts de feedback en guardar / editar / eliminar / imprimir

## Stack

| Capa | Tecnología |
|------|------------|
| UI | React 19 + TypeScript + Vite + Tailwind |
| Desktop | Electron (impresión vía diálogo del SO) |
| API | Fastify en `127.0.0.1` |
| DB | PostgreSQL (Docker en dev · embebido en instalador) + Drizzle ORM |
| Auth | Argon2id + JWT |
| Package manager | **pnpm** |
| Tests | Vitest + Testing Library · Playwright E2E · Allure |

## Requisitos

- Node 20+
- pnpm 10+
- Docker Desktop (PostgreSQL)

## Setup

```bash
pnpm install
cp .env.example .env   # Windows: copy .env.example .env
pnpm db:setup          # docker up + migrate + seed
pnpm dev:all           # API :8787 + UI :5173
```

Escritorio (Electron + API + UI):

```bash
pnpm electron:dev
```

## Scripts

```bash
pnpm test
pnpm test:e2e          # Playwright chromium-web (API+UI deben estar arriba)
pnpm test:e2e:allure   # E2E + genera allure-report/
pnpm allure:generate   # regenera reporte desde allure-results/
pnpm allure:open       # abre el reporte HTML
pnpm lint
pnpm build
pnpm build:app
pnpm dist:win          # genera instalador en release/
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm db:down
```

## E2E (Playwright + Allure)

Suite web en `e2e/web/`: casos **positivos y negativos** por feature (login, dashboard, inquilinos, recibos, historial, pagos, mantenimientos, configuración).

```bash
pnpm dev:all           # en otra terminal
pnpm test:e2e:allure   # corre tests y escribe allure-report/
```

Si API/UI ya corren:

```bash
# PowerShell
$env:HABITARE_E2E_SKIP_WEBSERVER='1'
pnpm test:e2e:allure
```

Credenciales seed: `admin` / `admin123`. Reporter Allure vía `allure-playwright`; resultados en `allure-results/` (gitignored) y HTML en `allure-report/`.

## Instalador Windows

```bash
pnpm dist:win
```

Salida: `release/Habitare Setup *.exe`. Al abrir la app instalada:

1. Arranca Postgres embebido en `%APPDATA%/habitare/pgdata`
2. Aplica migraciones y crea el admin si la DB está vacía
3. Levanta el API local en `127.0.0.1:8787`
4. Abre la UI de Electron

Login inicial: `admin` / `admin123` — cámbialos en **Mi perfil**.

## Importar datos

En **Configuración → Importar base de datos** acepta `.xlsx`, `.xls`, `.csv` o `.json`.

Columnas típicas del Excel Habitare (`Inquilinos`): Seccion, Apt, Nombre, Nuevo alquiler, Actual Alquiler, Numero de Telefono, Vencimiento.

## Login seed

| Campo | Valor |
|-------|--------|
| Usuario | `admin` |
| Contraseña | `admin123` |

Cambiar en producción. El seed también crea inquilinos de ejemplo.

## Impresión

- En Electron, **Imprimir / PDF** abre el diálogo nativo de Windows (`webContents.print`) para elegir cualquier impresora conectada o Guardar como PDF.
- En el navegador se usa `window.print()` con CSS que imprime solo la vista previa del recibo.

## Estructura

```
server/src/
  domain/           # entidades + puertos
  application/      # casos de uso
  infrastructure/   # Postgres, Argon2, env
  http/             # Fastify routes
  composition/      # wiring (DIP)
src/                # React UI
e2e/web/            # Playwright E2E + helpers
electron/           # main + preload
assets/             # icono Habitare (insignia hexagonal)
design/mocks/       # logo + mock Kanban mantenimiento
public/             # favicon
```

## Variables

Copia `.env.example` → `.env`. Defaults de desarrollo:

- `DATABASE_URL` — Postgres local
- `JWT_SECRET` — secreto JWT (cámbialo)
- `API_HOST` / `API_PORT` — `127.0.0.1:8787`
- `VITE_API_URL` — URL de la API para la UI

No subas `.env` con secretos reales.

## Licencia

Uso privado / residencial. Ajusta según tu necesidad.
