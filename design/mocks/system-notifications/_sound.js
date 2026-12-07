/**
 * Soft Habitare chime (Web Audio) — light, short, no external file.
 */
export function playSoftChime(volume = 0.07) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(ctx.destination);

  const freqs = [523.25, 659.25, 783.99]; // C5 E5 G5 — soft triad
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      0.35 / (i + 1),
      now + 0.03 + i * 0.04,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45 + i * 0.05);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now + i * 0.035);
    osc.stop(now + 0.65);
  });

  window.setTimeout(() => ctx.close().catch(() => {}), 900);
}

/**
 * Wire demo buttons: [data-play-chime] and auto-play once on first gesture if [data-auto-chime].
 */
export function wireChimeControls(root = document) {
  root.querySelectorAll("[data-play-chime]").forEach((el) => {
    el.addEventListener("click", () => playSoftChime());
  });
  const auto = root.querySelector("[data-auto-chime]");
  if (!auto) return;
  const once = () => {
    playSoftChime(0.06);
    window.removeEventListener("pointerdown", once);
  };
  window.addEventListener("pointerdown", once, { once: true });
}
