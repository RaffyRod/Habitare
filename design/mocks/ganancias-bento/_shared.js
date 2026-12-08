/** Shared data + Chart helpers for improved Bento ganancias mocks. */

export const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/** Monthly structure totals 2026 (mock). */
export const MONTHLY = [
  { m: 0, income: 232000, maintApts: 21000, maintAreas: 15200, legal: 12000 },
  { m: 1, income: 235000, maintApts: 18400, maintAreas: 16000, legal: 8500 },
  { m: 2, income: 238000, maintApts: 22000, maintAreas: 14800, legal: 0 },
  { m: 3, income: 240000, maintApts: 19500, maintAreas: 17000, legal: 15200 },
  { m: 4, income: 242000, maintApts: 25000, maintAreas: 15500, legal: 4200 },
  { m: 5, income: 244000, maintApts: 16800, maintAreas: 18000, legal: 9800 },
  { m: 6, income: 245000, maintApts: 24000, maintAreas: 16200, legal: 0 },
  { m: 7, income: 246000, maintApts: 20500, maintAreas: 17500, legal: 11000 },
  { m: 8, income: 247000, maintApts: 23000, maintAreas: 15800, legal: 6500 },
  { m: 9, income: 247500, maintApts: 19000, maintAreas: 16900, legal: 0 },
  { m: 10, income: 248000, maintApts: 27700, maintAreas: 18400, legal: 26700 },
  { m: 11, income: 248000, maintApts: 27700, maintAreas: 18400, legal: 26700 },
].map((row) => ({
  ...row,
  maintTotal: row.maintApts + row.maintAreas,
  net: row.income - row.maintApts - row.maintAreas,
}));

export const APTS_BY_MONTH = {
  11: [
    { apt: "1A", tenant: "Frank", income: 10000, maint: 0, legal: 8500 },
    { apt: "2B", tenant: "Karla", income: 10500, maint: 4500, legal: 3200 },
    { apt: "3C", tenant: "Emily", income: 8500, maint: 0, legal: 15000 },
    { apt: "4B", tenant: "Luis", income: 9000, maint: 2200, legal: 0 },
    { apt: "5A", tenant: "Raúl", income: 10000, maint: 1800, legal: 0 },
    { apt: "6C", tenant: "Yanileise", income: 9000, maint: 0, legal: 0 },
    { apt: "7B", tenant: "Nutello", income: 8000, maint: 6400, legal: 0 },
    { apt: "8A", tenant: "Puffy", income: 11000, maint: 3100, legal: 0 },
  ],
};

/** Scale December apt sample for other months (mock). */
export function aptsForMonth(monthIndex) {
  const base = APTS_BY_MONTH[11];
  const factor = 0.92 + (monthIndex / 11) * 0.08;
  return base.map((a) => {
    const income = Math.round(a.income * factor);
    const maint = Math.round(a.maint * (monthIndex === 11 ? 1 : 0.7));
    const legal = monthIndex === 11 ? a.legal : Math.round(a.legal * 0.35);
    return {
      ...a,
      income,
      maint,
      legal,
      net: income - maint - legal,
    };
  });
}

export function yearTotals() {
  return MONTHLY.reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      maintApts: acc.maintApts + m.maintApts,
      maintAreas: acc.maintAreas + m.maintAreas,
      legal: acc.legal + m.legal,
      maintTotal: acc.maintTotal + m.maintTotal,
      net: acc.net + m.net,
    }),
    { income: 0, maintApts: 0, maintAreas: 0, legal: 0, maintTotal: 0, net: 0 },
  );
}

export function aptsForYear() {
  const map = new Map();
  for (let m = 0; m < 12; m++) {
    for (const a of aptsForMonth(m)) {
      const cur = map.get(a.apt) ?? {
        apt: a.apt,
        tenant: a.tenant,
        income: 0,
        maint: 0,
        legal: 0,
        net: 0,
      };
      cur.income += a.income;
      cur.maint += a.maint;
      cur.legal += a.legal;
      cur.net += a.net;
      map.set(a.apt, cur);
    }
  }
  return [...map.values()];
}

export function rd(n) {
  const sign = n < 0 ? "-" : "";
  return `${sign}RD$ ${Math.abs(Math.round(n)).toLocaleString("es-DO")}`;
}

export function wireTheme(id = "theme") {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    btn.textContent = next === "dark" ? "Tema: oscuro" : "Tema: claro";
    window.dispatchEvent(new CustomEvent("habitare-theme"));
  });
}

export function demoBar(label) {
  return `
  <div class="demo-bar">
    <a href="index.html">← Galería</a>
    <div class="demo-actions">
      <span class="chip">${label}</span>
      <span class="chip admin">Solo admin · menú cuenta</span>
      <button type="button" class="btn btn-soft" id="theme">Tema: claro</button>
    </div>
  </div>`;
}

export function periodControls({
  mode = "month",
  month = 11,
  year = 2026,
} = {}) {
  const monthOpts = MONTHS.map(
    (name, i) =>
      `<option value="${i}" ${i === month ? "selected" : ""}>${name}</option>`,
  ).join("");
  return `
  <div class="filters" id="period-controls">
    <div class="field">
      <label>Alcance</label>
      <div class="seg" role="tablist" aria-label="Alcance temporal">
        <button type="button" data-mode="month" class="${mode === "month" ? "on" : ""}">Mes</button>
        <button type="button" data-mode="year" class="${mode === "year" ? "on" : ""}">Año entero</button>
      </div>
    </div>
    <div class="field" id="month-field" style="${mode === "year" ? "display:none" : ""}">
      <label>Mes</label>
      <select id="month-select">${monthOpts}</select>
    </div>
    <div class="field">
      <label>Año</label>
      <select id="year-select">
        <option value="2026" ${year === 2026 ? "selected" : ""}>2026</option>
        <option value="2025">2025</option>
      </select>
    </div>
  </div>`;
}

export function chartColors(dark) {
  return {
    green: dark ? "#3d9b6f" : "#1a6b4a",
    gold: dark ? "#d4b45c" : "#c9a84c",
    red: dark ? "#e08a8a" : "#c45c5c",
    muted: dark ? "#6a7c73" : "#9aaba2",
    ink: dark ? "#e8f2ec" : "#14211c",
    grid: dark ? "rgba(255,255,255,0.08)" : "rgba(6,38,28,0.08)",
  };
}

export function isDark() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

/**
 * Destroy previous Chart.js instance on canvas if any.
 */
export function resetChart(canvas) {
  if (!canvas) return null;
  const existing = window.Chart?.getChart?.(canvas);
  if (existing) existing.destroy();
  return canvas.getContext("2d");
}
