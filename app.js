"use strict";
const { clock, schedule } = Timing;
const $ = id => document.getElementById(id);
const paths = {
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  edit: "M15 5l4 4M4 16L17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z",
  sheet: "M6 2h9l5 5v15H4V2zM14 2v6h6M8 12h8M8 16h6",
  timer: "M9 2h6M12 2v3M19 6l2-2M12 9v5l3 2M12 5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 1 1 0-17",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 6v6l4 2",
  flag: "M5 22V3h14l-3 5 3 5H5",
  minus: "M5 12h14", plus: "M5 12h14M12 5v14",
  arrow: "M3 12h17m-7-7 7 7-7 7", check: "M4 12l5 5L20 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  unlock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0M12 14v3",
  warn: "M12 3 2 21h20zM12 10v4m0 3v.1",
  close: "M5 5l14 14M5 19 19 5", down: "M5 9l7 7 7-7", up: "M5 15l7-7 7 7",
  download: "M12 3v12m-6-6 6 6 6-6M4 15v6h16v-6"
};
const icon = key => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
document.querySelectorAll("[data-icon]").forEach(el => el.outerHTML = icon(el.dataset.icon));
const esc = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const num = i => String(i + 1).padStart(2, "0");
const colors = ["#b4a3fc", "#80d9ec", "#ffcb80", "#a4b7ff", "#f9abc7", "#79dec3"];
const color = i => colors[i % colors.length];
const sample = () => ({
  name: "Campus Showcase", demo: true, start: 1080, stop: 1140, next: 2, delay: 8,
  cues: [
    ["Welcome", "Host", 5, 5], ["Opening set", "House band", 10, 10],
    ["Student films", "Projection", 15, 15], ["Artist Q&A", "Moderator", 12, 6],
    ["Audience game", "Host", 10, 6], ["Closing remarks", "Producer", 8, 6]
  ].map(([name, owner, length, min]) => ({ name, owner, length, min, locked: false }))
});
let show = sample();
const storeKey = "cutline-show-v1";
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(show));
    $("storage").textContent = "Saved in this browser";
  } catch { $("storage").textContent = "Session only · storage unavailable"; }
}
function drawChart(p) {
  const span = Math.max(p.uncut, show.stop) - show.start;
  const pct = n => (100 * n / span) + "%";
  function block(n, label, bg) {
    return `<div class="block ${bg ? "" : "striped"}" style="width:${pct(n)};background-color:${bg || "#ff946f"}"><span>${label}</span></div>`;
  }
  function track(revised) {
    return p.rows.map((cue, i) => {
      const gap = i === show.next && show.delay ? block(show.delay, "+" + show.delay + "m") : "";
      return gap + block(revised ? cue.duration : cue.length, num(i), color(i));
    }).join("");
  }
  $("chart").innerHTML = `<div class="labels"><span>Uncut</span><span>Revised</span></div>
    <div class="tracks"><div class="track">${track(false)}</div><div class="track">${track(true)}</div>
    <div class="deadline" style="left:${pct(show.stop-show.start)}"></div></div>`;
}
function render() {
  const p = schedule(show);
  $("name").textContent = show.name;
  $("demo").hidden = !show.demo;
  $("bounds").innerHTML = `${icon("clock")} Start <strong>${clock(show.start)}</strong><em></em>${icon("flag")} Hard stop <strong>${clock(show.stop)}</strong>`;
  $("result").innerHTML = `${p.saved ? `<s>${clock(p.uncut)}</s>${icon("arrow")}` : ""}<strong>${clock(p.finish)}</strong>
    <span class="badge ${p.late ? "late" : ""}">${icon(p.late ? "warn" : "check")}${p.late ? p.late + " min late" : "On time"}</span>`;
  drawChart(p);
  $("next").innerHTML = p.rows.map((cue, i) => `<option value="${i}">${num(i)} · ${esc(cue.name)}</option>`).join("");
  $("next").value = show.next;
  $("delay").value = show.delay;
  const [time, day] = clock(p.rows[show.next].time).split(" ");
  $("cueTime").value = time;
  $("day").textContent = day || "";
  $("timeNotice").textContent = "";
  $("less").disabled = !show.delay;
  $("more").disabled = show.delay === 720;
  $("presets").innerHTML = [0,5,8,15].map(n => `<button data-value="${n}" aria-pressed="${show.delay===n}">${n} min</button>`).join("");
  $("count").textContent = p.rows.length === 1 ? "1 cue" : p.rows.length + " cues";
  $("rows").innerHTML = p.rows.map((cue, i) => {
    const past = i < show.next;
    const fixed = cue.length === cue.min;
    const title = past ? "Already played" : fixed ? "Fixed length" : (cue.locked ? "Unlock " : "Protect ") + cue.name;
    return `<tr class="${past ? "past" : i===show.next ? "current" : ""}">
      <td><div class="cue"><span class="chip" style="background:${color(i)}">${num(i)}</span>
        <div><strong>${esc(cue.name)}</strong>${i===show.next ? '<small>Next</small>' : ""}
        <div class="owner">${esc(cue.owner)}${!past && !fixed ? " · Min " + cue.min + "m" : ""}</div></div></div></td>
      <td>${clock(cue.time)}</td><td>${cue.cut ? `<s>${cue.length}</s> ` : ""}${cue.duration}m</td>
      <td>${cue.cut ? `<b class="cut">−${cue.cut}m</b>` : "—"}</td>
      <td><button class="plain protect" title="${esc(title)}" aria-label="${esc(title)}" data-lock="${i}" ${past || fixed ? "disabled" : `aria-pressed="${!!cue.locked}"`}>${icon(past ? "check" : fixed || cue.locked ? "lock" : "unlock")}</button></td>
    </tr>`;
  }).join("");
  const margin = show.stop - p.finish;
  const slack = margin + p.available - p.saved;
  const rescue = p.late && Crew.bestRelease(show,p);
  const message = p.late ? `Still ${p.late} min over. ` + (rescue ?
    (rescue.late ? `Unlocking cue ${num(rescue.index)} would still leave ${rescue.late} min over.` :
    `Unlock cue ${num(rescue.index)} to finish on time.`) :
    "No more cuts available. Review minimums or the running order.") :
    `Cue ${num(show.next)} can start as late as <b>${clock(p.rows[show.next].time + slack)}</b> (${slack} min to spare).`;
  $("advice").className = p.late ? "alert" : "";
  $("advice").innerHTML = `<strong>${p.saved ? p.saved + " min recovered" : "No cuts made"}</strong><div>${message}</div>`;
  save();
}
$("next").onchange = event => { show.next = Number(event.target.value); render(); };
function setDelay(n) { show.delay = Math.max(0, Math.min(720, Math.round(n))); render(); }
$("delay").oninput = e => {
  const input = e.target;
  if (input.validity.valid) { const typed = input.value; setDelay(input.valueAsNumber); input.value = typed; }
};
$("delay").onchange = e => setDelay(Number(e.target.value));
$("cueTime").onfocus = e => e.target.select();
$("cueTime").onkeydown = e => {
  if (e.key === "Enter") e.target.blur();
};
$("cueTime").onchange = e => {
  const value = e.target.value.trim();
  const baseline = schedule(show).rows[show.next].time - show.delay;
  if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(value)) {
    const [hours, mins] = value.split(":").map(Number);
    const delay = (hours * 60 + mins - baseline % 1440 + 1440) % 1440;
    if (delay <= 720) return setDelay(delay);
  }
  render();
  $("timeNotice").textContent = `Unchanged. Enter HH:MM between ${clock(baseline)} and ${clock(baseline + 720)}.`;
};
$("less").onclick = () => setDelay(show.delay-1);
$("more").onclick = () => setDelay(show.delay+1);
$("presets").onclick = e => {
  const value = e.target.dataset.value;
  if (value !== undefined) { setDelay(Number(value)); $("presets").querySelector(`[data-value="${value}"]`).focus({preventScroll:true}); }
};
$("rows").onclick = e => {
  const btn = e.target.closest("button[data-lock]");
  if (!btn || btn.disabled) return;
  const cue = show.cues[btn.dataset.lock];
  cue.locked = !cue.locked;
  render();
  $("rows").querySelector(`[data-lock="${btn.dataset.lock}"]`).focus({preventScroll:true});
};
$("reset").onclick = () => {
  if (confirm("Replace the current show with the original demo?")) { show = sample(); render(); }
};
function validShow(data) {
  const inRange = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
  const label = text => typeof text === "string" && text.trim().length && text.length <= 60;
  return data && label(data.name) && Array.isArray(data.cues) && inRange(data.cues.length,1,40)
    && inRange(data.start,0,1439) && inRange(data.stop,data.start+1,data.start+1439)
    && inRange(data.delay,0,720) && inRange(data.next,0,data.cues.length-1)
    && data.cues.every(c => c && label(c.name) && label(c.owner) && inRange(c.length,1,720)
      && inRange(c.min,1,c.length) && typeof c.locked === "boolean");
}
try {
  const saved = JSON.parse(localStorage.getItem(storeKey));
  if (validShow(saved)) show = saved;
} catch { /* Storage is optional. */ }
render();
