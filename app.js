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
  download: "M12 3v12m-6-6 6 6 6-6M4 15v6h16v-6",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  copy: "M9 9h11v11H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
  moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z",
  stage: "M3 4h18v12H3zM8 21h8M12 16v5M10 8l5 2-5 2z"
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
const planKey = "cutline-plan-v1";
const backupKey = "cutline-backup-v1";
let backup = null; // the visitor's own show, kept while a demo is loaded

// Recovery option state (activated only when Timing.alternatives is available).
let currentAlts = [];
let previewIndex = null;
let selectedPlan = null; // { index, name, reason, plan }
// Undo plan only changes the strategy. Live edits have their own history.
let undoStack = [];
let updateFeedback = "";
let revertMessage = "";
// Live changes (delay, locks, priority, next cue) are undoable one step at a time.
let changes = [];
let hoverMute = null;
let carryNote = "";
// The last plan actually handed to the crew (copy, download, print, stage clock).
const sentKey = "cutline-sent-v1";
let sent = null;

function readAlternatives(targetShow) {
  if (typeof Timing.alternatives !== "function") return [];
  try {
    const list = Timing.alternatives(targetShow);
    if (!Array.isArray(list)) return [];
    return list.filter(item => item && item.plan && Array.isArray(item.plan.rows));
  } catch {
    return [];
  }
}

function clearPlanSelection() {
  previewIndex = null;
  selectedPlan = null;
  updateFeedback = "";
  revertMessage = "";
  undoStack = [];
  changes = [];
  carryNote = "";
}

// Apply a live change without losing the chosen strategy: the same option is
// recalculated for the new situation, or the operator is told it no longer fits.
function liveChange(kind, mutate, extra = {}) {
  // Keep the controls in place when the crew notice above the desk grows.
  const desk = document.querySelector(".desk");
  const offset = desk.getBoundingClientRect().top;
  const before = { kind, at: Date.now(), show: structuredClone(show), selectedPlan, carryNote, undoStack: [...undoStack], ...extra };
  const kept = selectedPlan?.name || (kind === "priority" ? "Priority first" : "");
  mutate();
  previewIndex = null; updateFeedback = ""; revertMessage = ""; undoStack = [];
  selectedPlan = null;
  // A "no longer fits" warning stays until the operator chooses a plan again.
  if (kept) {
    const alts = readAlternatives(show);
    const index = alts.findIndex(alt => alt.name === kept);
    // The release quote is the earliest legal finish. An intentionally late
    // strategy must not override the result promised by the button.
    if (index >= 0 && (extra.finish == null || alts[index].plan.finish === extra.finish)) {
      selectedPlan = { index, name: kept, reason: alts[index].reason || "", plan: alts[index].plan };
      carryNote = before.selectedPlan ? `Kept "${kept}" and recalculated it for this change.` : "Applied Priority first to the new ranks.";
    } else if (extra.finish != null) {
      carryNote = `Switched to the default plan to finish at ${clock(extra.finish)}.`;
    } else if (!before.selectedPlan) {
      carryNote = "Priority saved. No distinct priority plan for these limits.";
    } else carryNote = `"${kept}" no longer fits. The default plan is active until you choose again.`;
  }
  const last = changes[changes.length - 1];
  // Typing or stepping the delay quickly counts as one change.
  if (kind === "delay" && last && last.kind === "delay" && before.at - last.at < 2000) last.at = before.at;
  else { changes.push(before); if (changes.length > 30) changes.shift(); }
  // Stepping back to where the burst started leaves nothing to undo.
  const top = changes[changes.length - 1];
  if (kind === "delay" && top.show.delay === show.delay) {
    changes.pop(); selectedPlan = top.selectedPlan; undoStack = top.undoStack; carryNote = top.carryNote;
  }
  render();
  if (offset < innerHeight) window.scrollBy(0, desk.getBoundingClientRect().top - offset);
}

