/**
 * Renders a sample kanban board into elements with [data-board].
 */
function cardHint(title, lines) {
  return `<div class="hint"><strong>${title}</strong>${lines
    .map((l) => `<small>${l}</small>`)
    .join("")}</div>`;
}

function railCard({
  key,
  title,
  desc,
  tag,
  tagClass,
  place,
  amount,
  avatar,
  avatarClass,
  by,
  when,
}) {
  return `
  <article class="card-item">
    <div class="card-key"><span class="dot"></span>${key}</div>
    <h4>${title}</h4>
    <p>${desc}</p>
    <div class="card-foot">
      <div class="card-labels">
        <span class="tag ${tagClass}">${tag}</span>
        <span class="card-meta">${place} · ${amount}</span>
      </div>
      <span class="avatar ${avatarClass || ""}" title="${by}">${avatar}</span>
    </div>
    ${cardHint(title, [
      desc,
      `Ubicación: ${place}`,
      `Costo: ${amount}`,
      `Creado por: ${by}`,
      `Fecha: ${when}`,
    ])}
  </article>`;
}

function railBoard() {
  return `
  <div class="board v-rail">
    <section class="col col-todo">
      <div class="col__head">
        <h3 class="col__title">Por hacer</h3>
        <span class="col__count">1</span>
        <button type="button" class="col__menu" aria-label="Más">⋯</button>
      </div>
      <div class="col__cards">
        ${railCard({
          key: "MNT-214",
          title: "Fuga en tubería baño apt 3B",
          desc: "Goteo constante bajo lavamanos",
          tag: "Plomería",
          tagClass: "gold",
          place: "Apto 3B",
          amount: "RD$ 4,500.00",
          avatar: "LP",
          avatarClass: "gold",
          by: "lperez",
          when: "7 dic 2026, 10:24 a. m.",
        })}
      </div>
      <button type="button" class="add-card">+ Añadir tarjeta</button>
    </section>

    <section class="col col-prog">
      <div class="col__head">
        <h3 class="col__title">En progreso</h3>
        <span class="col__count">1</span>
        <button type="button" class="col__menu" aria-label="Más">⋯</button>
      </div>
      <div class="col__cards">
        ${railCard({
          key: "MNT-198",
          title: "Tablero eléctrico pasillo B",
          desc: "Revisión de breakers y cableado",
          tag: "Electricidad",
          tagClass: "blue",
          place: "Área común",
          amount: "RD$ 8,200.00",
          avatar: "AD",
          avatarClass: "alt",
          by: "admin",
          when: "6 dic 2026, 04:12 p. m.",
        })}
      </div>
      <button type="button" class="add-card">+ Añadir tarjeta</button>
    </section>

    <section class="col col-done">
      <div class="col__head">
        <h3 class="col__title">Finalizado</h3>
        <span class="col__count">25</span>
        <button type="button" class="col__menu" aria-label="Más">⋯</button>
      </div>
      <div class="col__cards">
        ${railCard({
          key: "MNT-176",
          title: "Pintura muro lobby",
          desc: "Retoque zona recepción",
          tag: "General",
          tagClass: "green",
          place: "Lobby",
          amount: "RD$ 2,800.00",
          avatar: "MA",
          by: "maria",
          when: "5 dic 2026, 09:01 a. m.",
        })}
        ${railCard({
          key: "MNT-171",
          title: "Deep clean área piscina",
          desc: "Incluye filtros y borde",
          tag: "Limpieza",
          tagClass: "",
          place: "Piscina",
          amount: "RD$ 3,100.00",
          avatar: "JR",
          avatarClass: "alt",
          by: "jrosa",
          when: "4 dic 2026, 02:40 p. m.",
        })}
      </div>
      <div class="pager"><span>1–5 de 25</span><span>‹ 1/5 ›</span></div>
      <button type="button" class="add-card">+ Añadir tarjeta</button>
    </section>
  </div>`;
}

function simpleBoard(variant) {
  return `
  <div class="board ${variant}">
    <section class="col col-todo">
      <div class="col__head">
        <h3 class="col__title">Por hacer</h3>
        <span class="col__count">1</span>
      </div>
      <article class="card-item">
        <span class="tag">Plomería</span>
        <h4>Fuga en tubería baño apt 3B</h4>
        <p>Goteo constante bajo lavamanos</p>
        <div class="card-meta"><span>Apto 3B</span><span>RD$ 4,500.00</span></div>
        ${cardHint("Fuga en tubería baño apt 3B", [
          "Goteo constante bajo lavamanos",
          "Creado por: lperez",
          "Fecha: 7 dic 2026, 10:24 a. m.",
        ])}
      </article>
    </section>
    <section class="col col-prog">
      <div class="col__head">
        <h3 class="col__title">En progreso</h3>
        <span class="col__count">1</span>
      </div>
      <article class="card-item">
        <span class="tag">Electricidad</span>
        <h4>Tablero eléctrico pasillo B</h4>
        <p>Revisión de breakers y cableado</p>
        <div class="card-meta"><span>Área común</span><span>RD$ 8,200.00</span></div>
      </article>
    </section>
    <section class="col col-done">
      <div class="col__head">
        <h3 class="col__title">Finalizado</h3>
        <span class="col__count">25</span>
      </div>
      <article class="card-item">
        <span class="tag">General</span>
        <h4>Pintura muro lobby</h4>
        <p>Retoque zona recepción</p>
        <div class="card-meta"><span>Lobby</span><span>RD$ 2,800.00</span></div>
      </article>
      <article class="card-item">
        <span class="tag">Limpieza</span>
        <h4>Deep clean área piscina</h4>
        <p>Incluye filtros y borde</p>
        <div class="card-meta"><span>Piscina</span><span>RD$ 3,100.00</span></div>
      </article>
      <div class="pager"><span>1–5 de 25</span><span>‹ 1/5 ›</span></div>
    </section>
  </div>`;
}

function boardMarkup(variant) {
  if (variant === "v-rail") return railBoard();
  return simpleBoard(variant);
}

document.querySelectorAll("[data-board]").forEach((el) => {
  const variant = el.getAttribute("data-board") || "v-gradient";
  el.innerHTML = boardMarkup(variant);
});
