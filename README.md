# Habitare

App de escritorio Windows para administrar recibos, inquilinos, pagos y mantenimientos de un residencial (p. ej. **Moreta Reyes Residencial**).

## Qué incluye

- Login local con roles (`admin` / `subadmin` / `operator`) y permisos por página
- Dashboard, inquilinos (alta/edición/baja, CSV), unidades
- Generar recibo con vista previa e **impresión nativa** (cualquier impresora del sistema o PDF)
- Historial de recibos y de pagos
- Mantenimientos por apto / área / inquilino
- Perfil de usuario (nombre, correo, foto, contraseña)
- Configuración: branding, logo del residencial, usuarios, grupos, auditoría, tema
- Toasts de feedback en guardar / editar / eliminar / imprimir

## Stack

| Capa | Tecnología |
|------|------------|
| UI | React 19 + TypeScript + Vite + Tailwind |
| Desktop | Electron (impresión vía diálogo del SO) |
| API | Fastify en `127.0.0.1` |
| DB | PostgreSQL 16 (Docker) + Drizzle ORM |
| Auth | Argon2id + JWT |
| Package manager | **pnpm** |
| Tests | Vitest + Testing Library |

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
pnpm lint
pnpm build
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm db:down
```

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
electron/           # main + preload
assets/             # icono Habitare (insignia hexagonal)
design/mocks/       # mocks HTML de diseño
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
