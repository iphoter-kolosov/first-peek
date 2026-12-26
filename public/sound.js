// Each tone is [delay in seconds, frequency in Hz, duration in seconds, waveform].
export const recipes = {
  hit: [[0, 1100, 0.075, 'triangle']],
  friendlyHit: [[0, 230, 0.12, 'triangle'], [0.1, 145, 0.18, 'triangle']],
  early: [[0, 390, 0.055, 'triangle'], [0.075, 390, 0.055, 'triangle']],
  held: [[0, 620, 0.1, 'sine'], [0.065, 830, 0.14, 'sine']],
  finish: [[0, 520, 0.16, 'sine'], [0.1, 660, 0.16, 'sine'], [0.2, 780, 0.28, 'sine']],
};

export function createPlayer(AudioContext = globalThis.AudioContext) {
  let context;

  // Called directly by the Start button, before the countdown timer.
  function enable() {
    if (!AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Audio may be blocked by the browser. */ }
  }

  function play(type) {
    const tones = recipes[type];
    if (!tones || context?.state !== 'running') return;
    try {
      const now = context.currentTime;
      for (const [delay, hz, duration, wave] of tones) {
        const start = now + delay, end = start + duration;
        const osc = context.createOscillator();
        const volume = context.createGain();
        osc.type = wave;
        osc.frequency.value = hz;
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(0.12, start + 0.004);
        volume.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(volume).connect(context.destination);
        osc.start(start);
        osc.stop(end);
      }
    } catch { /* Keep the game running if audio fails mid-run. */ }
  }

  return { enable, play };
}