function changeLabel(entry) {
  if (entry.kind === "delay") return `delay +${entry.show.delay} → +${show.delay} min`;
  if (entry.kind === "next") return `next cue ${num(entry.show.next)} → ${num(show.next)}`;
  if (entry.kind === "priority") return `priority ${num(entry.index)} · P${entry.show.cues[entry.index].priority ?? 0} → P${show.cues[entry.index].priority}`;
  const i = entry.index, was = entry.show.cues[i].locked;
  return `${was ? "unlock" : "protect"} ${num(i)}`;
}

function undoChange() {
  const entry = changes.pop();
  if (!entry) return;
  const label = changeLabel(entry);
  show = entry.show; selectedPlan = entry.selectedPlan; undoStack = entry.undoStack;
  previewIndex = null; updateFeedback = ""; carryNote = entry.carryNote;
  revertMessage = `Undid ${label}.`;
  render();
  if ($("undoChange")) $("undoChange").focus({preventScroll:true});
  else $("delay").focus({preventScroll:true});
}

function markSent(via) {
  const active = effectivePlan();
  const now = new Date(), two = n => String(n).padStart(2, "0");
  sent = {
    id: Crew.sheet(show, null, active.plan, active.name).id, name: active.name || "Default plan", via,
    at: two(now.getHours()) + ":" + two(now.getMinutes()), finish: active.plan.finish,
    rows: active.plan.rows.map(r => ({ name: r.name, time: r.time, duration: r.duration }))
  };
  try { localStorage.setItem(sentKey, JSON.stringify(sent)); } catch { /* Memory copy remains. */ }
  renderHandoff();
}

function forgetSent() {
  sent = null;
  try { localStorage.removeItem(sentKey); } catch { /* Storage is optional. */ }
}

function getActivePlan() {
  if (previewIndex !== null && currentAlts[previewIndex]) {
    const alt = currentAlts[previewIndex];
    return { plan: alt.plan, name: alt.name, reason: alt.reason, isPreview: true, isSelected: false };
  }
  if (selectedPlan) {
    return { plan: selectedPlan.plan, name: selectedPlan.name, reason: selectedPlan.reason, isPreview: false, isSelected: true };
  }
  return { plan: schedule(show), name: "", reason: "", isPreview: false, isSelected: false };
}

// What the crew receives: the applied option, or the default balanced
// schedule. A preview (pinned or hover) never reaches sheets or exports.
function effectivePlan() {
  if (selectedPlan) return { plan: selectedPlan.plan, name: selectedPlan.name, reason: selectedPlan.reason, isSelected: true };
  return { plan: schedule(show), name: "", reason: "", isSelected: false };
}

function downloadFile(name, content, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], {type}));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

// Single-file stage clock for the plan the crew is actually running.
function exportStage() {
  const active = effectivePlan();
  const id = Crew.sheet(show, null, active.plan, active.name).id;
  const title = [show.name, active.name, id].filter(Boolean).join(" / ");
  downloadFile("cutline-" + id + "-stage.html", Stage.exportHtml({ title, rows: active.plan.rows, next: show.next }), "text/html;charset=utf-8");
  markSent("Stage clock");
  return { id, name: active.name || "Default plan" };
}

function applyPlanOption(index) {
  const alt = currentAlts[index];
  if (!alt) return;
  undoStack.push(selectedPlan);
  selectedPlan = {
    index,
    name: alt.name,
    reason: alt.reason || "",
    plan: structuredClone(alt.plan)
  };
  previewIndex = null;
  updateFeedback = "";
  revertMessage = "";
  carryNote = "";
  render();
}

function undoAppliedPlan() {
  // After a reload the history is gone, so undo returns to the default plan.
  if (!undoStack.length && !selectedPlan) return false;
  selectedPlan = undoStack.pop() || null;
  previewIndex = null;
  updateFeedback = "";
  revertMessage = selectedPlan
    ? `Reverted to "${selectedPlan.name}".`
    : "Reverted to the original schedule.";
  render();
  return true;
}

