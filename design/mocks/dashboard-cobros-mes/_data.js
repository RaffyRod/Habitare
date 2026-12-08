/** Sample cobros del mes for dashboard status mocks. */

export const ROWS = [
  { apt: "A1A", name: "Frank Encarnacion Pérez", amount: 10000, status: "ok" },
  { apt: "A2A", name: "Raúl Peguero", amount: 10500, status: "pending" },
  {
    apt: "A3A",
    name: "Roberto Lorenzo Quezada",
    amount: 10500,
    status: "pending",
  },
  { apt: "A4A", name: "Nutello", amount: 10000, status: "partial" },
  { apt: "A5A", name: "Puffy", amount: 11000, status: "pending" },
  { apt: "A6A", name: "Yanileise", amount: 9000, status: "ok" },
  { apt: "B1B", name: "Braulia Brazoban", amount: 9900, status: "pending" },
  { apt: "B2B", name: "Seraphin Djmenson", amount: 9500, status: "pending" },
  {
    apt: "B3B",
    name: "Karla Noely Mateo Herrera",
    amount: 11000,
    status: "ok",
  },
  { apt: "B4B", name: "Luis Rosario", amount: 9000, status: "partial" },
  { apt: "B5B", name: "María Elena Cruz", amount: 9500, status: "pending" },
  { apt: "B6B", name: "José Antonio Peña", amount: 10000, status: "ok" },
  { apt: "B7B", name: "Carmen Díaz", amount: 9000, status: "pending" },
  { apt: "C3C", name: "Emily Zamora", amount: 8500, status: "ok" },
];

export function rd(n) {
  return `RD$\u00A0${n.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function statusLabel(status) {
  if (status === "ok") return "Al día";
  if (status === "partial") return "Parcial";
  return "Sin recibo";
}

export function statusPillClass(status) {
  if (status === "ok") return "pill pill-ok";
  if (status === "partial") return "pill pill-partial";
  return "pill pill-warn";
}

export function counts(rows = ROWS) {
  return {
    ok: rows.filter((r) => r.status === "ok").length,
    partial: rows.filter((r) => r.status === "partial").length,
    pending: rows.filter((r) => r.status === "pending").length,
    total: rows.length,
  };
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

export function rowHtml(row) {
  return `<tr data-status="${row.status}">
    <td><span class="apt">${row.apt}</span></td>
    <td>${row.name}</td>
    <td class="num amount">${rd(row.amount)}</td>
    <td class="status"><span class="${statusPillClass(row.status)}">${statusLabel(row.status)}</span></td>
  </tr>`;
}

export function dashboardChrome() {
  return `
  <div class="page-head">
    <div>
      <h1 class="font-brand">Dashboard</h1>
      <p class="muted" style="margin:4px 0 0">Diciembre 2026 · Semana 1 · Hola, Mariel Moreta</p>
    </div>
    <div class="actions">
      <button type="button" class="btn btn-ghost btn-tiny">Ver historial</button>
      <button type="button" class="btn btn-primary btn-tiny">Generar recibo</button>
    </div>
  </div>
  <div class="money-row">
    <article class="hero-cobrado">
      <div class="hero-label">Cobrado (mes)</div>
      <div class="hero-value">RD$&nbsp;20,500.00</div>
      <div class="hero-hint">Pagado + abonos parciales · diciembre de 2026</div>
    </article>
    <article class="hero-pending">
      <div class="hero-label">Falta por cobrar</div>
      <div class="hero-value">RD$&nbsp;198,400.00</div>
      <div class="hero-hint">Alquiler esperado de activos − cobrado del mes · diciembre de 2026</div>
    </article>
  </div>
  <section class="mini">
    <article class="stat">
      <div class="stat__label">Inquilinos activos</div>
      <div class="stat__value">24</div>
      <div class="stat__hint">Con contrato o unidad activa</div>
    </article>
    <article class="stat">
      <div class="stat__label">Recibos este mes</div>
      <div class="stat__value">5</div>
      <div class="stat__hint">14 sin cobro este mes</div>
    </article>
    <article class="stat">
      <div class="stat__label">Contratos por vencer</div>
      <div class="stat__value">3</div>
      <div class="stat__hint">Próximos 90 días</div>
    </article>
  </section>`;
}
