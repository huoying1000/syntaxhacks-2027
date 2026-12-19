// Export only the selected running order. The generated file needs no Cutline
// scripts, server, storage, clock synchronization or network connection.
(function (root) {
  "use strict";

  function exportHtml({ title, rows, next }) {
    if (!Array.isArray(rows) || !rows.length) throw new TypeError("Choose a plan with at least one cue.");
    const cues = rows.map((row, i) => {
      const { time, duration, locked, min } = row;
      const length = row.length ?? duration + (row.cut ?? 0);
      if (![time, duration, length].every(n => Number.isSafeInteger(n) && n >= 0) ||
          !Number.isSafeInteger(time + duration) || !Number.isSafeInteger(duration * 60000)) {
        throw new RangeError("Invalid minutes in cue " + (i + 1));
      }
      return {
        name: String(row.name || "Cue " + (i + 1)), owner: String(row.owner || "Crew"),
        time, duration, length, locked: Boolean(locked), fixed: min === length
      };
    });
    // The planner knows the next cue even when there is no delay. For callers
    // with only rows, a single gap identifies the start of the remaining show.
    if (next === undefined) {
      const gaps = [];
      cues.forEach((cue, i) => {
        if (i && cue.time > cues[i-1].time + cues[i-1].duration) gaps.push(i);
      });
      next = gaps.length === 1 ? gaps[0] : 0;
    }
    if (!Number.isInteger(next) || next < 0 || next >= cues.length) throw new RangeError("Invalid next cue.");
    // Keep user text out of HTML and executable script contexts. In particular
    // an HTML parser recognizes a closing script tag even inside JSON strings.
    const data = JSON.stringify({ title: String(title || "Running order"), cues, next })
      .replace(/[<>&\u2028\u2029]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<title>Cutline · Stage</title>
<style>${styles}</style>
</head>
<body>
<div id="stage">
  <header>
    <div class="brand"><svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#303546"/><path d="M11 9h7l-7 18H4z" fill="#ff9068"/><path d="M22 9h9l-7 18h-9z" fill="#d3fa83"/></svg>Cutline</div>
    <span id="title"></span>
    <button id="list" aria-haspopup="dialog"><svg viewBox="0 0 24 24"><path d="M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11"/></svg>Cue list</button>
    <button id="full" aria-label="Full screen" title="Full screen"><svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg></button>
  </header>
  <main>
    <div id="current" aria-live="polite" aria-atomic="true">
      <div class="cue-line"><span id="position"></span><span id="slot"></span></div>
      <h1 id="name"></h1>
      <div class="owner"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M3 21a9 8 0 0 1 18 0"/></svg><span id="owner"></span></div>
      <div id="change" class="change"></div>
    </div>
    <section id="counter" aria-label="Cue clock">
      <div class="timer-meta"><strong id="state" role="status"></strong><span id="budget"></span></div>
      <output id="timer" role="timer" aria-live="off"></output>
      <div class="rail"><div id="bar"></div></div>
      <p id="hint"></p>
    </section>
  </main>
  <section id="upcoming" aria-label="Next cue">
    <div id="nextLabel"></div>
    <div class="next-title"><h2 id="nextName"></h2><span id="nextOwner"></span></div>
    <div class="next-time"><strong id="nextSlot"></strong><span id="nextChange"></span></div>
  </section>
  <nav aria-label="Stage controls">
    <button id="prev" aria-label="Previous cue" aria-keyshortcuts="ArrowLeft"><svg viewBox="0 0 24 24"><path d="M6 5v14M19 5 9 12l10 7z"/></svg><span>Previous</span></button>
    <button id="toggle" aria-keyshortcuts="Space"><svg viewBox="0 0 24 24"><path id="symbol"/></svg><span id="action"></span></button>
    <button id="next" aria-keyshortcuts="ArrowRight"><span id="forward"></span><svg viewBox="0 0 24 24"><path d="M18 5v14M5 5l10 7-10 7z"/></svg></button>
  </nav>
</div>
<dialog id="picker" aria-labelledby="listTitle">
  <div class="dialog-head"><h2 id="listTitle">Cue list</h2><button id="close">Close</button></div>
  <p>Choose a cue to load its full time, then press Start cue. Times are planned. +1d means the next day.</p>
  <div id="items"></div>
</dialog>
<noscript>Enable JavaScript to run the stage timer.</noscript>
<script type="application/json" id="data">${data}</script>
<script>(${run.toString()})();</script>
</body>
</html>`;
  }

  // This entire function travels with the file. Do not close over module state.
  function run() {
    "use strict";
    const el = id => document.getElementById(id);
    const put = (id, text) => { el(id).textContent = text; };
    const { title, cues, next } = JSON.parse(el("data").textContent);
    const two = n => String(n).padStart(2, "0");
    function clock(minute) {
      const days = Math.floor(minute / 1440);
      return two(Math.floor(minute / 60) % 24) + ":" + two(minute % 60) + (days ? " +" + days + "d" : "");
    }
    const slot = cue => clock(cue.time) + " – " + clock(cue.time + cue.duration);
    function change(cue) {
      const cut = cue.length - cue.duration;
      if (cut) return (cut > 0 ? "Cut " : "Added ") + Math.abs(cut) + " min · " +
        cue.length + " → " + cue.duration + " min";
      return (cue.locked ? "Locked" : cue.fixed ? "Fixed" : "Unchanged") + " · " + cue.duration + " min";
    }
    function duration(seconds) {
      const h = Math.floor(seconds / 3600);
      return (h ? h + ":" : "") + two(Math.floor(seconds / 60) % 60) + ":" + two(seconds % 60);
    }
    document.title = title + " · Cutline Stage";
    put("title", title);

    let index = next;
    let mode = "ready", elapsed = 0, started = 0;
    const progress = () => elapsed + (mode === "running" ? performance.now() - started : 0);
    const picker = el("picker");

    function tick() {
      if (mode === "done") return;
      const total = cues[index].duration * 60000;
      const remaining = total - progress();
      const over = remaining <= 0 && mode !== "ready";
      const seconds = over ? Math.floor(-remaining / 1000) : Math.ceil(remaining / 1000);
      const label = duration(seconds);
      const value = (over ? "+" : "") + label;
      if (el("timer").textContent !== value) put("timer", value);
      el("timer").classList.toggle("wide", label.length > 5);
      const state = mode === "ready" ? "Ready" : mode === "paused" ?
        (over ? "Paused · over" : "Paused") : over ? "Over time" : "Remaining";
      if (state !== el("state").textContent) put("state", state);
      const tone = over ? "over" : mode === "paused" ? "paused" :
        mode === "running" && remaining <= 60000 ? "last" : "normal";
      if (document.body.dataset.tone !== tone) document.body.dataset.tone = tone;
      el("bar").style.transform = "scaleX(" + (total ? Math.max(0, remaining / total) : 0) + ")";
    }

    function controls() {
      const running = mode === "running", done = mode === "done";
      put("action", done ? "Replay last" : running ? "Pause" : mode === "paused" ? "Resume" : "Start cue");
      el("symbol").setAttribute("d", running ? "M7 5v14M17 5v14" : "M6 4l13 8-13 8z");
      el("prev").disabled = index === 0 && !done;
      el("next").disabled = done;
      put("forward", index === cues.length - 1 ? "End show" : "Next cue");
      put("hint", done ? "Choose a cue to run it again." : mode === "ready" ?
        "Start on your signal. Advance manually." : mode === "paused" ?
        "Clock held. Changing cue resets its timer." : "Advance manually. The clock counts up past zero.");
      tick();
    }

    function display() {
      const current = cues[index], next = cues[index + 1];
      put("position", "Cue " + two(index + 1) + " / " + two(cues.length));
      put("slot", slot(current));
      put("name", current.name);
      put("owner", current.owner);
      put("change", change(current));
      el("change").classList.toggle("cut", current.length !== current.duration);
      put("budget", current.duration + " min planned");
      put("nextLabel", next ? "Up next · " + two(index + 2) : "Finish");
      put("nextName", next ? next.name : "End of show");
      put("nextOwner", next ? next.owner : "");
      put("nextSlot", next ? slot(next) : clock(current.time + current.duration));
      put("nextChange", next ? change(next) : "");
      el("nextChange").classList.toggle("cut", !!next && next.length !== next.duration);
      controls();
    }

    function select(i, nextMode) {
      if (i < 0 || i >= cues.length) return;
      index = i;
      mode = nextMode;
      elapsed = 0;
      started = performance.now();
      display();
    }
    function toggle() {
      if (mode === "done") return select(index, "ready");
      if (mode === "running") {
        elapsed = progress();
        mode = "paused";
      } else {
        started = performance.now();
        mode = "running";
      }
      controls();
    }
    function move(offset) {
      if (mode === "done") {
        if (offset < 0) select(index, "ready");
        return;
      }
      if (index + offset === cues.length) {
        mode = "done";
        document.body.dataset.tone = "normal";
        put("state", "Show complete");
        put("timer", "00:00");
        put("budget", "");
        el("timer").classList.remove("wide");
        el("bar").style.transform = "scaleX(0)";
        return controls();
      }
      select(index + offset, mode);
    }

    el("toggle").onclick = toggle;
    el("prev").onclick = () => move(-1);
    el("next").onclick = () => move(1);
    el("close").onclick = () => picker.close();
    el("list").onclick = () => {
      const items = el("items");
      items.replaceChildren();
      cues.forEach((cue, i) => {
        const button = document.createElement("button");
        const headline = document.createElement("strong");
        headline.textContent = two(i + 1) + " · " + cue.name + " / " + cue.owner;
        button.append(headline, slot(cue) + " · " + change(cue));
        if (i === index) button.setAttribute("aria-current", "true");
        button.onclick = () => {
          picker.close();
          select(i, "ready");
        };
        items.append(button);
      });
      picker.showModal();
      items.children[index].focus();
    };
    if (!document.fullscreenEnabled) el("full").hidden = true;
    el("full").onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { el("full").hidden = true; }
    };
    document.addEventListener("fullscreenchange", () => {
      const label = document.fullscreenElement ? "Exit full screen" : "Full screen";
      el("full").setAttribute("aria-label", label);
      el("full").title = label;
    });
    document.addEventListener("keydown", event => {
      if (picker.open || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!["Space","ArrowLeft","ArrowRight"].includes(event.code)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === "Space") toggle();
      else move(event.code === "ArrowLeft" ? -1 : 1);
    });
    display();
    setInterval(() => { if (mode === "running") tick(); }, 200);
    document.addEventListener("visibilitychange", tick);
  }

  const styles = `
*{box-sizing:border-box}
[hidden]{display:none!important}
:root{color-scheme:dark;--ink:#f7f7f4;--base:#111420;--soft:#b6bccc;--line:#373c50;--lime:#d3fa83;--warm:#ffaa84;
  font:16px/1.35 "Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums;background:var(--base);color:var(--ink)}
body{margin:0;--signal:var(--lime)}
body[data-tone="last"]{--signal:#ffda77}
body[data-tone="paused"]{--signal:#b4c4ff}
body[data-tone="over"]{--signal:#ff896e}
button{cursor:pointer;font:inherit;font-weight:650;display:flex;align-items:center;justify-content:center;
  border:1px solid var(--line);border-radius:12px;gap:.55em;background:#202536;color:var(--ink);
  padding:.65em 1em;min-height:44px;touch-action:manipulation}
button:focus-visible{outline:3px solid #fff;outline-offset:3px}
button:disabled{opacity:.36;cursor:default}
@media(hover:hover){button:hover:not(:disabled){filter:brightness(1.18)}}
button:active:not(:disabled){transform:translateY(1px)}
svg{flex:none}
button svg,.owner svg{width:1.18em;height:1.18em;stroke:currentColor;fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
#stage{max-width:2400px;margin:auto;min-height:100vh;min-height:100svh;display:grid;
  grid-template-rows:auto 1fr auto auto;padding:0 4.6vw max(3.6vh,env(safe-area-inset-bottom))}
header,.brand,.cue-line,.owner,.timer-meta,nav,.dialog-head{display:flex;align-items:center}
header{border-bottom:1px solid var(--line);gap:clamp(8px,1vw,28px);padding:clamp(14px,2.6vh,42px) 0}
.brand{gap:.4em;font-weight:750;font-size:clamp(21px,1.85vw,44px);letter-spacing:-.055em}
.brand svg{width:1.35em;height:1.35em}
#title{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--soft);
  border-left:1px solid var(--line);padding-left:1.2em;margin-left:.4em;font-size:clamp(16px,1.35vw,30px)}
header button{font-size:clamp(15px,1.2vw,28px);background:transparent}
#full{padding-inline:.75em}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:4vw;padding:5vh 0}
h1,h2,p{margin:0}
#current,.next-title,.next-time{min-width:0;overflow-wrap:anywhere}
.cue-line{flex-wrap:wrap;gap:.65em 1em;color:var(--soft);font-size:clamp(16px,1.55vw,36px);font-weight:600}
#position{font-weight:750;color:var(--ink)}
#position:before{content:"";display:inline-block;width:.45em;height:.9em;background:var(--lime);transform:skew(-18deg);margin:0 .55em 0 .1em}
h1{font-size:clamp(44px,min(5.5vw,11vh),138px);font-weight:720;line-height:1.05;letter-spacing:-.05em;margin:.32em 0}
.owner{gap:.45em;font-size:clamp(22px,2.1vw,50px);color:#d5d9e6}
.change{display:inline-block;font-size:clamp(16px,1.45vw,34px);margin-top:1em;color:var(--soft);font-weight:600}
.cut,.change.cut{color:var(--warm)}
#counter{container-type:inline-size;min-width:0}
.timer-meta{justify-content:space-between;gap:8px;flex-wrap:wrap;color:var(--soft);font-size:clamp(16px,1.5vw,32px)}
#state{color:var(--signal)}
#timer{font-family:Arial,sans-serif;display:block;white-space:nowrap;line-height:1;font-weight:700;letter-spacing:-.065em;
  margin:.05em 0 .12em -.04em;color:var(--signal);font-size:14vw;font-size:37cqw}
#timer.wide{font-size:9vw;font-size:24cqw}
body[data-tone="over"] #timer{font-size:11vw;font-size:30cqw}
body[data-tone="over"] #timer.wide{font-size:8vw;font-size:21cqw}
.rail{position:relative;height:clamp(8px,1.5vh,24px);background:#303549;border-radius:3px;overflow:hidden}
.rail:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 2px),var(--base) calc(5% - 2px) 5%)}
#bar{background:var(--signal);height:100%;transform-origin:left}
#hint{font-size:clamp(14px,1.2vw,26px);color:var(--soft);margin-top:1em}
#upcoming{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:3vw;
  background:#1c2131;border-left:5px solid #9caeff;border-radius:0 14px 14px 0;padding:clamp(18px,3vh,46px) 2.2vw}
#nextLabel{font-weight:700;color:#bac8ff;font-size:clamp(17px,1.55vw,36px)}
h2{font-size:clamp(23px,2.55vw,60px);letter-spacing:-.035em;line-height:1.15}
#nextOwner,#nextChange{display:block;margin-top:.3em;font-size:clamp(16px,1.45vw,32px)}
#nextOwner,#nextChange:not(.cut){color:var(--soft)}
.next-time{text-align:right;font-size:clamp(18px,1.75vw,38px)}
nav{justify-content:center;gap:1vw;padding-top:3.6vh}
nav button{flex:1;font-size:clamp(19px,1.7vw,40px);min-height:clamp(60px,9vh,122px)}
#toggle{flex:1.4;background:var(--lime);border-color:var(--lime);color:#161e13}
#symbol{stroke-width:3;fill:currentColor}
dialog{width:min(680px,94vw);max-height:88vh;max-height:88dvh;background:#171b29;color:var(--ink);
  border:1px solid #404861;border-radius:16px;padding:0 18px 18px}
dialog::backdrop{background:#060812c9}
.dialog-head{position:sticky;top:0;background:#171b29;padding:16px 0;justify-content:space-between;z-index:1}
dialog p{margin-bottom:12px;color:var(--soft);font-size:15px}
#items{display:grid;gap:8px}
#items button{display:block;text-align:left;overflow-wrap:anywhere;min-width:0;padding:13px;font-size:14px;color:#c6ccdf;scroll-margin-top:84px}
#items strong{display:block;font-size:18px;margin-bottom:4px;color:var(--ink)}
#items [aria-current]{border-color:var(--lime);color:var(--lime)}
@media(max-width:760px) and (orientation:portrait), (max-width:540px){
  #stage{padding-inline:5vw;padding-bottom:max(18px,env(safe-area-inset-bottom))}
  header{display:grid;grid-template-columns:1fr auto auto;padding:12px 0;gap:8px}
  header button{padding-inline:10px}
  #title{grid-column:1/-1;grid-row:2;border:0;margin:0;padding:0;font-size:14px}
  main{grid-template-columns:minmax(0,1fr);gap:clamp(20px,3.8vh,42px);align-content:center;padding:3.5vh 0}
  .cue-line{font-size:clamp(14px,3.8vw,22px);gap:5px .7em}
  h1{font-size:clamp(34px,9.3vw,70px)}
  .owner{font-size:clamp(18px,5vw,30px)}
  .change{font-size:16px;margin-top:.45em}
  #hint{font-size:13px;margin-top:.7em}
  #timer{font-size:32vw;font-size:min(36cqw,16vh)}
  #timer.wide{font-size:23cqw}
  #upcoming{grid-template-columns:minmax(0,1fr);gap:7px;padding:14px 15px}
  #nextLabel{font-size:15px}
  #nextOwner,#nextChange{font-size:15px;margin-top:2px}
  .next-time{font-size:15px;text-align:left}
  nav{gap:6px;padding-top:16px}
  nav button{font-size:clamp(13px,3.7vw,20px);padding:9px 3px;min-height:56px;gap:4px}
  nav button:not(#toggle){flex-direction:column;gap:1px}
  #next svg{order:-1}
  #toggle{flex:1.4}
}
@media(max-width:540px) and (max-height:740px){
  #stage{padding-bottom:max(10px,env(safe-area-inset-bottom))}
  header{padding:6px 0;gap:4px 8px}
  main{padding:12px 0;gap:14px}
  h1{font-size:clamp(28px,8vw,38px);margin:.2em 0}
  .change{font-size:14px;margin-top:4px}
  #timer{font-size:min(36cqw,14vh)}
  #hint{margin-top:6px;font-size:12px}
  #upcoming{padding:10px 12px;gap:4px}
  h2{font-size:20px}
  #nextOwner,#nextChange,.next-time{font-size:14px}
  nav{padding-top:10px}
  nav button{min-height:50px;padding:5px 3px}
}
@media(max-height:560px) and (min-width:541px){
  #stage{padding:0 3vw 10px}
  header{padding:6px 0}
  main{padding:8px 0}
  h1{font-size:clamp(30px,5vw,50px);margin:.2em 0}
  .owner{font-size:17px}
  .cue-line,.change,#nextOwner,#nextChange,.timer-meta,#nextLabel,.next-time{font-size:14px}
  .change,#hint{margin-top:6px}
  #hint{font-size:12px}
  #timer{font-size:min(37cqw,25vh)}
  #upcoming{padding:10px 14px;gap:14px}
  h2{font-size:19px}
  nav{padding-top:10px}
  nav button{min-height:46px;font-size:16px}
}
@media(max-width:355px){.brand{font-size:18px}header button{font-size:13px;padding-inline:7px}.cue-line{font-size:13px}}
`;
  const api = { exportHtml };
  root.Stage = api;
  if (typeof module !== "undefined") module.exports = api;
})(globalThis);
