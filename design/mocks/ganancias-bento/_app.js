import {
  MONTHLY,
  MONTHS,
  aptsForMonth,
  aptsForYear,
  chartColors,
  demoBar,
  isDark,
  periodControls,
  rd,
  resetChart,
  wireTheme,
  yearTotals,
} from "./_shared.js";

/**
 * Interactive bento dashboard with month/year scope + Chart.js.
 * @param {{ label: string, note: string, chartKind: "donut-line" | "stacked" | "dual" | "area" | "sparks" }} opts
 */
export function mountBentoApp(opts) {
  document.getElementById("bar").outerHTML = demoBar(opts.label);
  document.getElementById("note").textContent = opts.note;
  wireTheme();

  let mode = "month";
  let month = 11;
  let year = 2026;
  let charts = [];

  const root = document.getElementById("root");

  function destroyCharts() {
    for (const c of charts) c.destroy();
    charts = [];
  }

  function scopeData() {
    if (mode === "year") {
      const s = yearTotals();
      return {
        title: `Año ${year}`,
        structure: s,
        apts: aptsForYear(),
        formulaNote:
          "Suma de los 12 meses · ingresos − mant. aptos − mant. áreas",
      };
    }
    const m = MONTHLY[month];
    return {
      title: `${MONTHS[month]} ${year}`,
      structure: m,
      apts: aptsForMonth(month),
      formulaNote: "Ingresos − mant. aptos − mant. áreas comunes",
    };
  }

  function paintCharts(structure, apts) {
    destroyCharts();
    const dark = isDark();
    const c = chartColors(dark);
    const common = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: c.ink, boxWidth: 12 } } },
    };

    if (opts.chartKind === "donut-line") {
      const donut = document.getElementById("chart-main");
      const line = document.getElementById("chart-secondary");
      if (donut) {
        charts.push(
          new Chart(resetChart(donut), {
            type: "doughnut",
            data: {
              labels: ["Neto", "Mant. aptos", "Mant. áreas"],
              datasets: [
                {
                  data: [
                    Math.max(structure.net, 0),
                    structure.maintApts,
                    structure.maintAreas,
                  ],
                  backgroundColor: [c.green, c.gold, c.red],
                  borderWidth: 0,
                },
              ],
            },
            options: {
              ...common,
              cutout: "62%",
              plugins: {
                ...common.plugins,
                title: {
                  display: true,
                  text: "Composición del periodo",
                  color: c.ink,
                  font: { weight: "700", size: 13 },
                },
              },
            },
          }),
        );
      }
      if (line) {
        charts.push(
          new Chart(resetChart(line), {
            type: "line",
            data: {
              labels: MONTHS.map((x) => x.slice(0, 3)),
              datasets: [
                {
                  label: "Neto mensuales",
                  data: MONTHLY.map((m) => m.net),
                  borderColor: c.green,
                  backgroundColor: c.green + "33",
                  fill: true,
                  tension: 0.35,
                  pointRadius:
                    mode === "month"
                      ? MONTHLY.map((_, i) => (i === month ? 5 : 2))
                      : 2,
                },
              ],
            },
            options: {
              ...common,
              scales: {
                x: { ticks: { color: c.muted }, grid: { color: c.grid } },
                y: {
                  ticks: {
                    color: c.muted,
                    callback: (v) => `${Math.round(v / 1000)}k`,
                  },
                  grid: { color: c.grid },
                },
              },
            },
          }),
        );
      }
    }

    if (opts.chartKind === "stacked") {
      const canvas = document.getElementById("chart-main");
      if (!canvas) return;
      const labels =
        mode === "year"
          ? MONTHS.map((x) => x.slice(0, 3))
          : ["Ingresos", "Mant. aptos", "Mant. áreas", "Neto"];
      if (mode === "year") {
        charts.push(
          new Chart(resetChart(canvas), {
            type: "bar",
            data: {
              labels,
              datasets: [
                {
                  label: "Ingresos",
                  data: MONTHLY.map((m) => m.income),
                  backgroundColor: c.green,
                  stack: "a",
                },
                {
                  label: "Mant. total",
                  data: MONTHLY.map((m) => -m.maintTotal),
                  backgroundColor: c.red,
                  stack: "b",
                },
              ],
            },
            options: {
              ...common,
              scales: {
                x: {
                  stacked: false,
                  ticks: { color: c.muted },
                  grid: { display: false },
                },
                y: {
                  ticks: {
                    color: c.muted,
                    callback: (v) => `${Math.round(v / 1000)}k`,
                  },
                  grid: { color: c.grid },
                },
              },
            },
          }),
        );
      } else {
        charts.push(
          new Chart(resetChart(canvas), {
            type: "bar",
            data: {
              labels,
              datasets: [
                {
                  label: "RD$",
                  data: [
                    structure.income,
                    structure.maintApts,
                    structure.maintAreas,
                    structure.net,
                  ],
                  backgroundColor: [c.green, c.gold, c.red, c.green],
                  borderRadius: 8,
                },
              ],
            },
            options: {
              ...common,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: c.muted }, grid: { display: false } },
                y: {
                  ticks: {
                    color: c.muted,
                    callback: (v) => `${Math.round(v / 1000)}k`,
                  },
                  grid: { color: c.grid },
                },
              },
            },
          }),
        );
      }
    }

    if (opts.chartKind === "dual") {
      const trend = document.getElementById("chart-main");
      const bars = document.getElementById("chart-secondary");
      if (trend) {
        charts.push(
          new Chart(resetChart(trend), {
            type: "line",
            data: {
              labels: MONTHS.map((x) => x.slice(0, 3)),
              datasets: [
                {
                  label: "Ingresos",
                  data: MONTHLY.map((m) => m.income),
                  borderColor: c.green,
                  tension: 0.3,
                  pointRadius: 0,
                },
                {
                  label: "Mantenimiento",
                  data: MONTHLY.map((m) => m.maintTotal),
                  borderColor: c.red,
                  tension: 0.3,
                  pointRadius: 0,
                },
                {
                  label: "Neto",
                  data: MONTHLY.map((m) => m.net),
                  borderColor: c.gold,
                  tension: 0.3,
                  borderWidth: 3,
                },
              ],
            },
            options: {
              ...common,
              scales: {
                x: { ticks: { color: c.muted }, grid: { color: c.grid } },
                y: {
                  ticks: {
                    color: c.muted,
                    callback: (v) => `${Math.round(v / 1000)}k`,
                  },
                  grid: { color: c.grid },
                },
              },
            },
          }),
        );
      }
      if (bars) {
        const top = [...apts].sort((a, b) => b.net - a.net);
        charts.push(
          new Chart(resetChart(bars), {
            type: "bar",
            data: {
              labels: top.map((a) => a.apt),
              datasets: [
                {
                  label: "Neto por apto",
                  data: top.map((a) => a.net),
                  backgroundColor: top.map((a) =>
                    a.net >= 0 ? c.green : c.red,
                  ),
                  borderRadius: 6,
                },
              ],
            },
            options: {
              indexAxis: "y",
              ...common,
              plugins: { legend: { display: false } },
              scales: {
                x: {
                  ticks: {
                    color: c.muted,
                    callback: (v) => `${Math.round(v / 1000)}k`,
                  },
                  grid: { color: c.grid },
                },
                y: { ticks: { color: c.muted }, grid: { display: false } },
              },
            },
          }),
        );
      }
    }

    if (opts.chartKind === "area") {
      const canvas = document.getElementById("chart-main");
      if (!canvas) return;
      charts.push(
        new Chart(resetChart(canvas), {
          type: "line",
          data: {
            labels: MONTHS.map((x) => x.slice(0, 3)),
            datasets: [
              {
                label: "Ganancia neta",
                data: MONTHLY.map((m) => m.net),
                fill: true,
                borderColor: c.green,
                backgroundColor: (ctx) => {
                  const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 180);
                  g.addColorStop(0, c.green + "66");
                  g.addColorStop(1, c.green + "00");
                  return g;
                },
                tension: 0.4,
                pointRadius:
                  mode === "month"
                    ? MONTHLY.map((_, i) => (i === month ? 6 : 0))
                    : 2,
              },
            ],
          },
          options: {
            ...common,
            plugins: {
              legend: { display: false },
              title: {
                display: true,
                text:
                  mode === "year"
                    ? "Neto a lo largo del año"
                    : "Contexto anual (mes marcado)",
                color: c.ink,
              },
            },
            scales: {
              x: { ticks: { color: c.muted }, grid: { display: false } },
              y: {
                ticks: {
                  color: c.muted,
                  callback: (v) => `${Math.round(v / 1000)}k`,
                },
                grid: { color: c.grid },
              },
            },
          },
        }),
      );
    }

    if (opts.chartKind === "sparks") {
      const canvas = document.getElementById("chart-main");
      if (!canvas) return;
      charts.push(
        new Chart(resetChart(canvas), {
          type: "bar",
          data: {
            labels: MONTHS.map((x) => x.slice(0, 1)),
            datasets: [
              {
                data: MONTHLY.map((m) => m.net),
                backgroundColor: MONTHLY.map((_, i) =>
                  mode === "month" && i === month ? c.gold : c.green + "99",
                ),
                borderRadius: 4,
              },
            ],
          },
          options: {
            ...common,
            plugins: {
              legend: { display: false },
              title: {
                display: true,
                text: "Neto por mes · clic en Mes/Año arriba",
                color: c.ink,
              },
            },
            scales: {
              x: { ticks: { color: c.muted }, grid: { display: false } },
              y: { display: false },
            },
          },
        }),
      );
      const aptCanvas = document.getElementById("chart-secondary");
      if (aptCanvas) {
        charts.push(
          new Chart(resetChart(aptCanvas), {
            type: "doughnut",
            data: {
              labels: ["Legales", "Mant. aptos", "Neto aptos*"],
              datasets: [
                {
                  data: [
                    apts.reduce((s, a) => s + a.legal, 0),
                    apts.reduce((s, a) => s + a.maint, 0),
                    Math.max(
                      apts.reduce((s, a) => s + a.net, 0),
                      0,
                    ),
                  ],
                  backgroundColor: [c.red, c.gold, c.green],
                  borderWidth: 0,
                },
              ],
            },
            options: {
              ...common,
              cutout: "58%",
              plugins: {
                ...common.plugins,
                title: {
                  display: true,
                  text: "Mix a nivel apartamentos",
                  color: c.ink,
                },
              },
            },
          }),
        );
      }
    }
  }

  function paint() {
    const { title, structure, apts, formulaNote } = scopeData();
    const best = [...apts].sort((a, b) => b.net - a.net)[0];
    const worst = [...apts].sort((a, b) => a.net - b.net)[0];
    const dual = ["donut-line", "dual", "sparks"].includes(opts.chartKind);

    root.innerHTML = `
      <div class="page-head">
        <div>
          <span class="chip admin">Solo admin</span>
          <h1 class="font-brand">Ganancias</h1>
          <p class="muted" style="margin:4px 0 0">Bento · ${title}</p>
        </div>
      </div>
      ${periodControls({ mode, month, year })}
      <div class="bento">
        <div class="panel hero-net hero">
          <div class="chip">${mode === "year" ? "Año entero" : "Mes"}</div>
          <h2 class="font-brand" style="margin:14px 0 6px;font-size:1.45rem;color:#fff">Ganancia neta · estructura</h2>
          <div style="font-family:var(--font-brand);font-size:2.85rem;font-weight:700;line-height:1">${rd(structure.net)}</div>
          <p style="opacity:.8;margin:8px 0 0;font-size:.88rem">${formulaNote}</p>
          <div class="formula">
            <span>${rd(structure.income)}</span><span class="op">−</span>
            <span>${rd(structure.maintApts)}</span><span class="op">−</span>
            <span>${rd(structure.maintAreas)}</span><span class="op">=</span>
            <span>${rd(structure.net)}</span>
          </div>
          <div class="rows">
            <div><span>Ingresos</span><strong>${rd(structure.income)}</strong></div>
            <div><span>Mant. aptos</span><strong>−${rd(structure.maintApts)}</strong></div>
            <div><span>Mant. áreas</span><strong>−${rd(structure.maintAreas)}</strong></div>
            <div><span>Legales (ref. aptos)</span><strong>−${rd(structure.legal)}</strong></div>
          </div>
        </div>
        <div class="panel kpi-mini best">
          <span class="chip ok">Mejor apto</span>
          <h3 class="font-brand" style="margin:10px 0 0">${best.apt}</h3>
          <p class="muted" style="margin:0">${best.tenant}</p>
          <p class="pos" style="font-size:1.45rem;margin:8px 0 0">${rd(best.net)}</p>
          <p class="muted" style="margin:6px 0 0;font-size:.78rem">Ing. − legales − mant.</p>
        </div>
        <div class="panel kpi-mini worst">
          <span class="chip muted">Menor neto</span>
          <h3 class="font-brand" style="margin:10px 0 0">${worst.apt}</h3>
          <p class="muted" style="margin:0">${worst.tenant}</p>
          <p class="${worst.net >= 0 ? "pos" : "neg"}" style="font-size:1.45rem;margin:8px 0 0">${rd(worst.net)}</p>
          <p class="muted" style="margin:6px 0 0;font-size:.78rem">Ing. − legales − mant.</p>
        </div>
        <div class="panel chart chart-box">
          ${
            dual
              ? `<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:12px;min-height:210px">
                  <div style="position:relative;min-height:200px"><canvas id="chart-main"></canvas></div>
                  <div style="position:relative;min-height:200px"><canvas id="chart-secondary"></canvas></div>
                </div>`
              : `<div style="position:relative;height:220px"><canvas id="chart-main"></canvas></div>`
          }
        </div>
        <div class="panel table" style="padding:14px 16px">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:10px">
            <div>
              <h2 class="font-brand" style="margin:0;font-size:1.25rem">Apartamentos</h2>
              <p class="muted" style="margin:4px 0 0;font-size:.82rem">Ingreso − gastos legales − mant. del apto · ${title}</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Apto</th><th>Ingreso</th><th>Legales</th><th>Mant.</th><th>Neto</th>
                </tr>
              </thead>
              <tbody>
                ${apts
                  .map(
                    (a) => `<tr>
                  <td><strong>${a.apt}</strong> <span class="muted">${a.tenant}</span></td>
                  <td>${rd(a.income)}</td>
                  <td class="neg">${rd(a.legal)}</td>
                  <td class="neg">${rd(a.maint)}</td>
                  <td class="${a.net >= 0 ? "pos" : "neg"}">${rd(a.net)}</td>
                </tr>`,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    // wire period controls
    root.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        paint();
      });
    });
    const monthSelect = root.querySelector("#month-select");
    if (monthSelect) {
      monthSelect.addEventListener("change", () => {
        month = Number(monthSelect.value);
        paint();
      });
    }
    const yearSelect = root.querySelector("#year-select");
    if (yearSelect) {
      yearSelect.addEventListener("change", () => {
        year = Number(yearSelect.value);
        paint();
      });
    }

    requestAnimationFrame(() => paintCharts(structure, apts));
  }

  window.addEventListener("habitare-theme", () => paint());
  paint();
}
