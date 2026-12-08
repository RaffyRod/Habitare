/** Shared sample data for Ganancias mocks. */

export const PERIOD = "Diciembre 2026";

export const STRUCTURE = {
  income: 248_000,
  maintApts: 27_700,
  maintAreas: 18_400,
  legal: 26_700,
  get maintTotal() {
    return this.maintApts + this.maintAreas;
  },
  get net() {
    return this.income - this.maintTotal;
  },
  /** Structure view: legal is separate cost of running ops but net formula user asked: income - maintenance. Legal shown for transparency. */
  get netStrict() {
    return this.income - this.maintTotal;
  },
};

export const APTS = [
  {
    apt: "1A",
    tenant: "Frank Encarnacion",
    income: 10_000,
    maint: 0,
    legal: 8_500,
  },
  {
    apt: "2B",
    tenant: "Karla Noely",
    income: 10_500,
    maint: 4_500,
    legal: 3_200,
  },
  { apt: "3C", tenant: "Emily Zamora", income: 8_500, maint: 0, legal: 15_000 },
  { apt: "4B", tenant: "Luis Rosario", income: 9_000, maint: 2_200, legal: 0 },
  { apt: "5A", tenant: "Raúl Peguero", income: 10_000, maint: 1_800, legal: 0 },
  { apt: "6C", tenant: "Yanileise", income: 9_000, maint: 0, legal: 0 },
  { apt: "7B", tenant: "Nutello", income: 8_000, maint: 6_400, legal: 0 },
  { apt: "8A", tenant: "Puffy", income: 11_000, maint: 3_100, legal: 0 },
].map((a) => ({
  ...a,
  net: a.income - a.maint - a.legal,
}));

export function rd(n) {
  const sign = n < 0 ? "-" : "";
  return `${sign}RD$ ${Math.abs(n).toLocaleString("es-DO")}`;
}

export function wireTheme(id = "theme") {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    btn.textContent = next === "dark" ? "Tema: oscuro" : "Tema: claro";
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

export function periodFilters() {
  return `
  <div class="filters">
    <div class="field">
      <label>Periodo</label>
      <select><option>${PERIOD}</option><option>Noviembre 2026</option><option>2026 (año)</option></select>
    </div>
    <div class="field">
      <label>Sección</label>
      <select><option>Todas</option><option>A</option><option>B</option><option>C</option></select>
    </div>
  </div>`;
}

export function structureFormula() {
  return `
  <div class="formula" title="Nivel estructura">
    <span>Ingresos ${rd(STRUCTURE.income)}</span>
    <span class="op">−</span>
    <span>Mant. aptos ${rd(STRUCTURE.maintApts)}</span>
    <span class="op">−</span>
    <span>Mant. áreas ${rd(STRUCTURE.maintAreas)}</span>
    <span class="op">=</span>
    <span class="pos">Neto ${rd(STRUCTURE.netStrict)}</span>
  </div>`;
}

export function aptFormula() {
  return `
  <div class="formula" title="Nivel apartamento">
    <span>Ingreso apto</span>
    <span class="op">−</span>
    <span>Gastos legales</span>
    <span class="op">−</span>
    <span>Mant. de ese apto</span>
    <span class="op">=</span>
    <span>Ganancia neta apto</span>
  </div>`;
}

export function aptTableRows() {
  return APTS.map(
    (a) => `<tr>
      <td><strong>${a.apt}</strong><div class="muted" style="font-size:.78rem">${a.tenant}</div></td>
      <td>${rd(a.income)}</td>
      <td class="neg">${rd(a.legal)}</td>
      <td class="neg">${rd(a.maint)}</td>
      <td class="${a.net >= 0 ? "pos" : "neg"}">${rd(a.net)}</td>
    </tr>`,
  ).join("");
}
