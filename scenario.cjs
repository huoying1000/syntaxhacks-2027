#!/usr/bin/env node
"use strict";

// node project/scenario.cjs [midnight|blocked|--stdin] [--json]
// --stdin accepts a single schedule(show) input as JSON, with absolute
// minutes for start and stop. For example 00:40 next day is minute 1480.
const { readFileSync } = require("node:fs");
const { clock, alternatives } = require("./timing.js");

const { show: rehearsal } = require("./midnight.js");

function validate(show) {
  const minute = n => Number.isSafeInteger(n) && n >= 0;
  if (!show || !Array.isArray(show.cues) || !show.cues.length ||
      !minute(show.start) || !minute(show.stop) || show.stop <= show.start ||
      !minute(show.next) || show.next >= show.cues.length || !minute(show.delay)) {
    throw new Error("Use whole minutes, an absolute stop after start, and a zero-based next cue index.");
  }
  show.cues.forEach((cue, i) => {
    if (!cue || !minute(cue.length) || !minute(cue.min) || cue.min > cue.length ||
        (cue.locked !== undefined && typeof cue.locked !== "boolean") ||
        (cue.priority !== undefined && !Number.isFinite(cue.priority))) {
      throw new Error("Invalid cue " + (i + 1) + ". Check length, minimum, lock and numeric priority.");
    }
  });
}

function printShow(show, options) {
  const first = options[0].plan;
  console.log("\n" + (show.name || "Running order") + "   |   " + clock(show.start) +
    " to " + clock(show.stop) + "   |   Delay +" + show.delay + " min before #" + (show.next + 1));
  console.log("Uncut finish " + clock(first.uncut) + "   |   Maximum recovery " +
    first.available + " min   |   Earliest legal finish " + clock(first.uncut - first.available));
  console.log("Higher numbers retain time first in priority plans. +1d means the next day.");
  console.log("\nOption                  Finish       Minutes cut   Cues edited   Late");
  for (const {name,plan} of options) {
    const changed = plan.rows.filter(row => row.cut > 0).length;
    console.log(name.padEnd(24) + clock(plan.finish).padEnd(13) +
      String(plan.saved).padEnd(14) + String(changed).padEnd(14) + plan.late + " min");
  }
  for (const {name, reason, plan} of options) {
    const status = plan.late ? plan.late + " MIN LATE" : "ON TIME";
    console.log("\n" + name + "   |   " + clock(plan.finish) + "   |   " + status +
      "   |   Saved " + plan.saved + " min");
    console.log(reason);
    console.log(" #  Planned     Revised     End         Length    Constraint / decision");
    let planned = show.start;
    plan.rows.forEach((row, i) => {
      const length = row.length + "→" + row.duration;
      const constraint = i < show.next ? "Completed" : row.locked ? "Locked" :
        row.min === row.length ? "Fixed" : "Priority " + (row.priority ?? 0) + ", min " + row.min +
        (row.cut ? (row.duration === row.min ? ", at floor" : ", trimmed") : ", kept");
      console.log([
        String(i + 1).padStart(2, "0"), clock(planned).padEnd(10),
        clock(row.time).padEnd(10), clock(row.time + row.duration).padEnd(10),
        length.padEnd(8), constraint + " · " + (row.name || "Cue " + (i + 1))
      ].join("  "));
      planned += row.length;
    });
  }
}

function main(args) {
  const json = args.includes("--json");
  const modes = args.filter(arg => arg !== "--json");
  const mode = modes[0];
  if (modes.length > 1 || (mode && !["midnight", "blocked", "--stdin"].includes(mode))) {
    throw new Error("Usage: node project/scenario.cjs [midnight|blocked|--stdin] [--json]");
  }
  const shows = mode === "--stdin" ? [JSON.parse(readFileSync(0, "utf8"))] :
    mode ? [rehearsal(mode === "blocked")] : [rehearsal(false), rehearsal(true)];
  const results = shows.map(show => {
    validate(show);
    return alternatives(show);
  });
  if (json) console.log(JSON.stringify(mode ? results[0] : results, null, 2));
  else shows.forEach((show, i) => printShow(show, results[i]));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
