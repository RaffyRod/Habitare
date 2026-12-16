#!/usr/bin/env node
/**
 * Local/CI runner for the hostile e2e attack wave.
 * - Runs Playwright attack suites (extra CLI args override the default set)
 * - Always generates Allure 3 report
 * - On failure, writes bilingual bug-report.html (where + repro steps)
 * - Locally: opens bug-report (if any) + Allure report
 * - CI: generates reports only (no browser)
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESULTS_JSON = path.join(root, "e2e-results", "playwright-results.json");
const BUG_REPORT = path.join(root, "bug-report.html");
const ALLURE_RESULTS = path.join(root, "allure-results");
const ALLURE_REPORT = path.join(root, "allure-report");
const ALLURE_INDEX = path.join(ALLURE_REPORT, "index.html");

const DEFAULT_ATTACK = [
  "test",
  "--project=chromium-web",
  "e2e/web/personas-break-full-app.e2e.ts",
  "e2e/web/personas-edge-full-app.e2e.ts",
  "e2e/web/personas-edge-mora.e2e.ts",
  "e2e/web/contadores-full-app.e2e.ts",
];

const isCi =
  process.env.CI === "true" ||
  process.env.CI === "1" ||
  process.env.GITHUB_ACTIONS === "true";

/**
 * @param {string} cmd
 * @param {string[]} args
 */
function run(cmd, args) {
  return spawnSync(cmd, args, {
    stdio: "inherit",
    shell: true,
    cwd: root,
    env: process.env,
  });
}

/**
 * @param {string} target Absolute path or URL
 */
function openInBrowser(target) {
  if (isCi) return;
  if (process.platform === "win32") {
    spawnSync("cmd", ["/c", "start", "", target], {
      cwd: root,
      stdio: "ignore",
      windowsHide: true,
    });
    return;
  }
  if (process.platform === "darwin") {
    spawnSync("open", [target], { stdio: "ignore" });
    return;
  }
  spawnSync("xdg-open", [target], { stdio: "ignore" });
}

/**
 * Best-effort remove a directory (Windows locks from prior `allure open`).
 * @param {string} dir
 */
