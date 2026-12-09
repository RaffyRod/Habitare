const MONTHS = [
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

/** Years with mock receipts (newest first). */
const YEARS = [2026, 2025, 2024];

/**
 * Sparse mock: only months that “have data”.
 * Current: Dec 2026. Past months filled for demo.
 */
function buildSeries() {
  const out = [];
  for (const y of YEARS) {
    const startM = y === 2026 ? 12 : 12;
    const endM = y === 2024 ? 6 : 1; // 2024 starts mid-year in demo
    for (let m = startM; m >= endM; m -= 1) {
      const isCurrent = y === 2026 && m === 12;
      const seed = y * 100 + m;
      const collected = isCurrent ? 0 : 140000 + ((seed * 37) % 80000);
      const pending = isCurrent ? 217000 : Math.max(0, 220000 - collected);
      out.push({ y, m, collected, pending, hasData: true });
    }
  }
  return out;
}

const SERIES = buildSeries();

function money(n) {
  return `RD$ ${n.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function labelLong(p) {
  return `${MONTHS[p.m - 1]} ${p.y}`;
}

function labelShort(p) {
  return `${MONTHS[p.m - 1].slice(0, 3)} ${p.y}`;
}

function labelLower(p) {
  return `${MONTHS[p.m - 1].toLowerCase()} de ${p.y}`;
}

function findIndex(y, m) {
  return SERIES.findIndex((p) => p.y === y && p.m === m);
}

export const PeriodStore = {
  index: 0,
  listeners: new Set(),
  get() {
    return SERIES[this.index];
  },
  list() {
    return SERIES;
  },
  years() {
    return YEARS;
  },
  monthsForYear(y) {
    return SERIES.filter((p) => p.y === y);
  },
  isCurrent() {
    return this.index === 0;
  },
  set(y, m) {
    const i = findIndex(y, m);
    if (i >= 0) {
      this.index = i;
      this.emit();
    }
  },
  step(delta) {
    const next = this.index + delta;
    if (next >= 0 && next < SERIES.length) {
      this.index = next;
      this.emit();
    }
  },
  on(fn) {
    this.listeners.add(fn);
    fn(this.get(), this);
    return () => this.listeners.delete(fn);
  },
  emit() {
    const item = this.get();
    for (const fn of this.listeners) fn(item, this);
  },
};

export function bindKpis(root) {
  const scope = root || document;
  PeriodStore.on((item) => {
    scope.querySelectorAll("[data-kpi-collected]").forEach((el) => {
      el.textContent = money(item.collected);
    });
    scope.querySelectorAll("[data-kpi-pending]").forEach((el) => {
      el.textContent = money(item.pending);
    });
    scope.querySelectorAll("[data-kpi-collected-hint]").forEach((el) => {
      el.textContent = `Pagado + abonos parciales · ${labelLower(item)}`;
    });
    scope.querySelectorAll("[data-kpi-pending-hint]").forEach((el) => {
      el.textContent = `Alquiler esperado – cobrado · ${labelLower(item)}`;
    });
  });
}

export function wireTheme(btn) {
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const dark = root.getAttribute("data-theme") === "dark";
    root.setAttribute("data-theme", dark ? "light" : "dark");
    btn.textContent = dark ? "Tema: claro" : "Tema: oscuro";
  });
}

export function kpiCards() {
  return `
    <section class="money-row">
      <article class="card-cobrado">
        <div class="card__label">Cobrado (mes)</div>
        <div class="card__value" data-kpi-collected>RD$ 0.00</div>
        <div class="card__hint" data-kpi-collected-hint>Pagado + abonos parciales · diciembre de 2026</div>
      </article>
      <article class="card-pending">
        <div class="card__label">Falta por cobrar</div>
        <div class="card__value" data-kpi-pending>RD$ 217,000.00</div>
        <div class="card__hint" data-kpi-pending-hint>Alquiler esperado – cobrado · diciembre de 2026</div>
      </article>
    </section>
  `;
}

export function closeAllPopovers(except) {
  document.querySelectorAll("[data-popover].is-open").forEach((el) => {
    if (el !== except) {
      el.classList.remove("is-open");
      const t = el.previousElementSibling;
      if (t?.hasAttribute("aria-expanded"))
        t.setAttribute("aria-expanded", "false");
    }
  });
}

export function attachPopover(trigger, pop) {
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = !pop.classList.contains("is-open");
    closeAllPopovers(pop);
    pop.classList.toggle("is-open", open);
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  document.addEventListener("click", () => {
    pop.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
  });
  pop.addEventListener("click", (e) => e.stopPropagation());
}

/** Shared popover: year rail + month grid (only months with data). */
export function renderYearMonthPanel(pop, onPick) {
  const paint = () => {
    const cur = PeriodStore.get();
    const years = PeriodStore.years();
    pop.innerHTML = `
      <div class="qm-panel" role="dialog" aria-label="Elegir periodo">
        <div class="qm-panel__years" role="listbox" aria-label="Años con registros">
          ${years
            .map(
              (y) => `
            <button type="button" class="qm-year" data-year="${y}" role="option"
              aria-selected="${y === cur.y}">${y}</button>`,
            )
            .join("")}
        </div>
        <div class="qm-panel__months" role="grid" aria-label="Meses de ${cur.y}">
          ${PeriodStore.monthsForYear(cur.y)
            .map(
              (p) => `
            <button type="button" class="qm-month" data-y="${p.y}" data-m="${p.m}"
              aria-selected="${p.y === cur.y && p.m === cur.m}">
              ${MONTHS[p.m - 1].slice(0, 3)}
            </button>`,
            )
            .join("")}
        </div>
        <div class="qm-panel__foot">
          <span class="muted" style="font-size:11.5px">Solo meses con registros</span>
          <button type="button" class="qm-today" data-today>Mes actual</button>
        </div>
      </div>
    `;
    pop.querySelectorAll(".qm-year").forEach((btn) => {
      btn.addEventListener("click", () => {
        const y = Number(btn.dataset.year);
        const months = PeriodStore.monthsForYear(y);
        const pick = months.find((p) => p.m === cur.m) || months[0];
        PeriodStore.set(pick.y, pick.m);
        paint();
        onPick?.(PeriodStore.get());
      });
    });
    pop.querySelectorAll(".qm-month").forEach((btn) => {
      btn.addEventListener("click", () => {
        PeriodStore.set(Number(btn.dataset.y), Number(btn.dataset.m));
        paint();
        onPick?.(PeriodStore.get());
        pop.classList.remove("is-open");
      });
    });
    pop.querySelector("[data-today]")?.addEventListener("click", () => {
      PeriodStore.set(2026, 12);
      paint();
      onPick?.(PeriodStore.get());
      pop.classList.remove("is-open");
    });
  };
  paint();
  PeriodStore.on(() => {
    if (pop.classList.contains("is-open")) paint();
  });
}

export { MONTHS, YEARS, SERIES, money, labelLong, labelShort, labelLower };
