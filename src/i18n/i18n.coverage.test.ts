import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { en, es, translate, type MessageKey } from "./messages";

const ROOT = join(process.cwd(), "src");
const SCAN_DIRS = ["pages", "components"].map((d) => join(ROOT, d));

/** Spanish UI phrases that must live only in the message catalog, not in TSX literals. */
const BANNED_UI_LITERALS = [
  "Cobrar hoy",
  "¿Cuándo te recuerdo?",
  "O elige una hora",
  "Usuarios y permisos",
  "Grupos de trabajo",
  "Apartamentos / unidades",
  "Gasto legal actualizado",
  "Gasto legal registrado",
  "Gasto legal eliminado",
  "Configuración guardada",
  "Sesión no disponible",
  "Iniciar Habitare con Windows",
  "Mostrar contraseña",
  "Solo administrador",
  "Historial de acciones",
  "Datos del arrendador",
  "Generar backup ahora",
  "Omitir por ahora",
  "Importar CSV",
  "+ Nuevo inquilino",
  "Manejo de contratos",
  "Historial de pagos",
  "Agregar usuario",
  "Guardar usuario",
  "Permisos iniciales",
  "Guardar permisos",
  "Sin usuarios cargados",
  "Nuevo grupo",
  "Asignar al grupo",
  "Sin unidades registradas",
  "Logo cargado",
  "Base de inquilinos importada",
  "Tipo de recibo",
  "Al imprimir se guarda en",
  "Fecha de la carta",
  "Fecha del contrato",
  "Incluir cedula / documento",
  "Firma: espacio en blanco",
  "Foto de perfil actualizada",
  "Perfil guardado",
  "Sin pagos registrados",
  "Abriendo impresoras del sistema",
  "CSV exportado",
  "Permisos actualizados",
  "Grupo creado",
  "Empieza por Páginas",
  "Backup semanal enviado",
  "PDF guardado ·",
  "Notas (opcional)",
  "Editar gasto legal",
  "Notas opcionales",
  "Eliminar gasto legal",
  "Sin gastos legales aún",
  "Registrar por inquilino",
  "Cancelar edición",
  "Pago de alquiler",
  "Monto en letras",
  "TOTAL RECIBIDO",
  "Acceso total",
  "Sin permisos asignados",
  "Logo del negocio",
  "RECIBO DE PAGO DE",
];

/**
 * Recursively list source files under src.
 */
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "i18n") continue;
      out.push(...walk(full));
      continue;
    }
    if (
      /\.(tsx|ts)$/.test(name) &&
      !name.endsWith(".test.ts") &&
      !name.endsWith(".test.tsx")
    ) {
      out.push(full);
    }
  }
  return out;
}

describe("i18n 100% coverage", () => {
  it("keeps es and en catalogs in perfect key parity", () => {
    const esKeys = Object.keys(es).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys).toEqual(esKeys);
    expect(esKeys.length).toBeGreaterThan(100);
  });

  it("has non-empty translations for every key in both locales", () => {
    const keys = Object.keys(es) as MessageKey[];
    for (const key of keys) {
      expect(
        translate("es", key).trim().length,
        `es empty: ${key}`,
      ).toBeGreaterThan(0);
      expect(
        translate("en", key).trim().length,
        `en empty: ${key}`,
      ).toBeGreaterThan(0);
    }
  });

  it("differs EN from ES for user-facing labels (spot check)", () => {
    const samples: MessageKey[] = [
      "nav.config",
      "nav.users",
      "login.submit",
      "config.languageTitle",
      "pages.tenants.title",
      "audit.title",
      "users.new",
    ];
    for (const key of samples) {
      expect(translate("en", key)).not.toBe(translate("es", key));
    }
  });

  it("does not leave banned Spanish UI literals in pages/components", () => {
    const files = SCAN_DIRS.flatMap((dir) => walk(dir));
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const phrase of BANNED_UI_LITERALS) {
        if (
          !text.includes(`"${phrase}"`) &&
          !text.includes(`'${phrase}'`) &&
          !text.includes(`\`${phrase}`)
        ) {
          continue;
        }
        const re = new RegExp(
          `(["'\`])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\1`,
        );
        if (re.test(text)) {
          hits.push(`${relative(ROOT, file)} → ${phrase}`);
        }
      }
    }
    expect(hits, hits.join("\n")).toEqual([]);
  });

  it("does not leave accented Spanish UI chrome literals in pages/components", () => {
    const allowName =
      /Pérez|Peguero|Moreta|Encarnacion|Zamora|Morales|Residencial Los Pinos|Diciembre 2026|Impresión cancelada|Administración · Residencial Los Pinos/;
    const files = SCAN_DIRS.flatMap((dir) => walk(dir));
    const hits: string[] = [];
    const litRe = /(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g;
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      let m: RegExpExecArray | null;
      while ((m = litRe.exec(text))) {
        const s = m[2];
        if (s.length < 5 || s.length > 140) continue;
        if (!/[áéíóúñÁÉÍÓÚÑ¿¡]/.test(s)) continue;
        if (allowName.test(s)) continue;
        if (s.includes("${") || s.includes("var(--") || s.includes("\\"))
          continue;
        if (/^[\w./@+-]+$/.test(s)) continue;
        hits.push(`${relative(ROOT, file)} → ${JSON.stringify(s)}`);
      }
    }
    expect(hits, hits.slice(0, 40).join("\n")).toEqual([]);
  });
});