function rimrafSafe(dir) {
  if (!fs.existsSync(dir)) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (err) {
    console.warn(
      `[e2e-attack] could not remove ${path.relative(root, dir)}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }
}

/**
 * Free Allure port / leftover report folder before regenerate or open.
 */
function releaseAllureLocks() {
  if (process.platform !== "win32") return;
  spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      [
        "Get-NetTCPConnection -LocalPort 5252 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }",
        "Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'allure.*(open|generate|report)' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
        "Start-Sleep -Milliseconds 400",
      ].join("; "),
    ],
    { stdio: "ignore", windowsHide: true },
  );
}

function openAllureReport() {
  if (!fs.existsSync(ALLURE_INDEX)) {
    console.warn("[e2e-attack] Allure report missing; skip open.");
    return;
  }
  if (isCi) {
    console.log(`[e2e-attack] Allure report at ${ALLURE_REPORT}`);
    return;
  }
  // Single-file Awesome opens fine as a local HTML file (no static server needed).
  openInBrowser(ALLURE_INDEX);
  console.log("[e2e-attack] Opening Allure 3 (single-file)…");
}

/**
 * Resolve Playwright argv. pnpm strips a lone `--`, so any leftover args
 * after the script name are treated as Playwright args.
 * @param {string[]} argv
 */
function resolvePwArgs(argv) {
  let args = argv.slice(2);
  if (args[0] === "--") args = args.slice(1);
  if (args.length === 0) return DEFAULT_ATTACK;
  if (args[0] !== "test") {
    return ["test", ...args];
  }
  return args;
}

/**
 * @param {string} value
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * @param {unknown} suite
 * @param {string[]} parents
 * @param {Failure[]} out
 */
function walkPlaywrightSuite(suite, parents, out) {
  if (!suite || typeof suite !== "object") return;
  const s = /** @type {Record<string, unknown>} */ (suite);
  const title = typeof s.title === "string" ? s.title : "";
  const titlePath = title ? [...parents, title] : parents;

  for (const spec of /** @type {unknown[]} */ (s.specs ?? [])) {
    if (!spec || typeof spec !== "object") continue;
    const sp = /** @type {Record<string, unknown>} */ (spec);
    const specTitle = typeof sp.title === "string" ? sp.title : "";
    const file = typeof sp.file === "string" ? sp.file : undefined;
    const line = typeof sp.line === "number" ? sp.line : undefined;
    for (const test of /** @type {unknown[]} */ (sp.tests ?? [])) {
      if (!test || typeof test !== "object") continue;
      const t = /** @type {Record<string, unknown>} */ (test);
      const projectName =
        t.projectName != null
          ? String(t.projectName)
          : t.projectId != null
            ? String(t.projectId)
            : "chromium-web";
      for (const result of /** @type {unknown[]} */ (t.results ?? [])) {
        if (!result || typeof result !== "object") continue;
        const r = /** @type {Record<string, unknown>} */ (result);
        const status = String(r.status ?? "");
        if (
          status !== "failed" &&
          status !== "timedOut" &&
          status !== "interrupted"
        ) {
          continue;
        }
        const { message, stack, location } = extractError(r);
        out.push({
          title: [...titlePath, specTitle].filter(Boolean).join(" › "),
          status,
          error: message,
          stack,
          file: location?.file ?? file,
          line: location?.line ?? line,
          column: location?.column,
          duration: typeof r.duration === "number" ? r.duration : undefined,
          project: projectName,
          steps: [],
        });
      }
    }
  }

  for (const child of /** @type {unknown[]} */ (s.suites ?? [])) {
    walkPlaywrightSuite(child, titlePath, out);
  }
}

/**
 * @param {Record<string, unknown>} result
 */
function extractError(result) {
  /** @type {{ message: string; stack: string; location?: { file?: string; line?: number; column?: number } }} */
  const out = { message: "", stack: "" };
  const errObj = result.error;
  if (errObj && typeof errObj === "object") {
    const e = /** @type {Record<string, unknown>} */ (errObj);
    out.message = String(e.message ?? "");
    out.stack = String(e.stack ?? "");
    if (e.location && typeof e.location === "object") {
      const loc = /** @type {Record<string, unknown>} */ (e.location);
      out.location = {
        file: loc.file != null ? String(loc.file) : undefined,
        line: typeof loc.line === "number" ? loc.line : undefined,
        column: typeof loc.column === "number" ? loc.column : undefined,
      };
    }
  }
  if (!out.message && Array.isArray(result.errors) && result.errors[0]) {
    const e0 = /** @type {Record<string, unknown>} */ (result.errors[0]);
    out.message = String(e0.message ?? "");
    out.stack = String(e0.stack ?? out.stack);
  }
  if (!out.location) {
    const fromStack = parseLocationFromStack(out.stack || out.message);
    if (fromStack) out.location = fromStack;
  }
  return out;
}

/**
 * @param {string} text
 */
function parseLocationFromStack(text) {
  const m =
    text.match(/\(([^):\n]+):(\d+):(\d+)\)/) ||
    text.match(/at (?:[^\n(]+\()?([^):\n]+):(\d+):(\d+)/);
  if (!m) return undefined;
  return {
    file: m[1],
    line: Number(m[2]),
    column: Number(m[3]),
  };
}

/**
 * Enrich / fallback from Allure 3 result JSON files.
 * @param {Failure[]} failures
 */
function mergeAllureFailures(failures) {
  if (!fs.existsSync(ALLURE_RESULTS)) return failures;
  const byTitle = new Map(failures.map((f) => [f.title, f]));
  const files = fs
    .readdirSync(ALLURE_RESULTS)
    .filter((n) => n.endsWith("-result.json"));

  for (const name of files) {
    const raw = JSON.parse(
      fs.readFileSync(path.join(ALLURE_RESULTS, name), "utf8"),
    );
    const status = String(raw.status ?? "");
    if (status !== "failed" && status !== "broken") continue;
    const title = String(raw.fullName ?? raw.name ?? name);
    const steps = flattenAllureSteps(raw.steps ?? []);
    const message = String(
      raw.statusDetails?.message ?? raw.statusDetails?.trace ?? "",
    );
    const stack = String(raw.statusDetails?.trace ?? "");
    const loc =
      parseLocationFromStack(stack || message) ??
      (raw.labels ? undefined : undefined);
    const existing = byTitle.get(title);
    if (existing) {
      if (!existing.steps.length && steps.length) existing.steps = steps;
      if (!existing.error && message) existing.error = message;
      if (!existing.stack && stack) existing.stack = stack;
      if (!existing.file && loc?.file) {
        existing.file = loc.file;
        existing.line = loc.line;
        existing.column = loc.column;
      }
      continue;
    }
    byTitle.set(title, {
      title,
      status,
      error: message,
      stack,
      file: loc?.file,
      line: loc?.line,
      column: loc?.column,
      duration:
        typeof raw.stop === "number" && typeof raw.start === "number"
          ? raw.stop - raw.start
          : undefined,
      project: "chromium-web",
      steps,
    });
  }
  return [...byTitle.values()];
}

/**
 * @param {unknown[]} steps
 * @param {string[]} [acc]
 */
function flattenAllureSteps(steps, acc = []) {
  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = /** @type {Record<string, unknown>} */ (step);
    const name = typeof s.name === "string" ? s.name : "";
    const st = String(s.status ?? "");
    if (name) acc.push(`${st ? `[${st}] ` : ""}${name}`);
    if (Array.isArray(s.steps)) flattenAllureSteps(s.steps, acc);
  }
  return acc;
}

/**
 * Guess a human scene from the test title (Habitare domains).
 * @param {string} title
 */
function humanScene(title) {
  const t = title.toLowerCase();
  if (/login|auth|sesión|session|contraseña|password/.test(t)) {
    return {
      es: "Entra a la pantalla de inicio de sesión",
      en: "Open the login screen",
    };
  }
  if (/mora/.test(t)) {
    return { es: "Abre Cola de mora", en: "Open the late-fee (mora) queue" };
  }
  if (/ganancia|contabilidad|accounting/.test(t)) {
    return { es: "Abre Contabilidad", en: "Open Accounting" };
  }
  if (/recibo|receipt|depósito|deposit/.test(t)) {
    return { es: "Abre Generar recibo", en: "Open Generate receipt" };
  }
  if (/inquilino|tenant/.test(t)) {
    return { es: "Abre Inquilinos", en: "Open Tenants" };
  }
  if (/historial|history/.test(t)) {
    return { es: "Abre Historial", en: "Open History" };
  }
  if (/notif/.test(t)) {
    return { es: "Abre Notificaciones", en: "Open Notifications" };
  }
  if (/usuario|users/.test(t)) {
    return { es: "Abre Usuarios", en: "Open Users" };
  }
  if (/personal|empleado|staff/.test(t)) {
    return { es: "Abre Manejo de empleados", en: "Open Employee management" };
  }
  if (/móvil|mobile|tomas|390/.test(t)) {
    return {
      es: "Usa la app en viewport móvil (~390px)",
      en: "Use the app on a mobile viewport (~390px)",
    };
  }
  return {
    es: "Entra a Habitare con el usuario de la ficha bajo prueba",
    en: "Sign in to Habitare with the persona under test",
  };
}

/**
 * Soften technical error into a short human hint.
 * @param {Failure} f
 */
function humanOutcome(f) {
  const err = (f.error || "").toLowerCase();
  if (err.includes("timeout")) {
    return {
      es: "La pantalla no respondió a tiempo (timeout). Revisa si quedó un modal, el tray de cobro u otra capa tapando la acción.",
      en: "The screen did not respond in time (timeout). Check for a modal, collection tray, or overlay blocking the action.",
    };
  }
  if (err.includes("strict mode violation") || err.includes("resolved to")) {
    return {
      es: "Había más de un elemento con el mismo texto/rol. Aclara cuál debías usar.",
      en: "More than one element matched the same text/role. Be specific about which one to use.",
    };
  }
  if (err.includes("not visible") || err.includes("hidden")) {
    return {
      es: "El control estaba oculto o fuera de vista (p. ej. label solo en desktop).",
      en: "The control was hidden or off-screen (e.g. label only on desktop).",
    };
  }
  if (err.includes("403") || err.includes("401")) {
    return {
      es: "El sistema rechazó el permiso o la sesión (401/403). Confirma el rol de la persona.",
      en: "Permission or session was rejected (401/403). Confirm the persona’s role.",
    };
  }
  if (err.includes("400") || err.includes("validation")) {
    return {
      es: "La API/UI rechazó el dato (validación). Revisa montos, fechas o campos vacíos.",
      en: "API/UI rejected the input (validation). Check amounts, dates, or empty fields.",
    };
  }
  if (f.file) {
    const where = `${relativize(f.file)}${f.line != null ? `:${f.line}` : ""}`;
    return {
      es: `Aquí se rompió el flujo (detalle técnico en \`${where}\`).`,
      en: `The flow broke here (technical detail at \`${where}\`).`,
    };
  }
  return {
    es: "El resultado no coincidió con lo esperado. Mira el error debajo.",
    en: "The result did not match what we expected. See the error below.",
  };
}

/**
 * Keep only user-meaningful Allure steps (drop hooks/fixtures/trace).
 * @param {string[]} raw
 */
function humanAllureSteps(raw) {
  const noise =
    /^(before|after)\s*hooks?$|^(before|after)each|fixture\b|launch browser|error-context|^trace$|^screenshot$|^video$|^attach/i;
  /** @type {string[]} */
  const out = [];
  for (const s of raw) {
    const clean = s.replace(/^\[[^\]]+\]\s*/, "").trim();
    if (!clean || noise.test(clean)) continue;
    out.push(clean);
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * Drop file path segments from Playwright title parts.
 * @param {string[]} parts
 */
function humanSuiteParts(parts) {
  return parts.filter(
    (p) =>
      !/\.(e2e|spec)\.(ts|js|tsx|jsx)$/i.test(p) &&
      !/^[.\\/].*\.(ts|js|tsx|jsx)$/i.test(p) &&
      !/^[a-z0-9._-]+[\\/]/i.test(p),
  );
}

/**
 * Build bilingual, human-readable repro steps from title + error.
 * @param {Failure} f
 */
function buildReproSteps(f) {
  const parts = f.title
    .split(" › ")
    .map((p) => p.trim())
    .filter(Boolean);
  const testName = parts.at(-1) ?? f.title;
  const suiteParts = humanSuiteParts(parts.slice(0, -1));
  const suite = suiteParts.length ? suiteParts.join(" → ") : null;
  const scene = humanScene(f.title);
  const outcome = humanOutcome(f);
  const actions = humanAllureSteps(f.steps);

  /** @type {{ es: string[]; en: string[] }} */
  const steps = { es: [], en: [] };

  steps.es.push(
    "Ten Habitare listo en local (base con seed y app abierta, o deja que el test la levante solo).",
  );
  steps.en.push(
    "Have Habitare ready locally (seeded DB and app up, or let the test start it).",
  );

  steps.es.push(scene.es + ".");
  steps.en.push(scene.en + ".");

  if (suite) {
    steps.es.push(`Sitúate en el flujo «${suite}».`);
    steps.en.push(`Get into the “${suite}” flow.`);
  }

  steps.es.push(`Como usuario, intenta: «${testName}».`);
  steps.en.push(`As a user, try: “${testName}”.`);

  if (actions.length) {
    steps.es.push("En la corrida se vieron estas acciones:");
    steps.en.push("During the run these actions showed up:");
    for (const a of actions) {
      steps.es.push(`→ ${a}`);
      steps.en.push(`→ ${a}`);
    }
  }

  steps.es.push(outcome.es);
  steps.en.push(outcome.en);

  steps.es.push(
    "Comprueba de nuevo: ¿ves el mismo mensaje? Si sí, anótalo en el archivo de bugs de la ficha.",
  );
  steps.en.push(
    "Check again: same message? If yes, log it in the persona’s bug file.",
  );

  return steps;
}

/**
 * @param {string} file
 */
function relativize(file) {
  const abs = path.isAbsolute(file) ? file : path.join(root, file);
  const rel = path.relative(root, abs);
  return rel.startsWith("..") ? file : rel.replaceAll("\\", "/");
}

/**
 * @typedef {{
 *   title: string;
 *   status: string;
 *   error: string;
 *   stack?: string;
 *   file?: string;
 *   line?: number;
 *   column?: number;
 *   duration?: number;
 *   project?: string;
 *   steps: string[];
 * }} Failure
 */

/**
 * @param {Failure[]} failures
 * @param {Record<string, unknown>} stats
 * @param {number} exitCode
 */
/**
 * Prefer richer failure row when titles collide (Playwright + Allure merge).
 * @param {Failure[]} failures
 */
function dedupeFailures(failures) {
  /** @type {Map<string, Failure>} */
  const byKey = new Map();
  for (const f of failures) {
    const key = f.title.replace(/\\/g, "/").toLowerCase();
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, f);
      continue;
    }
    const score = (x) =>
      (x.error ? 2 : 0) +
      (x.file ? 2 : 0) +
      (x.steps?.length ? 1 : 0) +
      (x.stack ? 1 : 0);
    if (score(f) > score(prev)) byKey.set(key, f);
  }
  return [...byKey.values()];
}

