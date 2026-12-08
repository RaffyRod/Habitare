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

export const MONTHLY = [
  { income: 232000, maintApts: 21000, maintAreas: 15200, legal: 12000 },
  { income: 235000, maintApts: 18400, maintAreas: 16000, legal: 8500 },
  { income: 238000, maintApts: 22000, maintAreas: 14800, legal: 0 },
  { income: 240000, maintApts: 19500, maintAreas: 17000, legal: 15200 },
  { income: 242000, maintApts: 25000, maintAreas: 15500, legal: 4200 },
  { income: 244000, maintApts: 16800, maintAreas: 18000, legal: 9800 },
  { income: 245000, maintApts: 24000, maintAreas: 16200, legal: 0 },
  { income: 246000, maintApts: 20500, maintAreas: 17500, legal: 11000 },
  { income: 247000, maintApts: 23000, maintAreas: 15800, legal: 6500 },
  { income: 247500, maintApts: 19000, maintAreas: 16900, legal: 0 },
  { income: 248000, maintApts: 27700, maintAreas: 18400, legal: 26700 },
  { income: 248000, maintApts: 27700, maintAreas: 18400, legal: 26700 },
].map((m) => ({
  ...m,
  maintTotal: m.maintApts + m.maintAreas,
  net: m.income - m.maintApts - m.maintAreas - m.legal,
}));

const BASE_APTS = [
  {
    apt: "1A",
    tenant: "Frank Encarnacion",
    income: 10000,
    maint: 0,
    legal: 8500,
  },
  { apt: "2B", tenant: "Karla Noely", income: 10500, maint: 4500, legal: 3200 },
  { apt: "3C", tenant: "Emily Zamora", income: 8500, maint: 0, legal: 15000 },
  { apt: "4B", tenant: "Luis Rosario", income: 9000, maint: 2200, legal: 0 },
  { apt: "5A", tenant: "Raúl Peguero", income: 10000, maint: 1800, legal: 0 },
  { apt: "6C", tenant: "Yanileise Morales", income: 9000, maint: 0, legal: 0 },
  { apt: "7B", tenant: "Nutello Puffy", income: 8000, maint: 6400, legal: 0 },
  { apt: "8A", tenant: "Puffy Reyes", income: 11000, maint: 3100, legal: 0 },
];

export function aptsForMonth(monthIndex) {
  const factor = 0.92 + (monthIndex / 11) * 0.08;
  return BASE_APTS.map((a) => {
    const income = Math.round(a.income * factor);
    const maint = Math.round(a.maint * (monthIndex === 11 ? 1 : 0.7));
    const legal = monthIndex === 11 ? a.legal : Math.round(a.legal * 0.35);
    return { ...a, income, maint, legal, net: income - maint - legal };
  });
}

export function yearTotals() {
  return MONTHLY.reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      maintApts: acc.maintApts + m.maintApts,
      maintAreas: acc.maintAreas + m.maintAreas,
      legal: acc.legal + m.legal,
      net: acc.net + m.net,
    }),
    { income: 0, maintApts: 0, maintAreas: 0, legal: 0, net: 0 },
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
  return `${sign}RD$\u00A0${Math.abs(Math.round(n)).toLocaleString("es-DO")}`;
}

export function wireTheme() {
  const btn = document.getElementById("theme");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    btn.textContent = next === "dark" ? "Tema: oscuro" : "Tema: claro";
    window.dispatchEvent(new Event("habitare-theme"));
  });
}

export function demoBar(label) {
  return `
  <div class="demo-bar">
    <a href="index.html">← Galería</a>
    <div class="demo-actions">
      <span class="chip">${label}</span>
      <span class="chip admin">A · Bento + charts</span>
      <button type="button" class="btn btn-soft" id="theme">Tema: claro</button>
    </div>
  </div>`;
}

export function chartColors() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) =>
    css.getPropertyValue(name).trim() || fallback;
  return {
    green: token("--chart-net", dark ? "#34d399" : "#059669"),
    gold: token("--chart-maint-apt", dark ? "#fbbf24" : "#f59e0b"),
    red: token("--chart-maint-area", dark ? "#fb7185" : "#f43f5e"),
    legal: token("--chart-legal", dark ? "#a78bfa" : "#8b5cf6"),
    muted: dark ? "#6a7c73" : "#9aaba2",
    ink: dark ? "#e8f2ec" : "#14211c",
    grid: dark ? "rgba(255,255,255,0.08)" : "rgba(6,38,28,0.08)",
  };
}
