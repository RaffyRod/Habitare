/** SVG icons for apt status badges. */

export const ICO = {
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.6l2.7 6.1 6.6.6-5 4.4 1.5 6.5L12 16.8 6.2 20.2l1.5-6.5-5-4.4 6.6-.6L12 2.6z"/></svg>`,
  bomb: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.2 3.1c.3-.4.9-.5 1.3-.2l1.2.9c.4.3.5.9.2 1.3l-.5.7c.9.4 1.7 1 2.3 1.8l.8-.3c.5-.2 1 .1 1.2.6l.4 1.3c.2.5-.1 1-.6 1.2l-.9.3c.1.5.1 1 .1 1.5 0 4.1-3.3 7.4-7.4 7.4S5 16.4 5 12.3 8.3 4.9 12.4 4.9c.7 0 1.4.1 2 .3l-.2-.7zm-1.8 6.2c-2.3 0-4.1 1.9-4.1 4.1s1.9 4.1 4.1 4.1 4.1-1.9 4.1-4.1-1.8-4.1-4.1-4.1z"/><circle fill="currentColor" cx="18.2" cy="4.2" r="1.1"/></svg>`,
  pct: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.5 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zm9 10a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zM17.7 5.3l1.4 1.4L6.7 18.7 5.3 17.3 17.7 5.3z"/></svg>`,
};

export function aptBadge(apt, status, variant = "corner") {
  const icon =
    status === "ok" ? ICO.star : status === "partial" ? ICO.pct : ICO.bomb;
  const tone =
    status === "ok"
      ? "apt-s--ok"
      : status === "partial"
        ? variant.includes("deep")
          ? "apt-s--partial apt-s--partial-deep"
          : "apt-s--partial"
        : "apt-s--pending";

  let shape = "";
  if (variant === "burst" || variant === "burst-deep") shape = " apt-s--burst";
  if (variant === "inline" || variant === "inline-deep")
    shape = " apt-s--inline";

  return `<span class="apt-s ${tone}${shape}" title="${status}">
    <span class="apt-s__ico">${icon}</span>
    <span>${apt}</span>
  </span>`;
}
