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

  function summarizePlan(show, plan) {
    const upcoming = plan.rows.slice(show.next).map((cue, offset) => ({
      index: show.next + offset,
      no: number(show.next + offset),
      name: cue.name,
      owner: cue.owner,
      length: cue.length,
      min: cue.min,
      duration: cue.duration,
      cut: cue.cut,
      locked: Boolean(cue.locked),
      fixed: cue.min === cue.length,
      start: clock(cue.time),
      end: clock(cue.time + cue.duration)
    }));
    const kept = upcoming.filter(item => item.cut === 0);
    const affected = upcoming.filter(item => item.cut > 0);
    const rolesAffected = [...new Set(affected.map(item => item.owner))];
    return {upcoming, kept, affected, rolesAffected};
  }

  function sheet(show, role = null, overridePlan = null, planName = "") {
    const plan = overridePlan || schedule(show);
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
    const planTag = planName ? ` | ${planName}` : "";
    const lines = [title + " / Crew sheet", `${scope} | Plan ${id}${planTag}`,
      `Hard stop ${stop} | Finish ${finish} | ${verdict}`, delay, "", "REMAINING CUES"];
    for (const r of rows) {
      lines.push(`${r.no}  ${r.start} – ${r.end}  ${r.name} / ${r.owner}`,
        `    ${r.duration} min · ${r.status}`);
    }
    return {title, id, scope, roles, rows, verdict, finish, stop, delay, planName, text: lines.join("\n"), plan};
  }

  function updateNotice(show, plan, meta = {}) {
    const name = meta.name || "Revised plan";
    const reason = meta.reason || "";
    const summary = summarizePlan(show, plan);
    const data = sheet(show, null, plan, name);
    const finishLine = plan.late
      ? `Finish ${data.finish} (${plan.late} min late, hard stop ${data.stop}) · Saved ${plan.saved} min`
      : `Finish ${data.finish} (on time for ${data.stop} hard stop) · Saved ${plan.saved} min`;
    const keptText = summary.kept.length
      ? summary.kept.map(c => `${c.no} ${c.name} (${c.duration}m${c.fixed ? ", fixed" : c.locked ? ", locked" : ""})`).join(", ")
      : "None";
    const lines = [
      `${data.title} · Live update (${name} · Plan ${data.id})`,
      finishLine
    ];
    if (reason) lines.push(`Reason: ${reason}`);
    lines.push(`Kept full length: ${keptText}`);
    if (summary.affected.length) {
      lines.push(`Affected crew (${summary.rolesAffected.join(", ")}):`);
      for (const c of summary.affected) {
        lines.push(`- ${c.owner}: ${c.no} ${c.name} ${c.start} – ${c.end} (${c.duration}m, cut ${c.cut}m from ${c.length}m)`);
      }
    } else {
      lines.push("Affected crew: None (all remaining cues keep full length)");
    }
    return {
      id: data.id,
      name,
      reason,
      finish: data.finish,
      stop: data.stop,
      late: plan.late,
      saved: plan.saved,
      kept: summary.kept,
      affected: summary.affected,
      rolesAffected: summary.rolesAffected,
      text: lines.join("\n")
    };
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
  const api = {sheet, summarizePlan, updateNotice, compareLock, bestRelease};
  if (typeof module !== "undefined") module.exports = api;
  else root.Crew = api;
})(globalThis);
