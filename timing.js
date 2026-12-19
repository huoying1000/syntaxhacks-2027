// All times are whole minutes from midnight on the start day.
(function (root) {
  function clock(value) {
    const two = n => String(n).padStart(2, "0");
    const days = Math.floor(value / 1440);
    return two(Math.floor(value / 60) % 24) + ":" + two(value % 60) + (days ? " +" + days + "d" : "");
  }

  function schedule(show) {
    const { cues, start, stop, next, delay } = show;
    const uncut = cues.reduce((sum, cue) => sum + cue.length, start + delay);
    const need = Math.max(0, uncut - stop);
    const room = cues.map((cue, i) => i < next || cue.locked ? 0 : cue.length - cue.min);
    const available = room.reduce((a, b) => a + b, 0);
    const saved = Math.min(need, available);
    // Largest remainders, with ties settled in program order.
    const divisor = available || 1;
    const cuts = room.map(n => Math.floor(n * saved / divisor));
    const order = room.map((n, i) => ({ i, remainder: n * saved % divisor }))
      .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
    const leftover = saved - cuts.reduce((a, b) => a + b, 0);
    for (const { i } of order.slice(0, leftover)) cuts[i]++;
    let cursor = start;
    const rows = cues.map((cue, i) => {
      if (i === next) cursor += delay;
      const time = cursor;
      const duration = cue.length - cuts[i];
      cursor += duration;
      return { ...cue, time, duration, cut: cuts[i] };
    });
    return { rows, available, saved, uncut, finish: cursor, late: Math.max(0, cursor - stop) };
  }

  const api = { clock, schedule };
  if (typeof module !== "undefined") module.exports = api;
  else root.Timing = api;
})(globalThis);
