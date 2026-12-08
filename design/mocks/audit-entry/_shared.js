/** Shared chrome + audit rows for entry-point mocks. */

export const NAV = [
  ["▣", "Dashboard"],
  ["☰", "Inquilinos"],
  ["▤", "Contratos"],
  ["✎", "Recibo"],
  ["✉", "Notificaciones"],
  ["◷", "Historial"],
  ["⚒", "Inversión"],
  ["$", "Pagos"],
  ["⚙", "Config"],
];

export const AUDIT_ROWS = [
  {
    when: "Hoy · 00:54",
    who: "admin",
    action: "delete",
    entity: "legal_expense",
    summary: "Eliminó gasto legal «Carta de cobro» · Frank (1A) · RD$ 8500",
  },
  {
    when: "Hoy · 00:53",
    who: "admin",
    action: "create",
    entity: "legal_expense",
    summary:
      "Registró gasto legal «Acta de notificación» · Karla (4B) · Notario",
  },
  {
    when: "Ayer · 18:12",
    who: "mariel",
    action: "update",
    entity: "receipt",
    summary: "Editó recibo #R-2026-118 · monto RD$ 10,000 → RD$ 10,500",
  },
  {
    when: "Ayer · 16:40",
    who: "admin",
    action: "create",
    entity: "maintenance",
    summary: "Registró mantenimiento «Fuga baño 3B» · RD$ 4,500",
  },
  {
    when: "5 dic · 11:02",
    who: "admin",
    action: "deactivate",
    entity: "tenant",
    summary: "Dio de baja a Luis Rosario (3C) desde 2026-12-01",
  },
  {
    when: "4 dic · 09:18",
    who: "operator1",
    action: "login",
    entity: "user",
    summary: "Inicio de sesión en Habitare (escritorio)",
  },
];

export function navHtml({
  active = "Config",
  extra = null,
  crowded = false,
} = {}) {
  const items = [...NAV];
  if (extra) items.splice(items.length - 1, 0, extra);
  return items
    .map(([ico, label]) => {
      const on = label === active;
      const isExtra = extra && label === extra[1];
      const cls = [
        "nav-item",
        on ? "on" : "",
        crowded && isExtra ? "crowded" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<div class="${cls}"><span class="ico">${ico}</span>${label}</div>`;
    })
    .join("");
}

export function chromeOpen({
  menuOpen = false,
  highlightAudit = false,
  activeNav = "Config",
  extraNav = null,
  crowdedNav = false,
} = {}) {
  const menu = menuOpen
    ? `<div class="menu" role="menu">
        <a href="#">Mi perfil</a>
        <a href="#" class="sep admin-only ${highlightAudit ? "on" : ""}">
          <span class="ico">◷</span>
          <span>
            Historial de acciones
            <span class="item-desc">Solo admin · quién hizo qué</span>
          </span>
        </a>
        <button type="button" class="sep danger">Salir</button>
      </div>`
    : "";

  return `
  <div class="chrome-head">
    <div class="chrome-top">
      <div class="brand">
        <div class="brand-mark">H</div>
        <div>
          <strong>Habitare</strong>
          <span>Moreta Reyes</span>
        </div>
      </div>
      <div class="account">
        <div class="who"><strong>Mariel Moreta</strong></div>
        <button type="button" class="avatar" id="avatar" aria-expanded="${menuOpen}" aria-label="Cuenta · Administrador">MM</button>
        ${menu}
      </div>
    </div>
    <div class="nav-row">${navHtml({ active: activeNav, extra: extraNav, crowded: crowdedNav })}</div>
  </div>`;
}

export function auditPageHtml() {
  const rows = AUDIT_ROWS.map((r) => {
    const cls =
      r.action === "delete" || r.action === "deactivate"
        ? "delete"
        : r.action === "update"
          ? "update"
          : "create";
    return `<tr>
      <td class="muted" style="white-space:nowrap">${r.when}</td>
      <td class="who-cell">${r.who}</td>
      <td><span class="pill ${cls}">${r.action} · ${r.entity}</span></td>
      <td class="summary">${r.summary}</td>
    </tr>`;
  }).join("");

  return `
  <div class="page-head">
    <div>
      <div class="chip admin">Solo administrador</div>
      <h1 class="font-brand" style="margin:8px 0 4px">Historial de acciones</h1>
      <p class="muted" style="margin:0">Quién creó, editó o borró datos en Habitare</p>
    </div>
    <button type="button" class="btn btn-ghost btn-tiny">Exportar CSV</button>
  </div>
  <div class="stats">
    <div class="stat"><span>Hoy</span><b>12</b></div>
    <div class="stat"><span>Esta semana</span><b>47</b></div>
    <div class="stat"><span>Eliminaciones</span><b>3</b></div>
  </div>
  <div class="filters">
    <div class="field">
      <label>Buscar</label>
      <input placeholder="Usuario, detalle…" value="" />
    </div>
    <div class="field">
      <label>Acción</label>
      <select><option>Todas</option><option>create</option><option>update</option><option>delete</option></select>
    </div>
    <div class="field">
      <label>Entidad</label>
      <select><option>Todas</option><option>legal_expense</option><option>maintenance</option><option>receipt</option><option>tenant</option></select>
    </div>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Usuario</th>
          <th>Acción</th>
          <th>Detalle</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

export function wireTheme(btnId = "theme") {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    btn.textContent = next === "dark" ? "Tema: oscuro" : "Tema: claro";
  });
}