function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(show));
    if (selectedPlan) localStorage.setItem(planKey, selectedPlan.name);
    else localStorage.removeItem(planKey);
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

function paintSummary(active) {
  const p = active.plan;
  const pill = $("planPill");
  if (active.isPreview || active.isSelected) {
    pill.hidden = false;
    pill.className = "plan-pill " + (active.isPreview ? "is-preview" : "is-applied");
    pill.textContent = (active.isPreview ? "Previewing · " : "Active · ") + active.name;
  } else {
    pill.hidden = true;
    pill.textContent = "";
  }
  $("result").innerHTML = `${p.saved ? `<s>${clock(p.uncut)}</s>${icon("arrow")}` : ""}<strong>${clock(p.finish)}</strong>
    <span class="badge ${p.late ? "late" : ""}">${icon(p.late ? "warn" : "check")}${p.late ? p.late + " min late" : "On time"}</span>`;
  drawChart(p);
}

// Hover shows a transient preview of the timeline only. Leaving the card
// restores whatever is pinned or applied; nothing else changes.
function hoverPlan(index) {
  if (previewIndex !== null) return;
  const alt = selectedPlan && selectedPlan.index === index ? null : currentAlts[index];
  paintSummary(alt ? { plan: alt.plan, name: alt.name, isPreview: true, isSelected: false } : getActivePlan());
  $("plans").querySelectorAll("[data-alt-card]").forEach(card =>
    card.classList.toggle("is-hover", Number(card.dataset.altCard) === index));
}

