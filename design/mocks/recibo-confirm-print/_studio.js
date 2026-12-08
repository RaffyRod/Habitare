/**
 * Shared fake Recibo studio chrome for confirm-print mocks.
 */
(function () {
  function mountStudio(root) {
    if (!root) return;
    root.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2>Datos del recibo</h2>
        <span class="pill">Mensualidad</span>
      </div>
      <div class="panel-body fake-form">
        <div class="fake-input">Frank Encarnacion Pérez · Apt 1A</div>
        <div class="row">
          <div class="fake-input">Diciembre 2026</div>
          <div class="fake-input">RD$ 10,000.00</div>
        </div>
        <div class="row">
          <div class="fake-input">Estado: sin confirmar</div>
          <div class="fake-input">Método: Transferencia</div>
        </div>
        <p class="mini" style="margin:0">
          El diálogo de confirmación debería estar visible. Si lo cerraste, pulsa <strong>Imprimir</strong>.
        </p>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Vista previa</h2></div>
      <div class="panel-body">
        <div class="preview-doc">
          <h4>RECIBO DE PAGO DE ALQUILER</h4>
          <p><strong>No.</strong> MR/A-1A/0062026 · Fecha: 08/12/2026</p>
          <p>Frank Encarnacion Pérez · Apt 1A</p>
          <p>Apartamento 1A, Calle Penetración No. 65</p>
          <p>Del 01/12/2026 al 31/12/2026 · Diciembre</p>
          <p><strong>TOTAL RECIBIDO</strong> RD$ 10,000.00</p>
        </div>
      </div>
    </section>`;
  }

  function autoOpen(selector) {
    const el = document.querySelector(selector);
    if (el) el.classList.remove("hidden");
  }

  window.HabitareMock = { mountStudio, autoOpen };

  document.addEventListener("DOMContentLoaded", () => {
    const root = document.querySelector("[data-studio]");
    if (root) mountStudio(root);
    const openSel = document.body.dataset.autoOpen;
    if (openSel) autoOpen(openSel);
  });
})();
