import {
  MONTHLY,
  MONTHS,
  aptsForMonth,
  aptsForYear,
  chartColors,
  demoBar,
  rd,
  wireTheme,
  yearTotals,
} from "./_shared.js";

/**
 * @param {{
 *   label: string,
 *   note: string,
 *   tableVariant?: "clean" | "pills" | "bars" | "dense" | "badge" | "ledger" | "band" | "lift",
 *   egresosLayout?: "none" | "duo" | "strip" | "kpi",
 * }} opts
 */
export function mount(opts) {
  const tableVariant = opts.tableVariant ?? "badge";
  const egresosLayout = opts.egresosLayout ?? "none";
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

  function scope() {
    if (mode === "year") {
      return {
        title: `Año ${year}`,
        structure: yearTotals(),
        apts: aptsForYear(),
        formulaLead: "Valores de los 12 meses",
        formula: "Ingresos − mant. aptos − áreas − legales",
      };
    }
    const s = MONTHLY[month];
    return {
      title: `${MONTHS[month]} ${year}`,
      structure: s,
      apts: aptsForMonth(month),
      formulaLead: "",
      formula: "Ingresos − mant. aptos − mant. áreas − legales",
    };
  }

  function periodBar() {
    return `
    <div class="period-bar" role="group" aria-label="Periodo">
      <div class="field">
        <label for="seg-month">Alcance</label>
        <div class="seg" role="tablist" aria-label="Alcance temporal">
          <button type="button" role="tab" id="seg-month" data-mode="month" class="${mode === "month" ? "on" : ""}" aria-selected="${mode === "month"}">Mes</button>
          <button type="button" role="tab" data-mode="year" class="${mode === "year" ? "on" : ""}" aria-selected="${mode === "year"}">Año entero</button>
        </div>
      </div>
      <div class="field">
        <label for="month-select">Mes</label>
        <select id="month-select" ${mode === "year" ? "disabled" : ""}>
          ${MONTHS.map((name, i) => `<option value="${i}" ${i === month ? "selected" : ""}>${name}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="year-select">Año</label>
        <select id="year-select">
          <option value="2026" ${year === 2026 ? "selected" : ""}>2026</option>
          <option value="2025">2025</option>
        </select>
      </div>
    </div>`;
  }

  function tableHtml(apts, title) {
    const maxAbs = Math.max(...apts.map((a) => Math.abs(a.net)), 1);

    if (tableVariant === "pills") {
      return `
      <div class="table-head">
        <div>
          <h2 class="font-brand" style="margin:0;font-size:1.3rem">Apartamentos</h2>
          <p class="muted" style="margin:4px 0 0;font-size:.84rem">Ingreso − legales − mant. del apto · ${title}</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Apto</th>
              <th class="num">Ingreso</th>
              <th class="num">Legales</th>
              <th class="num">Mant.</th>
              <th class="num">Neto</th>
            </tr>
          </thead>
          <tbody>
            ${apts
              .map(
                (a) => `<tr>
              <td><div class="apt-cell"><strong>${a.apt}</strong><span>${a.tenant}</span></div></td>
              <td class="num">${rd(a.income)}</td>
              <td class="num neg">${rd(a.legal)}</td>
              <td class="num neg">${rd(a.maint)}</td>
              <td class="num"><span class="pill-net ${a.net >= 0 ? "ok" : "bad"}">${rd(a.net)}</span></td>
            </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>`;
    }

    if (tableVariant === "bars") {
      return `
      <div class="table-head">
        <div>
          <h2 class="font-brand" style="margin:0;font-size:1.3rem">Apartamentos</h2>
          <p class="muted" style="margin:4px 0 0;font-size:.84rem">Ingreso − legales − mant. · ${title}</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Apto</th>
              <th class="num">Ingreso</th>
              <th class="num">Legales</th>
              <th class="num">Mant.</th>
              <th class="num">Neto</th>
              <th>Peso</th>
            </tr>
          </thead>
          <tbody>
            ${apts
              .map(
                (a) => `<tr>
              <td><div class="apt-cell"><strong>${a.apt}</strong><span>${a.tenant}</span></div></td>
              <td class="num">${rd(a.income)}</td>
              <td class="num neg">${a.legal ? rd(a.legal) : "—"}</td>
              <td class="num neg">${a.maint ? rd(a.maint) : "—"}</td>
              <td class="num ${a.net >= 0 ? "pos" : "neg"}">${rd(a.net)}</td>
              <td><div class="bar ${a.net < 0 ? "bad" : ""}"><i style="width:${(Math.abs(a.net) / maxAbs) * 100}%"></i></div></td>
            </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>`;
    }

    if (tableVariant === "dense") {
      return denseTable(apts, title, "dense");
    }

    if (tableVariant === "badge") {
      return denseTable(apts, title, "badge");
    }

    if (tableVariant === "ledger") {
      return denseTable(apts, title, "ledger");
    }

    if (tableVariant === "band") {
      return denseTable(apts, title, "band");
    }

    if (tableVariant === "lift") {
      return denseTable(apts, title, "lift");
    }

    function denseTable(aptsRows, periodTitle, skin) {
      const skinClass = skin === "dense" ? "skin-badge" : `skin-${skin}`;
      const blurb =
        skin === "ledger"
          ? `Libro · ${periodTitle}`
          : skin === "band"
            ? `Gastos agrupados · ${periodTitle}`
            : skin === "lift"
              ? `Filas elevadas · ${periodTitle}`
              : `Ingreso − legales − mant. · ${periodTitle}`;

      const usePill =
        skin === "badge" ||
        skin === "lift" ||
        skin === "dense" ||
        skin === "clean";
      const rows = aptsRows
        .map((a) => {
          const legal = a.legal
            ? `<td class="num neg"><span class="amt">${rd(a.legal)}</span></td>`
            : `<td class="num muted"><span class="amt">—</span></td>`;
          const maint = a.maint
            ? `<td class="num neg"><span class="amt">${rd(a.maint)}</span></td>`
            : `<td class="num muted"><span class="amt">—</span></td>`;
          const neto = usePill
            ? `<td class="num"><span class="pill-net ${a.net >= 0 ? "ok" : "bad"}">${rd(a.net)}</span></td>`
            : `<td class="num ${a.net >= 0 ? "pos" : "neg"}"><span class="amt">${rd(a.net)}</span></td>`;

          return `<tr>
            <td>
              <div class="apt-row">
                <span class="apt-badge" aria-hidden="true">${a.apt}</span>
                <div class="meta">
                  <strong>${a.tenant}</strong>
                  <span>Unidad ${a.apt}</span>
                </div>
              </div>
            </td>
            <td class="num"><span class="amt">${rd(a.income)}</span></td>
            ${legal}
            ${maint}
            ${neto}
            <td class="act"><button type="button" class="btn-ver">Ver</button></td>
          </tr>`;
        })
        .join("");

      return `
      <div class="${skinClass}">
        <div class="table-head">
          <div>
            <h2 class="font-brand" style="margin:0;font-size:1.3rem">Apartamentos</h2>
            <p class="muted" style="margin:4px 0 0;font-size:.84rem">${blurb}</p>
          </div>
          <button type="button" class="btn-ghost">Exportar</button>
        </div>
        <div class="table-wrap">
          <table class="apt-table">
            <colgroup>
              <col style="width:32%" />
              <col style="width:15%" />
              <col style="width:15%" />
              <col style="width:13%" />
              <col style="width:17%" />
              <col style="width:8%" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Apto</th>
                <th scope="col" class="num">Ingreso</th>
                <th scope="col" class="num">Legales</th>
                <th scope="col" class="num">Mant.</th>
                <th scope="col" class="num">Neto</th>
                <th scope="col" class="act"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
    }

    // clean (default)
    return `
    <div class="table-head">
      <div>
        <h2 class="font-brand" style="margin:0;font-size:1.3rem">Apartamentos</h2>
        <p class="muted" style="margin:4px 0 0;font-size:.84rem">Ingreso − gastos legales − mant. del apto · ${title}</p>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Apto</th>
            <th class="num">Ingreso</th>
            <th class="num">Legales</th>
            <th class="num">Mant.</th>
            <th class="num">Neto</th>
          </tr>
        </thead>
        <tbody>
          ${apts
            .map(
              (a) => `<tr>
            <td><div class="apt-cell"><strong>${a.apt}</strong><span>${a.tenant}</span></div></td>
            <td class="num">${rd(a.income)}</td>
            <td class="num ${a.legal ? "neg" : "muted"}">${a.legal ? rd(a.legal) : "—"}</td>
            <td class="num ${a.maint ? "neg" : "muted"}">${a.maint ? rd(a.maint) : "—"}</td>
            <td class="num ${a.net >= 0 ? "pos" : "neg"}">${rd(a.net)}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>`;
  }

  function paintCharts(structure, monthIdx) {
    destroyCharts();
    const c = chartColors();
    const donut = document.getElementById("chart-main");
    const line = document.getElementById("chart-secondary");
    if (donut) {
      const existing = window.Chart.getChart(donut);
      if (existing) existing.destroy();
      charts.push(
        new Chart(donut, {
          type: "doughnut",
          data: {
            labels: ["Neto", "Mant. aptos", "Mant. áreas", "Legales"],
            datasets: [
              {
                data: [
                  Math.max(structure.net, 0),
                  structure.maintApts,
                  structure.maintAreas,
                  structure.legal,
                ],
                backgroundColor: [c.green, c.gold, c.red, c.legal],
                borderWidth: 0,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "62%",
            plugins: {
              legend: { labels: { color: c.ink, boxWidth: 12 } },
              title: {
                display: true,
                text: "Composición del periodo",
                color: c.ink,
                font: { size: 13, weight: "700" },
              },
            },
          },
        }),
      );
    }
    if (line) {
      const existing = window.Chart.getChart(line);
      if (existing) existing.destroy();
      charts.push(
        new Chart(line, {
          type: "line",
          data: {
            labels: MONTHS.map((x) => x.slice(0, 3)),
            datasets: [
              {
                label: "Neto mensuales",
                data: MONTHLY.map((m) => m.net),
                borderColor: c.green,
                backgroundColor: c.green + "40",
                pointBackgroundColor: c.green,
                pointBorderColor: c.green,
                pointRadius: 3,
                pointHoverRadius: 5,
                fill: true,
                tension: 0.35,
                pointRadius: MONTHLY.map((_, i) =>
                  mode === "month" && i === monthIdx ? 5 : 2,
                ),
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: c.ink, boxWidth: 12 } } },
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

  function paint() {
    const { title, structure, apts, formula, formulaLead } = scope();
    const best = [...apts].sort((a, b) => b.net - a.net)[0];
    const worst = [...apts].sort((a, b) => a.net - b.net)[0];
    const egresos =
      structure.maintApts + structure.maintAreas + structure.legal;
    const periodChip = mode === "year" ? "Año entero" : "Mes";
    const formulaHtml = formulaLead
      ? `<p class="hero-sub hero-sub--stack">
          <span class="hero-sub__lead">${formulaLead}</span>
          <span class="hero-sub__formula">${formula}</span>
        </p>`
      : `<p class="hero-sub">${formula}</p>`;

    const strip =
      egresosLayout === "strip"
        ? `<div class="kpi-strip panel">
            <div class="kpi-strip__item">
              <span class="muted">Ingresos</span>
              <strong class="pos">${rd(structure.income)}</strong>
            </div>
            <div class="kpi-strip__item">
              <span class="muted">Egresos</span>
              <strong class="neg">${rd(egresos)}</strong>
            </div>
            <div class="kpi-strip__item">
              <span class="muted">Neto</span>
              <strong class="${structure.net >= 0 ? "pos" : "neg"}">${rd(structure.net)}</strong>
            </div>
          </div>`
        : "";

    const heroBlock =
      egresosLayout === "duo"
        ? `<div class="hero-duo">
            <div class="panel hero-net">
              <div class="chip">${periodChip}</div>
              <h2 class="font-brand hero-title">Ganancia neta</h2>
              <div class="hero-amount">${rd(structure.net)}</div>
              ${formulaHtml}
            </div>
            <div class="panel hero-out">
              <div class="chip chip-loss">Egresos</div>
              <h2 class="font-brand hero-title">Total egresos</h2>
              <div class="hero-amount">${rd(egresos)}</div>
              <p class="hero-sub hero-sub--stack">
                <span class="hero-sub__lead">${mode === "year" ? "Valores de los 12 meses" : "Del periodo"}</span>
                <span class="hero-sub__formula">Mant. aptos + áreas + legales</span>
              </p>
              <div class="rows rows-out">
                <div><span>Mant. aptos</span><strong>${rd(structure.maintApts)}</strong></div>
                <div><span>Mant. áreas</span><strong>${rd(structure.maintAreas)}</strong></div>
                <div><span>Legales</span><strong>${rd(structure.legal)}</strong></div>
              </div>
            </div>
          </div>`
        : `<div class="panel hero-net hero">
            <div class="chip">${periodChip}</div>
            <h2 class="font-brand" style="margin:14px 0 6px;font-size:1.45rem;color:#fff">Ganancia neta · estructura</h2>
            <div style="font-family:var(--font-brand);font-size:2.85rem;font-weight:700;line-height:1">${rd(structure.net)}</div>
            ${formulaHtml}
            <div class="formula">
              <span>${rd(structure.income)}</span><span class="op">−</span>
              <span>${rd(egresos)}</span><span class="op">=</span>
              <span>${rd(structure.net)}</span>
            </div>
            <div class="rows">
              <div><span>Ingresos</span><strong>${rd(structure.income)}</strong></div>
              <div class="row-egresos"><span>Egresos (total)</span><strong>−${rd(egresos)}</strong></div>
              <div><span>Mant. aptos</span><strong>−${rd(structure.maintApts)}</strong></div>
              <div><span>Mant. áreas</span><strong>−${rd(structure.maintAreas)}</strong></div>
              <div><span>Legales</span><strong>−${rd(structure.legal)}</strong></div>
            </div>
          </div>`;

    const sideKpis =
      egresosLayout === "kpi"
        ? `<div class="panel kpi-mini best">
            <span class="chip ok">Mejor apto</span>
            <h3 class="font-brand">${best.apt}</h3>
            <p class="muted" style="margin:0">${best.tenant}</p>
            <p class="pos" style="font-size:1.45rem;margin:8px 0 0">${rd(best.net)}</p>
          </div>
          <div class="panel kpi-mini kpi-egresos">
            <span class="chip chip-loss">Egresos</span>
            <h3 class="font-brand" style="font-size:1.15rem">Total del periodo</h3>
            <p class="neg" style="font-size:1.7rem;margin:10px 0 0;font-weight:800">${rd(egresos)}</p>
            <p class="muted" style="margin:6px 0 0;font-size:.8rem">Mant. + legales</p>
          </div>
          <div class="panel kpi-mini worst">
            <span class="chip muted">Menor neto</span>
            <h3 class="font-brand">${worst.apt}</h3>
            <p class="muted" style="margin:0">${worst.tenant}</p>
            <p class="${worst.net >= 0 ? "pos" : "neg"}" style="font-size:1.45rem;margin:8px 0 0">${rd(worst.net)}</p>
          </div>`
        : egresosLayout === "duo"
          ? `<div class="panel kpi-mini best">
              <span class="chip ok">Mejor apto</span>
              <h3 class="font-brand">${best.apt}</h3>
              <p class="muted" style="margin:0">${best.tenant}</p>
              <p class="pos" style="font-size:1.45rem;margin:8px 0 0">${rd(best.net)}</p>
            </div>
            <div class="panel kpi-mini worst">
              <span class="chip muted">Menor neto</span>
              <h3 class="font-brand">${worst.apt}</h3>
              <p class="muted" style="margin:0">${worst.tenant}</p>
              <p class="${worst.net >= 0 ? "pos" : "neg"}" style="font-size:1.45rem;margin:8px 0 0">${rd(worst.net)}</p>
            </div>`
          : `<div class="panel kpi-mini best">
              <span class="chip ok">Mejor apto</span>
              <h3 class="font-brand">${best.apt}</h3>
              <p class="muted" style="margin:0">${best.tenant}</p>
              <p class="pos" style="font-size:1.45rem;margin:8px 0 0">${rd(best.net)}</p>
            </div>
            <div class="panel kpi-mini worst">
              <span class="chip muted">Menor neto</span>
              <h3 class="font-brand">${worst.apt}</h3>
              <p class="muted" style="margin:0">${worst.tenant}</p>
              <p class="${worst.net >= 0 ? "pos" : "neg"}" style="font-size:1.45rem;margin:8px 0 0">${rd(worst.net)}</p>
            </div>`;

    const bentoClass =
      egresosLayout === "duo"
        ? "bento bento-duo"
        : egresosLayout === "kpi"
          ? "bento bento-kpi3"
          : egresosLayout === "strip"
            ? "bento bento-strip"
            : "bento";

    root.innerHTML = `
      <div class="page-head">
        <div>
          <span class="chip admin">Solo admin</span>
          <h1 class="font-brand">Ganancias</h1>
          <p class="muted" style="margin:4px 0 0">Bento · ${title}</p>
        </div>
      </div>
      ${periodBar()}
      ${strip}
      <div class="${bentoClass}">
        ${
          egresosLayout === "duo"
            ? `<div class="hero">${heroBlock}</div>`
            : heroBlock
        }
        ${sideKpis}
        <div class="panel chart chart-box">
          <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:12px;min-height:210px">
            <div style="position:relative;min-height:200px"><canvas id="chart-main"></canvas></div>
            <div style="position:relative;min-height:200px"><canvas id="chart-secondary"></canvas></div>
          </div>
        </div>
        <div class="panel table table-panel">
          ${tableHtml(apts, title)}
        </div>
      </div>`;

    root.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        paint();
      });
    });
    const monthSelect = root.querySelector("#month-select");
    monthSelect?.addEventListener("change", () => {
      month = Number(monthSelect.value);
      paint();
    });
    const yearSelect = root.querySelector("#year-select");
    yearSelect?.addEventListener("change", () => {
      year = Number(yearSelect.value);
      paint();
    });

    requestAnimationFrame(() => paintCharts(structure, month));
  }

  window.addEventListener("habitare-theme", () => paint());
  paint();
}
