"use strict";
const modal = $("modal");
function openDialog(title, body) {
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialogTitle">${title}</h2>
    <button class="plain" id="close" aria-label="Close">${icon("close")}</button></div>${body}`;
  $("close").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
const backstage = $("backstage");
let returnY = 0;
function closeSheet() {
  backstage.hidden = true;
  backstage.replaceChildren();
  document.body.classList.remove("with-sheet");
  $("sheet").focus({preventScroll:true});
  window.scrollTo(0,returnY);
}
document.addEventListener("keydown", e => {
  if (!backstage.hidden && e.key === "Escape") closeSheet();
});
function openSheet(role = null) {
  // Sheets, prints and downloads follow the applied option only, never a preview.
  const active = effectivePlan();
  const overridePlan = active.isSelected ? active.plan : null;
  const planName = active.isSelected ? active.name : "";
  const data = Crew.sheet(show, role, overridePlan, planName);
  const {plan, rows, roles, text} = data;
  const idx = roles.indexOf(role);
  const scopeOptions = [null,...roles].map((owner,i) =>
    `<button data-role="${i-1}" aria-pressed="${owner === role}">${owner === null ? "All roles" : esc(owner)}</button>`).join("");
  const line = r => `<li class="call" data-no="${r.no}">
    <span class="chip" style="background:${color(Number(r.no)-1)}">${r.no}</span>
    <div class="assignment"><strong>${esc(r.name)}</strong><span>${esc(r.owner)}</span></div>
    <div class="window"><b>${r.start}</b> – ${r.end}</div>
    <div class="change"><b>${r.duration} min</b><span>${r.status}</span></div>
  </li>`;
  const trial = role === null && !overridePlan && Crew.bestRelease(show,plan);
  let advice = "";
  if (trial) {
    advice = `<div class="trial">Cue ${num(trial.index)} protected · Unlocking it would ${trial.saved ?
      "move the finish to <b>" + clock(trial.finish) + "</b> (" + (trial.late ? trial.late + " min late" : "on time") + ")." :
      "keep the same finish."} <button class="plain" id="inspect">Review lock</button></div>`;
  }
  const canUndoSheet = active.isSelected;
  const printPlanLabel = planName ? ` · ${esc(planName)}` : "";
  backstage.innerHTML = `<div class="sheet-tools">
      <button id="return">${icon("arrow")}Run of show</button>
      <div>${canUndoSheet ? `<button id="sheetUndo">${icon("undo")}Undo plan</button>` : ""}<button id="copy">Copy</button><button id="download">${icon("download")}Download .txt</button>${typeof Stage !== "undefined" ? `<button id="stageExport">${icon("stage")}Stage clock</button>` : ""}
      <button class="dark" id="print">Print</button></div>
    </div>
    <div id="copyStatus" role="status"></div>
    <section class="paper">
      <div class="print-id"><div>Cutline · ${esc(data.scope)} · Plan ${data.id}${printPlanLabel} · ${data.verdict} · Finish ${data.finish}</div></div>
      <div class="mast">
        <div class="tagline">Cutline &nbsp; / &nbsp; Crew sheet <span>Plan ${data.id}</span></div>
        <h1 id="crewTitle" tabindex="-1">${esc(data.title)}</h1>
        <div class="deadline-info">
          <div><span>Hard stop</span><b>${data.stop}</b></div>
          <div><span>Show finish</span><b>${data.finish}</b></div>
          <strong class="badge ${plan.late ? "late" : ""}">${icon(plan.late ? "warn" : "check")}${data.verdict}</strong>
        </div>
        <div class="totals">${data.delay}</div>
        ${planName ? `<div class="sheet-plan-note">Selected plan: <strong>${esc(planName)}</strong></div>` : ""}
      </div>
      ${plan.late ? `<div class="shortfall" role="alert">All available cuts used. Still <b>${plan.late} min over</b> with current limits.</div>` : ""}
      ${advice}
      <div class="role-list" role="group" aria-label="Select a crew sheet">${scopeOptions}</div>
      <div class="sheet-title"><h2>${esc(data.scope)}</h2><span>${rows.length} upcoming</span></div>
      <ol>${rows.map(line).join("")}</ol>
      <div class="sheet-foot">Times follow the show clock. +1d means the next day. <b>Plan ${data.id}</b></div>
    </section>
    <details class="preview"><summary>Preview plain text</summary>
      <textarea id="copyText" aria-label="Crew instructions" readonly spellcheck="false"></textarea>
    </details>`;
  $("copyText").value = text;
  $("return").onclick = closeSheet;
  $("print").onclick = () => { markSent(role === null ? "Print" : "Print · " + role); window.print(); };
  if ($("sheetUndo")) $("sheetUndo").onclick = () => {
    if (undoAppliedPlan()) openSheet(null);
  };
  if ($("inspect")) $("inspect").onclick = () => {
    closeSheet();
    const control = $("rows").querySelector(`[data-lock="${trial.index}"]`);
    control.focus();
    control.scrollIntoView({block:"center"});
  };
  backstage.querySelectorAll("[data-role]").forEach(button => {
    button.onclick = () => {
      const key = Number(button.dataset.role);
      openSheet(roles[key] ?? null);
      backstage.querySelector(`[data-role="${key}"]`).focus({preventScroll:true});
    };
  });
  const status = $("copyStatus");
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      markSent(role === null ? "Copy" : "Copy · " + role);
      status.textContent = "Copied " + data.scope + " to clipboard.";
    } catch {
      if (!status.isConnected) return;
      backstage.querySelector("details").open = true;
      $("copyText").select();
      markSent(role === null ? "Copy" : "Copy · " + role);
      status.textContent = "Text selected. Use your device’s Copy command.";
    }
  };
  $("download").onclick = () => markSent(role === null ? "Download" : "Download · " + role) || downloadFile("cutline-" + data.id + (idx < 0 ? "-all" : "-role-" + (idx+1)) + ".txt", text, "text/plain;charset=utf-8");
  if ($("stageExport")) $("stageExport").onclick = () => {
    const out = exportStage();
    status.textContent = `Downloaded stage clock for ${out.name} (Plan ${out.id}, all cues).`;
  };
}
function showSheet(role = null) {
  if (previewIndex !== null) { previewIndex = null; render(); }
  returnY = window.scrollY;
  document.body.classList.add("with-sheet");
  backstage.hidden = false;
  openSheet(role);
  window.scrollTo(0,0);
  $("crewTitle").focus({preventScroll:true});
}
$("sheet").onclick = () => showSheet();

function minutes(value) {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}
function addLine(cue = {name:"",owner:"",length:10,min:5}, selected = false) {
  const row = document.createElement("div");
  row.className = "line";
  row.dataset.locked = Boolean(cue.locked);
  row.innerHTML = `<input type="radio" name="upcoming" aria-label="Next cue" ${selected ? "checked" : ""} required>
    <input class="cueName" aria-label="Cue name" placeholder="Cue name" maxlength="60" value="${esc(cue.name)}" required>
    <input class="ownerName" aria-label="Owner" placeholder="Crew" maxlength="60" value="${esc(cue.owner)}">
    <label>Length<input type="number" min="1" max="720" required value="${cue.length}" class="length"></label>
    <label>Min<input type="number" min="1" max="720" required value="${cue.min}" class="minimum"></label>
    <label>Priority<input type="number" min="-99" max="99" required value="${cue.priority ?? 0}" class="priority"></label>
    <div class="tools">${["up","down","close"].map((k,i) => `<button type="button" data-op="${k}" class="plain" aria-label="${["Move up","Move down","Remove cue"][i]}">${icon(k)}</button>`).join("")}</div>`;
  $("lines").append(row);
  return row;
}
function refreshLines() {
  const rows = [...$("lines").children];
  rows.forEach((line,i) => {
    line.querySelector("[data-op=up]").disabled = i === 0;
    line.querySelector("[data-op=down]").disabled = i === rows.length - 1;
    line.querySelector("[data-op=close]").disabled = rows.length === 1;
    line.querySelector("input").setAttribute("aria-label", "Set cue " + num(i) + " as next");
  });
  $("add").disabled = rows.length >= 40;
}
function editShow(fresh) {
  const draft = fresh ? { name:"",start:1080,stop:1140,next:0,delay:0,cues:[undefined] } : show;
  openDialog(fresh ? "New show" : "Edit show", `<form id="form">
    <div class="metadata">
      <label>Show name<input id="showName" value="${esc(draft.name)}" maxlength="60" required placeholder="Show name"></label>
      <label>Start<input id="start" type="time" value="${clock(draft.start)}" required></label>
      <label>Hard stop<input id="stop" type="time" value="${clock(draft.stop%1440)}" required></label>
    </div>
    <p class="hint">An earlier stop means the next day. Select the next cue using the circle. Length and minimum are in minutes. Set them equal to fix a cue.</p>
    <p class="hint">Priority first trims lower numbers first. Give important cues a higher number, or lock them in the running order to prevent any cut.</p>
    <div class="line columnTitles" aria-hidden="true"><span>Next</span><span>Cue name</span><span>Owner</span><span>Length</span><span>Min</span><span>Priority</span></div>
    <div id="lines"></div>
    <button type="button" id="add">${icon("plus")}Add cue</button>
    <p class="hint">${fresh ? "Saving replaces your current show and resets the delay." : "Saving keeps the current delay and any locks on flexible cues."}</p>
    <div class="dialog-actions"><button id="new" type="button">${fresh ? "Back to current show" : "New show"}</button>
    <button class="dark" type="submit">Save show</button></div></form>`);
  draft.cues.forEach((cue, i) => addLine(cue, i === draft.next));
  refreshLines();
  $("new").onclick = () => editShow(!fresh);
  $("add").onclick = () => { const line = addLine(); refreshLines(); line.querySelector(".cueName").focus(); };
  $("lines").onclick = e => {
    const btn = e.target.closest("[data-op]");
    if (!btn) return;
    const row = btn.closest(".line");
    const prev = row.previousElementSibling, next = row.nextElementSibling;
    switch (btn.dataset.op) {
      case "up": prev.before(row); break;
      case "down": next.after(row); break;
      case "close":
        if (row.querySelector("input").checked) (next || prev).querySelector("input").checked = true;
        row.remove();
    }
    refreshLines();
  };
  $("form").oninput = () => {
    $("form").querySelectorAll("input").forEach(input => input.setCustomValidity(""));
  };
  $("form").onsubmit = event => {
    event.preventDefault();
    const start = minutes($("start").value);
    let stop = minutes($("stop").value);
    if (stop === start) $("stop").setCustomValidity("Choose a different hard stop.");
    if (stop < start) stop += 1440;
    const name = $("showName").value.trim();
    if (!name) $("showName").setCustomValidity("Enter a show name.");
    const lines = [...$("lines").children];
    const cues = lines.map(row => {
      const field = key => row.querySelector("." + key);
      const name = field("cueName").value.trim();
      const length = field("length").valueAsNumber, min = field("minimum").valueAsNumber;
      if (!name) field("cueName").setCustomValidity("Enter a cue name.");
      if (min > length) field("minimum").setCustomValidity("Minimum cannot exceed length.");
      const kept = { name, owner:field("ownerName").value.trim() || "Crew", length, min,
        locked: min < length && row.dataset.locked === "true" };
      kept.priority = field("priority").valueAsNumber;
      return kept;
    });
    if (!$("form").reportValidity()) return;
    const next = lines.findIndex(line => line.querySelector("input").checked);
    show = { name, cues, next, start, stop, delay:draft.delay, demo:false };
    clearPlanSelection();
    modal.close();
    render();
  };
}
$("edit").onclick = () => editShow(false);
