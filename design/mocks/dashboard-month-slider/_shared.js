/** Mock month series + KPI updates for dashboard month-slider proposals. */

const MONTHS_ES = [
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

/** Cursor: 0 = current month (Dec 2026). Negative = past. */
const SERIES = [
  { key: "2026-12", y: 2026, m: 12, collected: 0, pending: 217000 },
  { key: "2026-11", y: 2026, m: 11, collected: 198450, pending: 18550 },
  { key: "2026-10", y: 2026, m: 10, collected: 204200, pending: 12800 },
  { key: "2026-09", y: 2026, m: 9, collected: 191000, pending: 26000 },
  { key: "2026-08", y: 2026, m: 8, collected: 210500, pending: 6500 },
  { key: "2026-07", y: 2026, m: 7, collected: 187300, pending: 29700 },
  { key: "2026-06", y: 2026, m: 6, collected: 202000, pending: 15000 },
  { key: "2026-05", y: 2026, m: 5, collected: 176800, pending: 40200 },
  { key: "2026-04", y: 2026, m: 4, collected: 195400, pending: 21600 },
  { key: "2026-03", y: 2026, m: 3, collected: 188900, pending: 28100 },
  { key: "2026-02", y: 2026, m: 2, collected: 172000, pending: 45000 },
  { key: "2026-01", y: 2026, m: 1, collected: 169500, pending: 47500 },
];

function money(n) {
  return `RD$ ${n.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function labelLong(item) {
  return `${MONTHS_ES[item.m - 1]} ${item.y}`;
}

function labelShort(item) {
  return `${MONTHS_ES[item.m - 1].slice(0, 3)} ${String(item.y).slice(2)}`;
}

function labelLower(item) {
  return `${MONTHS_ES[item.m - 1].toLowerCase()} de ${item.y}`;
}

export const MonthStore = {
  index: 0,
  listeners: [],
  get() {
    return SERIES[this.index];
  },
  list() {
    return SERIES;
  },
  canPrev() {
    return this.index < SERIES.length - 1;
  },
  canNext() {
    return this.index > 0;
  },
  isCurrent() {
    return this.index === 0;
  },
  prev() {
    if (this.canPrev()) {
      this.index += 1;
      this.emit();
    }
  },
  next() {
    if (this.canNext()) {
      this.index -= 1;
      this.emit();
    }
  },
  go(i) {
    if (i >= 0 && i < SERIES.length) {
      this.index = i;
      this.emit();
    }
  },
  goCurrent() {
    this.go(0);
  },
  on(fn) {
    this.listeners.push(fn);
    fn(this.get(), this);
  },
  emit() {
    const item = this.get();
    for (const fn of this.listeners) fn(item, this);
  },
};

/**
 * Wire KPI cards + optional meta line when month changes.
 */
export function bindDashboardKpis() {
  MonthStore.on((item, store) => {
    const cobrado = document.querySelector("[data-kpi-collected]");
    const pending = document.querySelector("[data-kpi-pending]");
    const hintC = document.querySelector("[data-kpi-collected-hint]");
    const hintP = document.querySelector("[data-kpi-pending-hint]");
    const meta = document.querySelector("[data-month-meta]");
    if (cobrado) cobrado.textContent = money(item.collected);
    if (pending) pending.textContent = money(item.pending);
    if (hintC) {
      hintC.textContent = `Pagado + abonos parciales · ${labelLower(item)}`;
    }
    if (hintP) {
      hintP.textContent = `Alquiler esperado de activos – cobrado del mes · ${labelLower(item)}`;
    }
    if (meta) {
      const week = store.isCurrent() ? "Semana 1 · " : "Histórico · ";
      meta.textContent = `${labelLong(item)} · ${week}Hola, Mariel Moreta`;
    }
  });
}

export function wireThemeToggle(btn) {
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const dark = root.getAttribute("data-theme") === "dark";
    root.setAttribute("data-theme", dark ? "light" : "dark");
    btn.textContent = dark ? "Tema: claro" : "Tema: oscuro";
  });
}

export { MONTHS_ES, SERIES, money, labelLong, labelShort, labelLower };