/**
 * @param {string} status
 */
function statusTone(status) {
  const s = status.toLowerCase();
  if (s.includes("timeout") || s === "timedout") return "tone-timeout";
  if (s === "broken" || s === "interrupted") return "tone-broken";
  return "tone-fail";
}

function writeBugReport(failures, stats, exitCode) {
  const when = new Date().toISOString();
  const whenLocal = new Date(when).toLocaleString("es-DO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const unique = dedupeFailures(failures);
  const expected = Number(stats?.expected ?? 0);
  const unexpected = Number(stats?.unexpected ?? unique.length);
  const skipped = Number(stats?.skipped ?? 0);
  const flaky = Number(stats?.flaky ?? 0);
  const hasAllure = fs.existsSync(ALLURE_INDEX);

  const cards = unique
    .map((f, i) => {
      const repro = buildReproSteps(f);
      const where =
        f.file != null
          ? `${escapeHtml(relativize(f.file))}${f.line != null ? `:${f.line}` : ""}`
          : "—";
      const dur =
        f.duration != null ? `${(f.duration / 1000).toFixed(1)}s` : "—";
      const tone = statusTone(f.status);
      const titleParts = f.title
        .split(" › ")
        .map((p) => p.trim())
        .filter(Boolean);
      const shortTitle = titleParts.at(-1) ?? f.title;
      const suitePath =
        titleParts.length > 1
          ? titleParts
              .slice(0, -1)
              .filter((p) => !/\.(e2e|spec)\./i.test(p))
              .join(" · ")
          : "";
      const reproEs = repro.es
        .map(
          (s, n) =>
            `<li><span class="n">${n + 1}</span><span>${escapeHtml(s)}</span></li>`,
        )
        .join("");
      const reproEn = repro.en
        .map(
          (s, n) =>
            `<li><span class="n">${n + 1}</span><span>${escapeHtml(s)}</span></li>`,
        )
        .join("");
      return `
<article class="fail-card ${tone}" style="--i:${i}">
  <div class="fail-rail" aria-hidden="true"></div>
  <div class="fail-body">
    <header>
      <div class="badges">
        <span class="pill status">${escapeHtml(f.status)}</span>
        <span class="chip">#${i + 1}</span>
        <span class="chip">${dur}</span>
      </div>
      ${suitePath ? `<p class="suite">${escapeHtml(suitePath)}</p>` : ""}
      <h2>${escapeHtml(shortTitle)}</h2>
      <p class="where"><span data-i18n="where">Dónde</span> <code>${where}</code></p>
    </header>
    <section class="block">
      <h3 data-i18n="error">Error</h3>
      <pre class="err">${escapeHtml(f.error || "(sin mensaje / no message)")}</pre>
      ${f.stack ? `<details><summary data-i18n="stack">Stack</summary><pre class="stack">${escapeHtml(f.stack)}</pre></details>` : ""}
    </section>
    <section class="block repro">
      <h3 data-i18n="repro">Pasos para reproducir</h3>
      <ol class="lang-es">${reproEs}</ol>
      <ol class="lang-en" hidden>${reproEn}</ol>
    </section>
  </div>
</article>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="es" data-lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Habitare · Bug report</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --green-900: #06261c;
      --green-800: #0b3d2e;
      --green-700: #1a6b4a;
      --gold: #c9a84c;
      --gold-soft: rgba(201, 168, 76, 0.16);
      --cream: #f7efd9;
      --ink: #f6f1e6;
      --muted: #9fb3a8;
      --bad: #fb7185;
      --bad-deep: #e11d48;
      --warn: #fbbf24;
      --ok: #34d399;
      --line: rgba(246, 241, 230, 0.1);
      --card: rgba(11, 61, 46, 0.55);
      --glass: rgba(4, 22, 16, 0.55);
      --radius: 20px;
      --font-ui: "Manrope", system-ui, sans-serif;
      --font-brand: "Cormorant Garamond", Georgia, serif;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      min-height: 100vh;
      color: var(--ink);
      font-family: var(--font-ui);
      background:
        radial-gradient(1100px 520px at -5% -15%, rgba(201,168,76,.22), transparent 55%),
        radial-gradient(900px 480px at 110% 5%, rgba(225,29,72,.14), transparent 50%),
        radial-gradient(700px 400px at 50% 110%, rgba(26,107,74,.35), transparent 55%),
        linear-gradient(165deg, #04140f 0%, var(--green-900) 42%, #0a2f24 100%);
      padding: 1.75rem 1.1rem 3.5rem;
    }
    .shell { max-width: 980px; margin: 0 auto; }
    .hero {
      position: relative;
      overflow: hidden;
      border: 1px solid var(--line);
      border-radius: 28px;
      padding: 1.6rem 1.5rem 1.45rem;
      background:
        linear-gradient(135deg, rgba(11,61,46,.72), rgba(6,38,28,.85)),
        var(--glass);
      backdrop-filter: blur(10px);
      box-shadow: 0 30px 80px rgba(0,0,0,.35);
      animation: rise .55s ease both;
    }
    .hero::after {
      content: "";
      position: absolute; inset: auto -20% -60% 40%;
      height: 180px;
      background: radial-gradient(circle, rgba(201,168,76,.18), transparent 65%);
      pointer-events: none;
    }
    .hero-top {
      display: flex; flex-wrap: wrap; gap: 1rem;
      justify-content: space-between; align-items: flex-start;
      position: relative; z-index: 1;
    }
    .brand {
      font-family: var(--font-brand);
      font-size: clamp(2.2rem, 5vw, 3rem);
      font-weight: 600;
      letter-spacing: -0.02em;
      line-height: 1;
      margin: 0;
      color: var(--cream);
    }
    .brand span { color: var(--gold); }
    .eyebrow {
      display: inline-flex; align-items: center; gap: .4rem;
      margin: 0 0 .55rem;
      padding: .28rem .7rem;
      border-radius: 999px;
      font-size: .72rem; font-weight: 800; letter-spacing: .08em;
      text-transform: uppercase;
      color: #fecdd3;
      background: color-mix(in srgb, var(--bad-deep) 28%, transparent);
      border: 1px solid color-mix(in srgb, var(--bad) 40%, transparent);
    }
    .sub {
      margin: .55rem 0 0;
      color: var(--muted);
      font-size: .95rem;
      max-width: 36rem;
      line-height: 1.45;
    }
    .meta { margin: .35rem 0 0; color: color-mix(in srgb, var(--muted) 80%, white); font-size: .82rem; }
    .lang {
      display: inline-flex; border: 1px solid var(--line); border-radius: 999px;
      overflow: hidden; background: rgba(0,0,0,.2);
    }
    .lang button {
      border: 0; background: transparent; color: var(--muted);
      padding: .5rem .9rem; font: 700 .8rem var(--font-ui); cursor: pointer;
      transition: background .2s, color .2s;
    }
    .lang button[aria-pressed="true"] {
      background: var(--gold-soft); color: var(--cream);
    }
    .stats {
      display: grid; grid-template-columns: repeat(4, minmax(0,1fr));
      gap: .7rem; margin: 1.15rem 0 0; position: relative; z-index: 1;
    }
    @media (max-width: 720px) { .stats { grid-template-columns: repeat(2, minmax(0,1fr)); } }
    .stat {
      border: 1px solid var(--line); border-radius: 16px;
      padding: .85rem .95rem;
      background: rgba(0,0,0,.22);
    }
    .stat b {
      display: block; font-family: var(--font-brand);
      font-size: 1.85rem; font-weight: 600; line-height: 1;
      color: var(--gold);
    }
    .stat.bad b { color: var(--bad); }
    .stat span { display: block; margin-top: .35rem; color: var(--muted); font-size: .75rem; font-weight: 600; }
    .actions {
      display: flex; flex-wrap: wrap; gap: .65rem;
      margin: 1.25rem 0 1.5rem;
      animation: rise .55s ease .08s both;
    }
    .btn {
      display: inline-flex; align-items: center; gap: .45rem;
      text-decoration: none; border-radius: 999px;
      padding: .65rem 1.05rem; font-weight: 700; font-size: .86rem;
      border: 1px solid var(--line); color: var(--cream);
      background: rgba(255,255,255,.04);
      transition: transform .15s ease, background .2s, border-color .2s;
    }
    .btn:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--gold) 45%, var(--line)); }
    .btn-primary {
      background: linear-gradient(120deg, #1f7a54, #0b3d2e);
      border-color: color-mix(in srgb, var(--gold) 35%, transparent);
      color: var(--cream);
    }
    .btn-primary:hover { background: linear-gradient(120deg, #249366, #0f4a38); }
    .btn em { font-style: normal; color: var(--gold); font-size: .72rem; font-weight: 800; letter-spacing: .04em; }
    .fail-card {
      position: relative; display: grid; grid-template-columns: 6px 1fr;
      border: 1px solid var(--line); border-radius: var(--radius);
      overflow: hidden; margin-bottom: 1rem;
      background: linear-gradient(165deg, rgba(15,51,40,.9), rgba(6,38,28,.92));
      box-shadow: 0 18px 50px rgba(0,0,0,.28);
      animation: rise .5s ease both;
      animation-delay: calc(var(--i) * 60ms + 120ms);
    }
    .fail-rail { background: linear-gradient(180deg, var(--bad), #9f1239); }
    .tone-timeout .fail-rail { background: linear-gradient(180deg, var(--warn), #b45309); }
    .tone-broken .fail-rail { background: linear-gradient(180deg, #fb923c, #c2410c); }
    .fail-body { padding: 1.15rem 1.2rem 1.3rem; }
    .badges { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .pill.status {
      display: inline-flex; align-items: center;
      padding: .22rem .65rem; border-radius: 999px;
      font-size: .68rem; font-weight: 800; letter-spacing: .05em;
      text-transform: uppercase;
      color: #fecdd3;
      background: color-mix(in srgb, var(--bad-deep) 26%, transparent);
      border: 1px solid color-mix(in srgb, var(--bad) 40%, transparent);
    }
    .tone-timeout .pill.status {
      color: #fde68a;
      background: rgba(251,191,36,.12);
      border-color: rgba(251,191,36,.35);
    }
    .chip {
      font-size: .72rem; color: var(--muted);
      border: 1px solid var(--line); border-radius: 999px; padding: .18rem .55rem;
    }
    .suite {
      margin: .7rem 0 0; color: var(--muted); font-size: .78rem; font-weight: 600;
      letter-spacing: .02em;
    }
    .fail-card h2 {
      margin: .2rem 0 .35rem;
      font-family: var(--font-brand);
      font-size: clamp(1.25rem, 2.4vw, 1.55rem);
      font-weight: 600; letter-spacing: -0.01em; line-height: 1.2;
      color: var(--cream);
    }
    .where { margin: 0; color: var(--muted); font-size: .86rem; }
    .where code {
      color: #fde68a; background: var(--gold-soft);
      padding: .12rem .4rem; border-radius: 7px; font-size: .8rem;
    }
    .block { margin-top: 1rem; }
    h3 {
      margin: 0 0 .5rem; font-size: .72rem; text-transform: uppercase;
      letter-spacing: .08em; color: var(--muted); font-weight: 800;
    }
    pre.err, pre.stack {
      margin: 0; white-space: pre-wrap; word-break: break-word;
      background: rgba(0,0,0,.32); border: 1px solid var(--line);
      border-radius: 14px; padding: .85rem .95rem; font-size: .8rem;
      color: #fecaca; max-height: 12rem; overflow: auto;
      font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
    }
    details { margin-top: .55rem; }
    summary {
      cursor: pointer; color: var(--gold); font-size: .84rem; font-weight: 700;
      list-style: none;
    }
    summary::-webkit-details-marker { display: none; }
    .repro ol {
      margin: 0; padding: 0; list-style: none;
      display: grid; gap: .5rem;
    }
    .repro li {
      display: grid; grid-template-columns: auto 1fr; gap: .7rem;
      align-items: start;
      background: rgba(255,255,255,.03);
      border: 1px solid var(--line); border-radius: 14px;
      padding: .65rem .8rem; font-size: .9rem; line-height: 1.45;
    }
    .repro .n {
      width: 1.55rem; height: 1.55rem; border-radius: 999px;
      display: inline-grid; place-items: center;
      background: var(--gold-soft); color: var(--gold);
      font-size: .72rem; font-weight: 800;
      border: 1px solid color-mix(in srgb, var(--gold) 30%, transparent);
    }
    .empty {
      border: 1px dashed var(--line); border-radius: var(--radius);
      padding: 1.4rem; color: var(--muted); text-align: center;
      background: rgba(0,0,0,.15);
    }
    footer {
      margin-top: 1.75rem; color: var(--muted); font-size: .8rem;
      display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center;
    }
    footer code {
      color: var(--gold); background: rgba(0,0,0,.25);
      padding: .1rem .35rem; border-radius: 6px; font-size: .75rem;
    }
    html[data-lang="en"] .lang-es { display: none !important; }
    html[data-lang="es"] .lang-en { display: none !important; }
    html[data-lang="en"] .lang-en { display: grid; }
    html[data-lang="es"] .lang-es { display: grid; }
    @keyframes rise {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="hero">
      <div class="hero-top">
        <div>
          <p class="eyebrow" data-i18n="fail">Falló</p>
          <h1 class="brand">Habitare <span>·</span> bug report</h1>
          <p class="sub" data-i18n="blurb">Ataque e2e hostil: fallos con dónde ocurrió y pasos humanos para reproducir.</p>
          <p class="meta">${escapeHtml(whenLocal)} · exit ${exitCode} · Allure Report 3</p>
        </div>
        <div class="lang" role="group" aria-label="Language">
          <button type="button" id="btn-es" aria-pressed="true">ES</button>
          <button type="button" id="btn-en" aria-pressed="false">EN</button>
        </div>
      </div>
      <div class="stats">
        <div class="stat bad"><b>${unexpected}</b><span data-i18n="failed">fallidos</span></div>
        <div class="stat"><b>${expected}</b><span data-i18n="passed">ok</span></div>
        <div class="stat"><b>${skipped}</b><span data-i18n="skipped">omitidos</span></div>
        <div class="stat"><b>${flaky}</b><span data-i18n="flaky">flaky</span></div>
      </div>
    </header>

    <nav class="actions" aria-label="Reports">
      <a class="btn btn-primary" href="${hasAllure ? "./allure-report/index.html" : "http://127.0.0.1:5252"}">
        <em>ALLURE 3</em> <span data-i18n="openAllure">Abrir reporte Allure</span>
      </a>
      <a class="btn" href="./e2e-report/index.html"><span data-i18n="openPw">Playwright HTML</span></a>
    </nav>

    ${
      cards ||
      `<div class="empty" data-i18n="empty">La suite falló sin detalle parseable. Revisa Allure.</div>`
    }

    <footer>
      <span>Habitare</span>
      <code>pnpm test:e2e:attack</code>
      <span data-i18n="footerHint">docs/usuarios · personas break/edge</span>
    </footer>
  </div>
  <script>
    const dict = {
      es: {
        fail: "Falló",
        blurb: "Ataque e2e hostil: fallos con dónde ocurrió y pasos humanos para reproducir.",
        failed: "fallidos",
        passed: "ok",
        skipped: "omitidos",
        flaky: "flaky",
        where: "Dónde",
        error: "Error",
        stack: "Stack",
        repro: "Pasos para reproducir",
        empty: "La suite falló sin detalle parseable. Revisa Allure.",
        openAllure: "Abrir reporte Allure",
        openPw: "Playwright HTML",
        footerHint: "docs/usuarios · personas break/edge"
      },
      en: {
        fail: "Failed",
        blurb: "Hostile e2e attack: failures with where they broke and human repro steps.",
        failed: "failed",
        passed: "passed",
        skipped: "skipped",
        flaky: "flaky",
        where: "Where",
        error: "Error",
        stack: "Stack",
        repro: "Steps to reproduce",
        empty: "Suite failed with no parseable detail. Check Allure.",
        openAllure: "Open Allure report",
        openPw: "Playwright HTML",
        footerHint: "docs/usuarios · break/edge personas"
      }
    };
    function setLang(lang) {
      document.documentElement.lang = lang;
      document.documentElement.dataset.lang = lang;
      document.getElementById("btn-es").setAttribute("aria-pressed", String(lang === "es"));
      document.getElementById("btn-en").setAttribute("aria-pressed", String(lang === "en"));
      document.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (key && dict[lang][key]) el.textContent = dict[lang][key];
      });
    }
    document.getElementById("btn-es").addEventListener("click", () => setLang("es"));
    document.getElementById("btn-en").addEventListener("click", () => setLang("en"));
  </script>
</body>
</html>
`;

  fs.writeFileSync(BUG_REPORT, html, "utf8");
  console.log(`[e2e-attack] Wrote ${BUG_REPORT}`);
}

/**
 * @param {string[]} argv
 */
function collectFailuresFromDisk() {
  /** @type {Failure[]} */
  let failures = [];
  /** @type {Record<string, unknown>} */
  let stats = {};

  if (fs.existsSync(RESULTS_JSON)) {
    const report = JSON.parse(fs.readFileSync(RESULTS_JSON, "utf8"));
    stats = /** @type {Record<string, unknown>} */ (report.stats ?? {});
    for (const suite of /** @type {unknown[]} */ (report.suites ?? [])) {
      walkPlaywrightSuite(suite, [], failures);
    }
  }

  failures = mergeAllureFailures(failures);
  return { failures, stats };
}

/**
 * Allure 3 often EPERMs on Windows while flattening `awesome/` → root.
 * The single-file report still lands at `…/awesome/index.html` before that.
 * @param {string} outDir
 */
function salvageAllureReport(outDir) {
  const candidates = [
    path.join(outDir, "index.html"),
    path.join(outDir, "awesome", "index.html"),
  ];
  const src = candidates.find((p) => fs.existsSync(p));
  if (!src) return false;

  rimrafSafe(ALLURE_REPORT);
  fs.mkdirSync(ALLURE_REPORT, { recursive: true });
  fs.copyFileSync(src, ALLURE_INDEX);
  // Keep summary alongside when present (optional extras).
  for (const extra of ["summary.json"]) {
    const from = path.join(path.dirname(src), extra);
    if (fs.existsSync(from)) {
      fs.copyFileSync(from, path.join(ALLURE_REPORT, extra));
    }
  }
  rimrafSafe(outDir);
  return fs.existsSync(ALLURE_INDEX);
}

function generateAllure3() {
  if (!fs.existsSync(ALLURE_RESULTS)) {
    console.warn("[e2e-attack] No allure-results/ — skip generate");
    return false;
  }
  console.log("[e2e-attack] Generating Allure 3 (awesome · single-file)…");
  const outTmp = path.join(root, "allure-report-next");

  for (let attempt = 1; attempt <= 2; attempt++) {
    releaseAllureLocks();
    rimrafSafe(outTmp);
    rimrafSafe(ALLURE_REPORT);
    const allure = run("pnpm", [
      "exec",
      "allure",
      "awesome",
      "allure-results",
      "--single-file",
      "--theme",
      "dark",
      "--report-language",
      "en",
      "--name",
      "Habitare · E2E attack",
      "-o",
      "allure-report-next",
    ]);

    if (salvageAllureReport(outTmp)) {
      console.log("[e2e-attack] Allure 3 ready → allure-report/index.html");
      return true;
    }

    if ((allure.status ?? 1) === 0 && fs.existsSync(outTmp)) {
      try {
        fs.renameSync(outTmp, ALLURE_REPORT);
        if (fs.existsSync(ALLURE_INDEX)) return true;
      } catch {
        /* salvage already tried */
      }
    }

    if (attempt < 2) {
      console.warn("[e2e-attack] allure generate locked; retrying…");
    }
  }
  console.warn("[e2e-attack] allure generate failed");
  return false;
}

function main() {
  // Relax API rate limits for the hostile wave (createServer reads HABITARE_E2E).
  process.env.HABITARE_E2E = process.env.HABITARE_E2E || "1";

  const rawArgs = process.argv.slice(2);
  const reportOnly = rawArgs.includes("--report-only");
  const pwArgs = resolvePwArgs(
    process.argv.filter((a) => a !== "--report-only"),
  );

  if (reportOnly) {
    const { failures, stats } = collectFailuresFromDisk();
    const exitCode = failures.length ? 1 : 0;
    writeBugReport(failures, stats, exitCode);
    if (fs.existsSync(BUG_REPORT)) {
      console.log(
        `[e2e-attack] Regenerated bug-report.html (${failures.length} fail(s))`,
      );
      openInBrowser(BUG_REPORT);
    } else {
      console.log("[e2e-attack] No failures on disk — nothing to write");
    }
    process.exit(exitCode);
  }

  fs.mkdirSync(path.join(root, "e2e-results"), { recursive: true });
  if (fs.existsSync(BUG_REPORT)) fs.unlinkSync(BUG_REPORT);
  // Fresh Allure results for this run (avoid stale mega-history).
  rimrafSafe(ALLURE_RESULTS);

  console.log(`[e2e-attack] playwright ${pwArgs.join(" ")}`);
  const pw = run("pnpm", ["exec", "playwright", ...pwArgs]);
  const exitCode = pw.status ?? 1;

  generateAllure3();

  if (exitCode !== 0) {
    const { failures, stats } = collectFailuresFromDisk();
    writeBugReport(failures, stats, exitCode);
    if (fs.existsSync(BUG_REPORT)) {
      console.log("[e2e-attack] Opening bug-report.html…");
      openInBrowser(BUG_REPORT);
    }
  }

  openAllureReport();
  process.exit(exitCode);
}

main();
