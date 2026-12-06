(function initTheme() {
  const params = new URLSearchParams(window.location.search);
  const stored = localStorage.getItem("habitare-theme");

  // Preferencia del admin (localStorage) manda. Default: light.
  // La URL solo se usa si aún no hay preferencia guardada.
  const fromQuery = params.get("theme");
  const theme =
    stored === "dark" || stored === "light"
      ? stored
      : fromQuery === "dark" || fromQuery === "light"
        ? fromQuery
        : "light";

  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("habitare-theme", theme);

  function syncUrl(next) {
    const url = new URL(window.location.href);
    if (url.searchParams.get("theme") === next) return;
    url.searchParams.set("theme", next);
    const qs = url.searchParams.toString();
    history.replaceState({}, "", url.pathname + (qs ? `?${qs}` : ""));
  }

  /**
   * Keep app links on the active theme. Overwrites stale ?theme= values.
   * Hub catalog cards can opt out with data-lock-theme.
   */
  function syncLinks(current) {
    document.querySelectorAll("a[href]").forEach((anchor) => {
      if (anchor.hasAttribute("data-lock-theme")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("#")) return;
      try {
        const url = new URL(href, window.location.origin);
        // Only touch in-app navigations
        if (!url.pathname || url.origin !== window.location.origin) return;
        url.searchParams.set("theme", current);
        const path = url.pathname.replace(/\.html$/, "");
        const qs = url.searchParams.toString();
        anchor.setAttribute("href", path + (qs ? `?${qs}` : ""));
      } catch (_) {
        /* ignore invalid hrefs in mocks */
      }
    });
  }

  function apply(next) {
    const themeNext = next === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", themeNext);
    localStorage.setItem("habitare-theme", themeNext);
    syncUrl(themeNext);
    syncLinks(themeNext);
    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-theme-btn") === themeNext);
    });
    const pref = document.getElementById("theme-pref");
    if (pref) pref.value = themeNext;
  }

  function bindConfigControls() {
    document.querySelectorAll("[data-theme-btn]").forEach((btn) => {
      btn.addEventListener("click", () => apply(btn.getAttribute("data-theme-btn")));
    });
    const pref = document.getElementById("theme-pref");
    if (pref) {
      pref.value = theme;
      pref.addEventListener("change", () => apply(pref.value));
    }
  }

  /** Hub Light/Dark cards: choosing one stores that preference before navigation. */
  function bindLockedThemeLinks() {
    document.querySelectorAll("a[data-lock-theme]").forEach((anchor) => {
      anchor.addEventListener("click", () => {
        try {
          const url = new URL(anchor.href, window.location.origin);
          const locked = url.searchParams.get("theme");
          if (locked === "dark" || locked === "light") {
            localStorage.setItem("habitare-theme", locked);
          }
        } catch (_) {
          /* ignore */
        }
      });
    });
  }

  function boot() {
    document.querySelectorAll("body > .theme-toggle").forEach((el) => el.remove());
    bindConfigControls();
    bindLockedThemeLinks();
    apply(theme);
  }

  window.HabitareTheme = { apply };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
