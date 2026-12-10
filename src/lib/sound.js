/* Small, soft sounds made in the browser (no files). Off when the user turns
   sounds off in Settings → Theme and font. */
let enabled = true;
let ctx = null;
export const setSoundsEnabled = (v) => { enabled = v !== false; };

function play(notes, vol = 0.16) {
  if (!enabled || typeof window === "undefined") return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    for (const [f, t, d] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const s = ctx.currentTime + t;
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + d);
      o.start(s); o.stop(s + d + 0.05);
    }
  } catch { /* no audio */ }
}

export const sounds = {
  added: () => play([[880, 0, 0.18], [1318.5, 0.06, 0.3]], 0.1),
  closed: () => play([[523.25, 0, 0.5], [659.25, 0.12, 0.5], [783.99, 0.24, 0.9]]),
  badge: () => play([[880, 0, 0.25], [1174.66, 0.09, 0.5], [1567.98, 0.18, 0.7]]),
};
