/** Shared dashboard chrome markup helpers (injected into proposal pages). */

export function dashboardBody(centerHtml) {
  return `
    <div class="page-head">
      <div class="page-head__left">
        <h1 class="font-brand">Dashboard</h1>
        <p class="page-head__meta" data-month-meta>Diciembre 2026 · Semana 1 · Hola, Mariel Moreta</p>
      </div>
      <div class="page-head__center">
        ${centerHtml}
      </div>
      <div class="page-head__actions">
        <button type="button" class="btn btn-ghost">Ver historial</button>
        <button type="button" class="btn btn-primary">Generar recibo</button>
      </div>
    </div>

    <section class="money-row">
      <article class="card-cobrado">
        <div class="card__label">Cobrado (mes)</div>
        <div class="card__value" data-kpi-collected>RD$ 0.00</div>
        <div class="card__hint" data-kpi-collected-hint>Pagado + abonos parciales · diciembre de 2026</div>
        <button type="button" class="card__cta">Ver Ganancias →</button>
      </article>
      <article class="card-pending">
        <div class="card__label">Falta por cobrar</div>
        <div class="card__value" data-kpi-pending>RD$ 217,000.00</div>
        <div class="card__hint" data-kpi-pending-hint>Alquiler esperado de activos – cobrado del mes · diciembre de 2026</div>
      </article>
    </section>

    <section class="mini-row">
      <article class="mini">
        <div class="mini__label">Inquilinos activos</div>
        <div class="mini__value">24</div>
      </article>
      <article class="mini">
        <div class="mini__label">Recibos este mes</div>
        <div class="mini__value" data-kpi-receipts>0</div>
      </article>
      <article class="mini">
        <div class="mini__label">Contratos por vencer</div>
        <div class="mini__value">3</div>
      </article>
    </section>
  `;
}