// Compare what the crew holds with what is now in force. Preview never counts.
function renderHandoff() {
  const host = $("handoff");
  const active = effectivePlan(), p = active.plan;
  const id = Crew.sheet(show, null, p, active.name).id;
  const now = active.name || "Default plan";
  const changed = !sent ? [] : p.rows.flatMap((r, i) => {
    const was = sent.rows[i];
    return i >= show.next && (!was || was.name !== r.name || was.time !== r.time || was.duration !== r.duration) ? [{ i, r, was }] : [];
  });
  const stale = Boolean(sent) && (changed.length > 0 || sent.finish !== p.finish);
  const last = changes[changes.length - 1];
  const undo = last ? `<button type="button" id="undoChange">${icon("undo")}Undo ${esc(changeLabel(last))}</button>` : "";
  const send = typeof Stage !== "undefined" ? `<button type="button" class="${stale || !sent ? "dark" : ""}" id="sendStage">${icon("stage")}${sent ? "Re-send" : "Send"} stage clock</button>` : "";
  const note = carryNote ? `<p class="handoff-note">${esc(carryNote)}</p>` : "";
  const span = r => `${clock(r.time).replace(" +1d", "")}–${clock(r.time + r.duration)}`;
  let state = "idle", head = `Crew has nothing yet. Send Plan ${id} (${esc(now)}) before the next cue.`, body = "";
  if (sent && !stale) {
    state = "sync";
    head = `Crew is up to date · Plan ${esc(sent.id)} (${esc(sent.name)}) via ${esc(sent.via)} at ${esc(sent.at)}`;
  } else if (stale) {
    state = "stale";
    head = `Crew still has Plan ${esc(sent.id)} (${esc(sent.name)}). In force now: Plan ${id} (${esc(now)}).`;
    const moved = changed.map(({ i, r, was }) => `<li><span class="chip" style="background:${color(i)}">${num(i)}</span>
      <span><b>${esc(r.name)}</b> · ${esc(r.owner)}</span>
      <span class="was">${was ? esc(span(was) + " · " + was.duration + "m") : "new"}</span>${icon("arrow")}
      <span class="now">${span(r)} · ${r.duration}m</span></li>`).join("");
    const limits = [`<li class="${p.late ? "miss" : "ok"}">${icon(p.late ? "warn" : "flag")}Hard stop ${clock(show.stop)} · ${p.late ? "missed" : "met"}</li>`,
      ...p.rows.flatMap((r, i) => i >= show.next && (r.locked || r.min === r.length)
        ? [`<li class="ok">${icon("lock")}${num(i)} ${esc(r.name)} · ${r.duration} min ${r.locked ? "protected" : "fixed"}</li>`] : [])].join("");
    body = `<div class="handoff-grid">
      <div><h3>Changed for the crew (${changed.length})</h3><ul class="moved">${moved || "<li>No cue times changed. The finish moved.</li>"}</ul></div>
      <div><h3>Hard limits</h3><ul class="limits">${limits}</ul></div>
      <div class="short ${p.late ? "is-late" : ""}"><h3>Still short</h3><strong>${p.late} min</strong>
        <span>${p.late ? `Finishes ${clock(p.finish)}` : `On time · ${clock(p.finish)}`}</span></div>
    </div>`;
  }
  host.className = "handoff is-" + state;
  host.innerHTML = `<div class="handoff-head"><p class="handoff-title" role="status">${icon(state === "stale" ? "warn" : state === "sync" ? "check" : "sheet")}<span>${head}</span></p>
    <div class="handoff-actions">${undo}${send}</div></div>${note}${body}`;
  if (changed.length) {
    const links = document.createElement("div");
    links.className = "changed-roles";
    for (const role of new Set(changed.map(({r}) => r.owner))) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `Open ${role} sheet`;
      button.onclick = () => showSheet(role);
      links.append(button);
    }
    host.append(links);
  }
  const flag = $("crewFlag");
  flag.hidden = state === "idle";
  flag.className = "crew-flag is-" + state;
  flag.innerHTML = state === "stale"
    ? `${icon("warn")}<span>Crew still has Plan ${esc(sent.id)}. ${changed.length} ${changed.length === 1 ? "cue" : "cues"} changed · Review</span>`
    : `${icon("check")}<span>Crew is up to date · Plan ${sent ? esc(sent.id) : ""}</span>`;
  flag.onclick = () => { host.scrollIntoView({ block: "start", behavior: "smooth" }); ($("sendStage") || host).focus({ preventScroll: true }); };
  if ($("undoChange")) $("undoChange").onclick = undoChange;
  if ($("sendStage")) $("sendStage").onclick = () => {
    const out = exportStage();
    updateFeedback = `Downloaded stage clock for ${out.name} (Plan ${out.id}).`;
    if ($("updateStatus")) $("updateStatus").textContent = updateFeedback;
  };
}

