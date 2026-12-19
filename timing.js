// All times are whole minutes from midnight on the start day.
(function (root) {
  function clock(value) {
    const two = n => String(n).padStart(2, "0");
    const days = Math.floor(value / 1440);
    return two(Math.floor(value / 60) % 24) + ":" + two(value % 60) + (days ? " +" + days + "d" : "");
  }

  function budget(show) {
    const { cues, start, stop, next, delay } = show;
    const uncut = cues.reduce((sum, cue) => sum + cue.length, start + delay);
    const need = Math.max(0, uncut - stop);
    const room = cues.map((cue, i) => i < next || cue.locked ? 0 : cue.length - cue.min);
    const available = room.reduce((a, b) => a + b, 0);
    return { room, uncut, need, available, target: Math.min(need, available) };
  }

  function proportional(room, saved) {
    // Largest remainders, with ties settled in program order.
    const divisor = room.reduce((a, b) => a + b, 0) || 1;
    const cuts = room.map(n => Math.floor(n * saved / divisor));
    const order = room.map((n, i) => ({ i, remainder: n * saved % divisor }))
      .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
    const leftover = saved - cuts.reduce((a, b) => a + b, 0);
    for (const { i } of order.slice(0, leftover)) cuts[i]++;
    return cuts;
  }

  function timeline({ cues, start, stop, next, delay }, { available, uncut }, cuts) {
    let cursor = start;
    const rows = cues.map((cue, i) => {
      if (i === next) cursor += delay;
      const time = cursor;
      const duration = cue.length - cuts[i];
      cursor += duration;
      return { ...cue, time, duration, cut: cuts[i] };
    });
    return { rows, available, saved: uncut - cursor, uncut, finish: cursor, late: Math.max(0, cursor - stop) };
  }

  function schedule(show) {
    const limits = budget(show);
    return timeline(show, limits, proportional(limits.room, limits.target));
  }

  // Consume lower ranks first. Within an equal rank, use the same fair
  // rounding as schedule(). At most one rank needs a partial allocation.
  function ranked(room, target, rank) {
    const tiers = new Map();
    const cuts = room.map(() => 0);
    room.forEach((n, i) => {
      if (!n) return;
      const key = rank(i);
      if (!tiers.has(key)) tiers.set(key, []);
      tiers.get(key).push(i);
    });
    for (const key of [...tiers.keys()].sort((a, b) => a - b)) {
      if (!target) break;
      const indices = tiers.get(key);
      const sizes = indices.map(i => room[i]);
      const total = sizes.reduce((a, b) => a + b, 0);
      const take = Math.min(total, target);
      const shares = take === total ? sizes : proportional(sizes, take);
      indices.forEach((i, j) => { cuts[i] = shares[j]; });
      target -= take;
    }
    return cuts;
  }

  // Optional numeric cue.priority: higher values protect more time.
  // It is a soft preference only. A lock always protects the full length.
  function alternatives(show) {
    const limits = budget(show);
    const { room, uncut, need, available, target } = limits;
    const options = [];
    const seen = new Set();
    function offer(name, rule, cuts) {
      const key = cuts.join(",");
      if (seen.has(key)) return;
      seen.add(key);
      const plan = timeline(show, limits, cuts);
      const changes = [];
      cuts.forEach((cut, i) => {
        if (cut) changes.push("#" + String(i + 1).padStart(2, "0") + " −" + cut);
      });
      const detail = changes.length ? " Cuts (min): " + changes.join(", ") + "." : "";
      options.push({ name, reason: rule + detail, plan });
    }

    const full = room.map(() => 0);
    if (!need) {
      offer("Keep full lengths", "The uncut show fits with " + (show.stop - uncut) + " min to spare.", full);
      return options;
    }

    // Even at every legal floor the finish cannot precede uncut - available.
    if (need > available) {
      offer("Earliest finish", "No on-time plan for " + clock(show.stop) + ". Need " + need + " min, but only " +
        available + " min can be cut. Earliest finish " + clock(uncut - available) +
        " (" + (need - available) + " min late).", room);
    } else {
      offer("Balanced", "Share the required " + need + " min in proportion to time above each minimum.",
        proportional(room, target));
    }

    const priority = i => Number.isFinite(show.cues[i].priority) ? show.cues[i].priority : 0;
    const ranks = new Set(room.flatMap((n, i) => n ? [priority(i)] : []));
    if (ranks.size > 1) {
      offer("Priority first", "Cut lower priorities first. Share cuts within a tied priority.",
        ranked(room, target, priority));
      // Offer the best finish that leaves the highest flexible tier intact,
      // even if that means explicitly accepting a later finish.
      const highest = Math.max(...ranks);
      const lower = room.map((n, i) => priority(i) === highest ? 0 : n);
      const capacity = lower.reduce((a, b) => a + b, 0);
      if (capacity < target) {
        offer("Keep top priority", "Keep the highest flexible priority at full length. Other cues can save " +
          capacity + " min, leaving " + (need - capacity) + " min late.", lower);
      }
    }
    if (target < available) {
      offer("Protect the opening", "Trim from the end to preserve earlier cues.", ranked(room, target, i => -i));
      offer("Protect the finale", "Trim from the start to preserve later cues.", ranked(room, target, i => i));
      // The k largest capacities bound the recovery possible with any k edits.
      const order = room.map((_, i) => i).sort((a, b) => room[b] - room[a] || a - b);
      const position = [];
      order.forEach((i, rank) => { position[i] = rank; });
      offer("Fewest changes", "Use the largest flexible slots first to edit as few cues as possible.",
        ranked(room, target, i => position[i]));
    }
    offer("Keep full lengths", "Preserve every duration and accept a finish " + need + " min late.", full);
    return options;
  }

  const api = { clock, schedule, alternatives };
  if (typeof module !== "undefined") module.exports = api;
  else root.Timing = api;
})(globalThis);
