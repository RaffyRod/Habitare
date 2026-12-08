/** Shared mock rows + table render for Historial docs gallery. */

export const receipts = [
  {
    id: "r1",
    kind: "recibo",
    number: "REC-2026-0142",
    apt: "2B",
    tenant: "Karla Noely Mateo Herrera",
    type: "Alquiler",
    amount: "RD$ 12,500.00",
    status: "Pendiente",
    period: "Diciembre 2026",
  },
  {
    id: "r2",
    kind: "recibo",
    number: "REC-2026-0138",
    apt: "1A",
    tenant: "Frank Encarnacion Pérez",
    type: "Alquiler",
    amount: "RD$ 10,000.00",
    status: "Pagado",
    period: "Diciembre 2026",
  },
];

export const notifications = [
  {
    id: "n1",
    kind: "notif",
    number: "NTF-20261206-A1F3",
    apt: "2B",
    tenant: "Karla Noely Mateo Herrera",
    type: "Aumento",
    detail: "+10% · nuevo RD$ 13,750.00",
    status: "Emitida",
    period: "Diciembre 2026",
  },
  {
    id: "n2",
    kind: "notif",
    number: "NTF-20261120-9C22",
    apt: "3C",
    tenant: "Luis Alberto Rosario",
    type: "Desalojo",
    detail: "Petición formal",
    status: "Emitida",
    period: "Noviembre 2026",
  },
];

function statusChip(status) {
  if (status === "Pagado" || status === "Emitida") return "ok";
  if (status === "Pendiente") return "warn";
  return "muted";
}

/**
 * Renders historial table body into `host`.
 * @param {HTMLElement} host
 * @param {{ mode: 'recibos' | 'notificaciones' | 'todos' | Set<string> }} opts
 */
export function renderHistorial(host, opts) {
  let rows = [];
  if (opts.mode instanceof Set) {
    if (opts.mode.has("recibos")) rows = rows.concat(receipts);
    if (opts.mode.has("notificaciones")) rows = rows.concat(notifications);
  } else if (opts.mode === "recibos") {
    rows = receipts;
  } else if (opts.mode === "notificaciones") {
    rows = notifications;
  } else {
    rows = [...receipts, ...notifications];
  }

  const showKind =
    opts.mode === "todos" || (opts.mode instanceof Set && opts.mode.size > 1);
  const notifOnly =
    opts.mode === "notificaciones" ||
    (opts.mode instanceof Set &&
      opts.mode.has("notificaciones") &&
      !opts.mode.has("recibos"));

  const groups = new Map();
  for (const row of rows) {
    const list = groups.get(row.period) ?? [];
    list.push(row);
    groups.set(row.period, list);
  }

  const countLabel = (() => {
    const r = rows.filter((x) => x.kind === "recibo").length;
    const n = rows.filter((x) => x.kind === "notif").length;
    if (notifOnly) return `${n} notificaciones visibles`;
    if (
      opts.mode === "recibos" ||
      (opts.mode instanceof Set &&
        opts.mode.size === 1 &&
        opts.mode.has("recibos"))
    ) {
      return `${r} recibos visibles`;
    }
    return `${r} recibos · ${n} notificaciones`;
  })();

  let html = `<div class="meta-row"><span>${countLabel}</span><button type="button" class="btn btn-ghost btn-tiny">Limpiar</button></div>`;

  if (!rows.length) {
    html += `<div class="meta-row">No hay documentos guardados para este filtro</div>`;
    host.innerHTML = html;
    return;
  }

  for (const [period, list] of groups) {
    html += `<div class="group">${period}</div><div class="table-wrap"><table><thead><tr>`;
    html += `<th>Nº</th>`;
    if (showKind) html += `<th>Doc</th>`;
    html += `<th>Apt</th><th>Inquilino</th><th>Tipo</th>`;
    html +=
      notifOnly || (showKind && list.some((x) => x.kind === "notif"))
        ? `<th>Detalle / Monto</th>`
        : `<th>Monto</th>`;
    html += `<th>Estado</th><th>Acciones</th></tr></thead><tbody>`;

    for (const row of list) {
      const detail = row.kind === "recibo" ? row.amount : row.detail;
      html += `<tr>
        <td class="col-num"><strong>${row.number}</strong></td>
        ${showKind ? `<td><span class="chip ${row.kind === "recibo" ? "sky" : "warn"}">${row.kind === "recibo" ? "Recibo" : "Notif."}</span></td>` : ""}
        <td>${row.apt}</td>
        <td>${row.tenant}</td>
        <td>${row.type}</td>
        <td>${detail}</td>
        <td><span class="chip ${statusChip(row.status)}">${row.status}</span></td>
        <td class="col-actions"><div class="actions">
          <button type="button" class="btn btn-soft btn-tiny">Editar</button>
          <button type="button" class="btn btn-ghost btn-tiny">Ver</button>
          <button type="button" class="btn btn-ghost btn-tiny">PDF</button>
        </div></td>
      </tr>`;
    }
    html += `</tbody></table></div>`;
  }

  host.innerHTML = html;
}