function renderPlans() {
  const host = $("plans");
  const bar = $("updateBar");
  if (!currentAlts.length) {
    host.hidden = true;
    host.replaceChildren();
    bar.hidden = true;
    bar.replaceChildren();
    return;
  }

  host.hidden = false;
  const hasUndo = Boolean(selectedPlan);
  const subText = selectedPlan
    ? `Active plan: ${selectedPlan.name}. Switch any time or undo to step back.`
    : previewIndex !== null
      ? `Previewing "${currentAlts[previewIndex].name}". Confirm with Use plan to generate a crew update.`
      : `Compare options for +${show.delay} min delay before alerting the crew.`;

  const cardsHtml = currentAlts.map((alt, i) => {
    const summary = Crew.summarizePlan(show, alt.plan);
    const isSelected = Boolean(selectedPlan && selectedPlan.index === i);
    const isPreview = previewIndex === i;
    const riskText = alt.plan.late ? `${alt.plan.late} min late` : "On time";
    const savedText = alt.plan.saved ? `Saves ${alt.plan.saved} min` : "No cuts";
    const keptHtml = summary.kept.length
      ? summary.kept.map(c => `<span class="plan-tag is-kept">${c.no} ${esc(c.name)}</span>`).join("")
      : '<span class="plan-fact-val">None</span>';
    const affectedHtml = summary.affected.length
      ? summary.affected.map(c => `<span class="plan-tag is-cut">${esc(c.owner)} −${c.cut}m</span>`).join("")
      : '<span class="plan-fact-val">No crew cuts</span>';

    const stateTag = isPreview
      ? '<span class="plan-state is-preview">Previewing</span>'
      : isSelected
        ? '<span class="plan-state is-selected">Active</span>'
        : "";

    return `<article class="plan-card ${isPreview ? "is-preview" : ""} ${isSelected ? "is-selected" : ""} ${alt.plan.late ? "is-late" : ""}" data-alt-card="${i}">
      <div class="plan-card-top">
        <div class="plan-name-wrap">
          <span class="plan-name">${esc(alt.name)}</span>
          ${stateTag}
        </div>
        <span class="plan-risk ${alt.plan.late ? "is-late" : ""}">${riskText}</span>
      </div>
      ${alt.reason ? `<p class="plan-reason">${esc(alt.reason)}</p>` : ""}
      <div class="plan-metrics">
        <div class="plan-finish"><strong>${clock(alt.plan.finish)}</strong><span class="plan-saved">${savedText}</span></div>
        <span class="plan-saved">Stop ${clock(show.stop)}</span>
      </div>
      <div class="plan-facts">
        <div class="plan-fact">
          <span class="plan-fact-label">Kept full length</span>
          <div class="plan-tags">${keptHtml}</div>
        </div>
        <div class="plan-fact">
          <span class="plan-fact-label">Affected crew (${summary.rolesAffected.length})</span>
          <div class="plan-tags">${affectedHtml}</div>
        </div>
      </div>
      <div class="plan-actions">
        ${isSelected && !isPreview
          ? `<button type="button" data-undo-card>${icon("undo")}Undo plan</button>
             <button type="button" class="dark" disabled>Active plan</button>`
          : `<button type="button" data-preview-alt="${i}" aria-pressed="${isPreview}">${isPreview ? "Exit preview" : "Preview"}</button>
             <button type="button" class="dark" data-use-alt="${i}">Use plan</button>`}
      </div>
    </article>`;
  }).join("");

  host.innerHTML = `
    <div class="plans-head">
      <div class="plans-title">
        <h2>Recovery options</h2>
        <span class="plans-sub">${esc(subText)}</span>
      </div>
      <div class="plans-bar-actions">
        ${previewIndex !== null ? '<button type="button" id="clearPreview">Exit preview</button>' : ""}
        ${hasUndo ? `<button type="button" id="undoPlanTop">${icon("undo")}Undo plan</button>` : ""}
      </div>
    </div>
    <div class="plan-grid">${cardsHtml}</div>`;

  if ($("clearPreview")) {
    $("clearPreview").onclick = () => { previewIndex = null; render(); };
  }
  if ($("undoPlanTop")) {
    $("undoPlanTop").onclick = () => undoAppliedPlan();
  }
  host.querySelectorAll("[data-preview-alt]").forEach(btn => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.previewAlt);
      previewIndex = previewIndex === idx ? null : idx;
      render();
      const same = host.querySelector(`[data-preview-alt="${idx}"]`);
      if (same) same.focus({preventScroll:true});
    };
  });
  host.querySelectorAll("[data-use-alt]").forEach(btn => {
    btn.onclick = () => applyPlanOption(Number(btn.dataset.useAlt));
  });
  host.querySelectorAll("[data-undo-card]").forEach(btn => {
    btn.onclick = () => undoAppliedPlan();
  });
  // After a click (use, undo, preview) the card under the pointer stays quiet
  // until the pointer leaves, so the result is not masked by a hover preview.
  host.querySelectorAll("[data-alt-card]").forEach(card => {
    const index = Number(card.dataset.altCard);
    card.onpointerenter = e => { if (e.pointerType === "mouse" && index !== hoverMute) hoverPlan(index); };
    card.onpointerleave = e => {
      if (e.pointerType !== "mouse") return;
      if (index === hoverMute) { hoverMute = null; return; }
      hoverPlan(null);
    };
  });

  // Render ready-to-send crew update notice after a plan is selected (or show revert confirmation)
  if (selectedPlan) {
    const notice = Crew.updateNotice(show, selectedPlan.plan, {
      name: selectedPlan.name,
      reason: selectedPlan.reason
    });
    const roleSummary = notice.rolesAffected.length
      ? `${notice.rolesAffected.length} ${notice.rolesAffected.length === 1 ? "role" : "roles"} adjusted (${notice.rolesAffected.join(", ")})`
      : "No crew cuts required";
    bar.hidden = false;
    bar.className = "update-bar" + (notice.late ? " is-late" : "");
    bar.innerHTML = `
      <div class="update-head">
        <div class="update-title">
          <span>Crew update ready · ${esc(notice.name)}</span>
          <span class="update-code">Plan ${notice.id}</span>
        </div>
        <div class="update-actions">
          <button type="button" id="undoPlanBar">${icon("undo")}Undo plan</button>
          <button type="button" id="openPlanSheet">${icon("sheet")}Open crew sheet</button>
          ${typeof Stage !== "undefined" ? `<button type="button" id="stagePlan">${icon("stage")}Stage clock</button>` : ""}
          <button type="button" class="dark" id="copyUpdate">${icon("copy")}Copy update</button>
        </div>
      </div>
      <p class="update-summary">Finish <strong>${notice.finish}</strong> (${notice.late ? `${notice.late} min late` : "on time"}) · Saved <strong>${notice.saved} min</strong> · ${esc(roleSummary)}.</p>
      <textarea id="updateText" class="update-text" aria-label="Ready-to-send crew update" readonly spellcheck="false"></textarea>
      <div id="updateStatus" class="update-status" role="status">${esc(updateFeedback || revertMessage)}</div>`;
    $("updateText").value = notice.text;
    $("undoPlanBar").onclick = () => undoAppliedPlan();
    $("openPlanSheet").onclick = () => $("sheet").click();
    if ($("stagePlan")) $("stagePlan").onclick = () => {
      const out = exportStage();
      updateFeedback = `Downloaded stage clock for ${out.name} (Plan ${out.id}).`;
      $("updateStatus").textContent = updateFeedback;
    };
    $("copyUpdate").onclick = async () => {
      try {
        await navigator.clipboard.writeText(notice.text);
        markSent("Copy update");
        updateFeedback = `Copied update for ${notice.name} (Plan ${notice.id}).`;
        if ($("updateStatus")) $("updateStatus").textContent = updateFeedback;
      } catch {
        if (!$("updateText")) return;
        $("updateText").focus();
        $("updateText").select();
        markSent("Copy update");
        updateFeedback = "Update selected. Use your device’s Copy command.";
        if ($("updateStatus")) $("updateStatus").textContent = updateFeedback;
      }
    };
  } else if (revertMessage) {
    bar.hidden = false;
    bar.className = "update-bar is-reverted";
    bar.innerHTML = `
      <div class="update-head">
        <div class="update-title"><span>${esc(revertMessage)}</span></div>
        <button type="button" class="plain" id="dismissRevert" aria-label="Dismiss">${icon("close")}</button>
      </div>`;
    $("dismissRevert").onclick = () => { revertMessage = ""; renderPlans(); };
  } else {
    bar.hidden = true;
    bar.replaceChildren();
  }
}

