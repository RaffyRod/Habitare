/** Shared mock data for Inversión tabs gallery. */

export const legalRows = [
  {
    id: "l1",
    tenant: "Karla Noely Mateo Herrera",
    apt: "2B",
    type: "Abogado",
    detail: "Carta de cobro + seguimiento",
    amount: "RD$ 8,500.00",
    status: "En proceso",
    date: "28 nov 2026",
  },
  {
    id: "l2",
    tenant: "Frank Encarnacion Pérez",
    apt: "1A",
    type: "Notario",
    detail: "Acta de notificación",
    amount: "RD$ 3,200.00",
    status: "Pagado",
    date: "12 nov 2026",
  },
  {
    id: "l3",
    tenant: "Luis Alberto Rosario",
    apt: "3C",
    type: "Demanda",
    detail: "Gastos de instancia inicial",
    amount: "RD$ 15,000.00",
    status: "Abierto",
    date: "5 dic 2026",
  },
];

export function statusChip(status) {
  if (status === "Pagado" || status === "Cerrado") return "ok";
  if (status === "Abierto") return "warn";
  return "legal";
}

export function renderLegalList(host, { withComposer = true } = {}) {
  const rows = legalRows
    .map(
      (r) => `<article class="legal-row">
        <div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px">
            <span class="tenant-pill">${r.tenant} · ${r.apt}</span>
            <span class="chip legal">${r.type}</span>
            <span class="chip ${statusChip(r.status)}">${r.status}</span>
          </div>
          <h3 class="font-brand">${r.detail}</h3>
          <p>${r.date}</p>
        </div>
        <div style="text-align:right;display:grid;gap:8px;justify-items:end">
          <div class="legal-amt">${r.amount}</div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn btn-ghost btn-tiny">Editar</button>
            <button type="button" class="btn btn-soft btn-tiny">Ver</button>
          </div>
        </div>
      </article>`,
    )
    .join("");

  const composer = withComposer
    ? `<div class="composer">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:end;flex-wrap:wrap">
          <div>
            <div class="chip legal">Nuevo gasto legal</div>
            <h3 class="font-brand" style="margin:6px 0 0;font-size:1.25rem">Registrar por inquilino</h3>
          </div>
          <button type="button" class="btn btn-legal">Guardar gasto</button>
        </div>
        <div class="composer-grid">
          <div class="field">
            <label>Inquilino</label>
            <select>
              <option>Karla Noely Mateo Herrera · 2B</option>
              <option>Frank Encarnacion Pérez · 1A</option>
              <option>Luis Alberto Rosario · 3C</option>
            </select>
          </div>
          <div class="field">
            <label>Tipo</label>
            <select>
              <option>Abogado</option>
              <option>Notario</option>
              <option>Demanda</option>
              <option>Traslado / alguacil</option>
              <option>Otro</option>
            </select>
          </div>
          <div class="field">
            <label>Monto (RD$)</label>
            <input value="8500" />
          </div>
          <div class="field">
            <label>Fecha</label>
            <input type="date" value="2026-12-07" />
          </div>
          <div class="field">
            <label>Estado</label>
            <select>
              <option>Abierto</option>
              <option selected>En proceso</option>
              <option>Pagado</option>
              <option>Cerrado</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Detalle</label>
          <textarea rows="2" placeholder="Qué se pagó / para qué…">Carta de cobro + seguimiento</textarea>
        </div>
      </div>`
    : "";

  host.innerHTML = `
    <div class="stats">
      <div class="stat"><span>Este mes</span><b>RD$ 26,700</b></div>
      <div class="stat"><span>Casos abiertos</span><b>2</b></div>
      <div class="stat"><span>Inquilinos</span><b>3</b></div>
    </div>
    <div class="legal-list">${rows}</div>
    ${composer}
  `;
}

export function renderMaintPlaceholder(host) {
  host.innerHTML = `
    <div style="padding:28px 18px;text-align:center">
      <div class="chip ok">Vista actual</div>
      <h2 class="font-brand" style="margin:10px 0 6px;font-size:1.6rem">Mantenimientos</h2>
      <p class="muted" style="max-width:420px;margin:0 auto">
        Aquí queda el tablero / registro que ya tienes. Este mock solo ilustra el cambio de pestaña.
      </p>
      <div style="margin:18px auto 0;max-width:520px;height:160px;border-radius:16px;border:1px dashed var(--line);background:color-mix(in srgb, var(--green-100) 45%, transparent)"></div>
    </div>
  `;
}
