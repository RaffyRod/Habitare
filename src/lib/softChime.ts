/**
 * Soft Habitare chime (Web Audio) — light triad, no asset file.
 */
export function playSoftChime(volume = 0.06): void {
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return;

  const ctx = new Ctx();
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(ctx.destination);

  const freqs = [523.25, 659.25, 783.99];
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

  window.setTimeout(() => {
    void ctx.close();
  }, 900);
}
