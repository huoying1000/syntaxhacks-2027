// A plan code identifies the same schedule across role sheets and printouts.
// This is a short visual reference, not a security or authenticity check.
(function (root) {
  "use strict";
  const {clock, schedule} = typeof module !== "undefined" ? require("./timing") : root.Timing;
  const number = index => String(index + 1).padStart(2, "0");
  function code(data) {
    let hash = 2166136261;
    for (const char of JSON.stringify(data)) {
      hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0").toUpperCase();
  }

  function sheet(show, role = null) {
    const plan = schedule(show);
    const remaining = plan.rows.slice(show.next).map((cue, offset) => {
      const status = cue.min === cue.length ? "Fixed" : cue.locked ? "Locked" :
        cue.cut ? `Cut ${cue.cut} min from ${cue.length}` : "Unchanged";
      return {
        no: number(show.next + offset), name: cue.name, owner: cue.owner,
        start: clock(cue.time), end: clock(cue.time + cue.duration),
        duration: cue.duration, status
      };
    });
    const roles = [...new Set(remaining.map(row => row.owner))];
    if (role !== null && !roles.includes(role)) throw new RangeError("Unknown crew role");
    const rows = role === null ? remaining : remaining.filter(row => row.owner === role);
    const title = show.name + (show.demo ? " (demo)" : "");
    const id = code([title, show.next, show.stop, show.delay, plan.saved, remaining]);
    const scope = role === null ? "All roles" : "Role: " + role;
    const verdict = plan.late ? plan.late + " MIN LATE" : "ON TIME";
    const finish = clock(plan.finish), stop = clock(show.stop);
    const delay = `Delay +${show.delay} min before cue ${number(show.next)} | Recovered ${plan.saved} min`;
    const lines = [title + " / Crew sheet", `${scope} | Plan ${id}`,
      `Hard stop ${stop} | Finish ${finish} | ${verdict}`, delay, "", "REMAINING CUES"];
    for (const r of rows) {
      lines.push(`${r.no}  ${r.start} – ${r.end}  ${r.name} / ${r.owner}`,
        `    ${r.duration} min · ${r.status}`);
    }
    return {title, id, scope, roles, rows, verdict, finish, stop, delay, text: lines.join("\n"), plan};
  }

  // Change only one lock in the counterfactual. Other protections are binding.
  function compareLock(show, index) {
    const cue = show.cues[index];
    if (index < show.next || !cue || cue.length === cue.min) return null;
    const simulate = locked => schedule({
      ...show, cues: show.cues.map((r, i) => i === index ? {...r, locked} : r)
    });
    return {before: simulate(false), after: simulate(true)};
  }

  // Prefer the first single release that meets the deadline. Otherwise
  // show the largest improvement without promising a full recovery.
  function bestRelease(show, plan) {
    let best = null;
    for (let index = show.next; index < show.cues.length; index++) {
      if (!show.cues[index].locked) continue;
      const trial = compareLock(show,index);
      if (!trial) continue;
      const result = {index, finish:trial.before.finish, late:trial.before.late,
        saved:plan.finish - trial.before.finish};
      if (!result.late) return result;
      if (!best || result.saved > best.saved) best = result;
    }
    return best;
  }
  const api = {sheet, compareLock, bestRelease};
  if (typeof module !== "undefined") module.exports = api;
  else root.Crew = api;
})(globalThis);