function render() {
  currentAlts = readAlternatives(show);
  if (previewIndex !== null && !currentAlts[previewIndex]) previewIndex = null;

  const active = getActivePlan();
  const p = active.plan;
  $("name").textContent = show.name;
  $("demo").hidden = !show.demo;
  $("bounds").innerHTML = `${icon("clock")} Start <strong>${clock(show.start)}</strong><em></em>${icon("flag")} Hard stop <strong>${clock(show.stop)}</strong>`;

  paintSummary(active);
  renderHandoff();
  renderPlans();
  $("restore").hidden = !(backup && show.demo);
  if (backup) $("restore").title = "Restore " + backup.name;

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
  $("count").textContent = active.isSelected ? active.name : (p.rows.length === 1 ? "1 cue" : p.rows.length + " cues");
  $("rows").innerHTML = p.rows.map((cue, i) => {
    const past = i < show.next;
    const fixed = cue.length === cue.min;
    const locked = Boolean(cue.locked);
    const rank = cue.priority ?? 0;
    const step = delta => {
      const label = (delta > 0 ? "Raise" : "Lower") + " priority for cue " + num(i);
      return `<button type="button" data-priority="${i}" data-step="${delta}" title="${label}" aria-label="${label}" ${Math.abs(rank + delta) > 99 ? "disabled" : ""}>${delta > 0 ? "+" : "−"}</button>`;
    };
    const title = past ? "Already played" : fixed ? "Fixed length" : (locked ? "Unlock " : "Protect ") + cue.name;
    return `<tr class="${past ? "past" : i===show.next ? "current" : ""}">
      <td><div class="cue"><span class="chip" style="background:${color(i)}">${num(i)}</span>
        <div><strong>${esc(cue.name)}</strong>${i===show.next ? '<small>Next</small>' : ""}
        <div class="owner">${esc(cue.owner)}${!past && !fixed ? " · Min " + cue.min + "m" : ""}</div></div></div></td>
      <td>${clock(cue.time)}</td><td>${cue.cut ? `<s>${cue.length}</s> ` : ""}${cue.duration}m</td>
      <td>${cue.cut ? `<b class="cut">−${cue.cut}m</b>` : "—"}</td>
      <td class="rank">${past || fixed ? "—" : `<div>${step(-1)}<span>P${rank}</span>${step(1)}</div>`}</td>
      <td><button class="plain protect" title="${esc(title)}" aria-label="${esc(title)}" data-lock="${i}" ${past || fixed ? "disabled" : `aria-pressed="${locked}"`}>${icon(past ? "check" : fixed || locked ? "lock" : "unlock")}</button></td>
    </tr>`;
  }).join("");
  const margin = show.stop - p.finish;
  const slack = margin + p.available - p.saved;
  const rescue = p.late && Crew.bestRelease(show, p);
  const planPrefix = active.isSelected ? `Using "${esc(active.name)}". ` : active.isPreview ? `Previewing "${esc(active.name)}". ` : "";
  const message = p.late ? `Still ${p.late} min over. ` + (rescue ?
    (rescue.late ? `Unlocking cue ${num(rescue.index)} would still leave ${rescue.late} min over.` :
    `Unlock cue ${num(rescue.index)} to finish on time.`) :
    active.isSelected ? `${planPrefix}Switch options or undo to change.` :
    "No more cuts available. Review minimums or the running order.") :
    `${planPrefix}Cue ${num(show.next)} can start as late as <b>${clock(p.rows[show.next].time + slack)}</b> (${slack} min to spare).`;
  $("advice").className = p.late ? "alert" : "";
  $("advice").innerHTML = `<strong>${p.saved ? p.saved + " min recovered" : "No cuts made"}</strong><div>${message}</div>`;
  if (rescue) {
    const release = document.createElement("button");
    release.id = "releaseCue";
    release.type = "button";
    release.textContent = `Unlock cue ${num(rescue.index)} · ` +
      (rescue.late ? `Save ${rescue.saved} min` : `Restore ${clock(rescue.finish)}`);
    release.onclick = () => {
      liveChange("lock", () => { show.cues[rescue.index].locked = false; }, rescue);
      $("undoChange").focus({preventScroll:true});
    };
    $("advice").append(release);
  }
  save();
}

$("plans").addEventListener("click", e => {
  const card = e.target.closest("[data-alt-card]");
  hoverMute = card ? Number(card.dataset.altCard) : null;
}, true);
$("next").onchange = event => liveChange("next", () => { show.next = Number(event.target.value); });
function setDelay(n) {
  const value = Math.max(0, Math.min(720, Math.round(n)));
  if (value === show.delay) return render();
  liveChange("delay", () => { show.delay = value; });
}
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
  const step = e.target.closest("button[data-priority]");
  if (step && !step.disabled) {
    const index = Number(step.dataset.priority), delta = Number(step.dataset.step);
    const cue = show.cues[index];
    liveChange("priority", () => { cue.priority = (cue.priority ?? 0) + delta; }, { index });
    const group = $("rows").rows[index].querySelector(".rank");
    (group.querySelector(`[data-step="${delta}"]:enabled`) || group.querySelector(":enabled")).focus({preventScroll:true});
    return;
  }
  const btn = e.target.closest("button[data-lock]");
  if (!btn || btn.disabled) return;
  const idx = Number(btn.dataset.lock);
  liveChange("lock", () => { show.cues[idx].locked = !show.cues[idx].locked; }, { index: idx });
  $("rows").querySelector(`[data-lock="${idx}"]`).focus({preventScroll:true});
};
// Loading a demo never discards the visitor's own show: it is kept in memory
// and in this browser until restored or replaced by a newer custom show.
function loadDemo(make, label) {
  if (!show.demo) {
    if (!confirm(`Load the ${label}? "${show.name}" is kept and can be restored with Restore my show.`)) return;
    backup = structuredClone(show);
    try { localStorage.setItem(backupKey, JSON.stringify(backup)); } catch { /* Memory copy remains. */ }
  } else if (make === sample && !confirm("Replace the current show with the original demo?")) return;
  show = make();
  forgetSent();
  clearPlanSelection();
  render();
}
function restoreBackup() {
  if (!backup) return;
  show = backup;
  backup = null;
  try { localStorage.removeItem(backupKey); } catch { /* Storage is optional. */ }
  forgetSent();
  clearPlanSelection();
  render();
  $("edit").focus({preventScroll:true});
}
$("reset").onclick = () => loadDemo(sample, "Campus Showcase demo");
$("restore").onclick = restoreBackup;
if (typeof Midnight !== "undefined") {
  $("midnight").onclick = () => loadDemo(() => Midnight.show(), "Midnight screening demo");
} else $("midnight").hidden = true;
function validShow(data) {
  const inRange = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
  const label = text => typeof text === "string" && text.trim().length && text.length <= 60;
  return data && label(data.name) && Array.isArray(data.cues) && inRange(data.cues.length,1,40)
    && inRange(data.start,0,1439) && inRange(data.stop,data.start+1,data.start+1439)
    && inRange(data.delay,0,720) && inRange(data.next,0,data.cues.length-1)
    && data.cues.every(c => c && label(c.name) && label(c.owner) && inRange(c.length,1,720)
      && inRange(c.min,1,c.length) && typeof c.locked === "boolean"
      && (c.priority === undefined || inRange(c.priority,-99,99)));
}
try {
  const saved = JSON.parse(localStorage.getItem(storeKey));
  if (validShow(saved)) show = saved;
  const crew = JSON.parse(localStorage.getItem(sentKey));
  if (crew && typeof crew.id === "string" && Array.isArray(crew.rows)) sent = crew;
  const kept = JSON.parse(localStorage.getItem(backupKey));
  if (validShow(kept) && !kept.demo) backup = kept;
  // Re-derive the applied option by name so it always matches the saved show.
  const chosen = localStorage.getItem(planKey);
  const index = readAlternatives(show).findIndex(alt => alt.name === chosen);
  if (index >= 0) {
    const alt = readAlternatives(show)[index];
    selectedPlan = { index, name: alt.name, reason: alt.reason || "", plan: alt.plan };
  }
} catch { /* Storage is optional. */ }
render();
