"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {execFileSync} = require("node:child_process");
const {join} = require("node:path");
const {alternatives, schedule, clock} = require("../timing.js");
const cuts = plan => plan.rows.map(row => row.cut);
const cli = join(__dirname, "../scenario.cjs");
const run = (mode, input) => JSON.parse(execFileSync(process.execPath, [cli, mode, "--json"], {
  input: input && JSON.stringify(input), encoding: "utf8"
}));

test("midnight and an infeasible deadline use the same hard limits", () => {
  const open = run("midnight");
  const blocked = run("blocked");
  assert.equal(clock(open[0].plan.rows[2].time), "00:02 +1d");
  const byName = new Map(open.map(option => [option.name, option.plan]));
  assert.deepEqual(cuts(byName.get("Priority first")), [0,0,0,0,4,5,1]);
  assert.deepEqual(cuts(byName.get("Fewest changes")), [0,0,0,6,0,4,0]);
  assert.equal(clock(byName.get("Priority first").finish), "00:40 +1d");
  const best = blocked[0];
  assert.equal(best.plan.available, 6);
  assert.equal(best.plan.late, 4);
  assert.equal(clock(best.plan.finish), "00:44 +1d");
  assert.match(best.reason, /Need 10 min.*only 6 min.*00:44 \+1d.*4 min late/);
  assert.deepEqual(blocked.map(o => o.plan.late), [4, 6, 10]);
  for (const {plan} of blocked) {
    assert.equal(plan.rows[3].cut, 0);
    assert.equal(plan.rows[5].cut, 0);
  }
});

test("stdin, equal-priority sharing, optional time tradeoff and plan isolation", () => {
  const show = {start:80, stop:100, next:0, delay:4, cues:[
    {length:5,min:2,priority:1}, {length:5,min:3,priority:1}, {length:10,min:2,priority:9}
  ]};
  const options = alternatives(show);
  assert.deepEqual(run("--stdin",show),options);
  assert.deepEqual(cuts(options.find(o => o.name === "Priority first").plan), [2,2,0]);
  options[0].plan.rows[0].length = 100;
  assert.equal(show.cues[0].length, 5);
  assert.equal(options[1].plan.rows[0].length, 5);
  const later = alternatives({...show,delay:8});
  const hold = later.find(o => o.name === "Keep top priority");
  assert.deepEqual(cuts(hold.plan), [3,2,0]);
  assert.equal(hold.plan.late, 3);
  assert.equal(later[0].plan.late, 0);
});

test("the moderator and portable stage clock receive the same decision", () => {
  const {show} = require("../midnight.js");
  const {sheet} = require("../crew.js");
  const {exportHtml} = require("../stage.js");
  const event = show();
  const options = alternatives(event);
  const {name, plan} = options.find(o => o.name === "Priority first");
  const all = sheet(event, null, plan, name);
  const moderator = sheet(event, "Moderator", plan, name);
  assert.equal(moderator.id, all.id);
  assert.notEqual(moderator.id, sheet(event, "Moderator").id);
  assert.deepEqual(moderator.rows.map(r => [r.start, r.end]), [["00:17 +1d","00:27 +1d"]]);
  const html = exportHtml({title: [event.name, name, all.id].join(" / "), rows: plan.rows});
  const data = html => JSON.parse(html.match(/<script type="application\/json" id="data">([^<]+)</)[1]);
  const {cues, next} = data(html);
  assert.equal(next, event.next);
  const onTime = {...event, delay: 0, next: 3};
  const reset = exportHtml({title: event.name, rows: schedule(onTime).rows, next: onTime.next});
  assert.equal(data(reset).next, 3);
  assert.equal(cues.length, event.cues.length);
  assert.deepEqual(cues.slice(event.next).map(c => [c.name, c.owner, clock(c.time), c.duration]),
    all.rows.map(r => [r.name, r.owner, r.start, r.duration]));
  event.cues[5].priority = 4;
  const revised = alternatives(event).find(o => o.name === name);
  assert.deepEqual(revised.plan.rows.slice(3).map(r => r.duration), [6,5,8,4]);
  assert.equal(revised.plan.finish, plan.finish);
  assert.notEqual(sheet(event, null, revised.plan, name).id, all.id);
});

test("a buffer or no legal cuts yields exactly one plan", () => {
  const show = {start:60, stop:80, next:1, delay:4, cues:[
    {length:4,min:1}, {length:5,min:5}, {length:6,min:2,locked:true}
  ]};
  assert.equal(alternatives(show).length,1);
  assert.equal(alternatives(show)[0].plan.late,0);
  const blocked = alternatives({...show,delay:8});
  assert.equal(blocked.length,1);
  assert.equal(blocked[0].plan.late,3);
  assert.match(blocked[0].reason,/No on-time plan/);
});

// Enumerate tiny schedules independently, including every legal over-cut.
// The first plan must achieve the smallest shortfall with no wasted cuts.
test("exhaustive small cases cover both time bounds and preservation choices", () => {
  const edits = vector => vector.filter(Boolean).length;
  const sum = vector => vector.reduce((a,b) => a+b,0);
  const lex = (a,b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]-b[i];
    return 0;
  };
  for (let mask=0; mask<27; mask++) {
    const capacity = [0,1,2].map(i => Math.floor(mask / 3**i) % 3);
    const cues = [{length:3,min:1}, {length:4,min:1,locked:true},
      ...capacity.map((n,i) => ({length:3,min:3-n,priority:[2,0,1][i]}))];
    const legal = [];
    for (let a=0;a<=capacity[0];a++)
      for (let b=0;b<=capacity[1];b++)
        for (let c=0;c<=capacity[2];c++) legal.push([0,0,a,b,c]);
    for (let delay=0;delay<=9;delay++) {
      const show = {start:1430,stop:1447,next:1,delay,cues};
      const source = structuredClone(show);
      const plans = alternatives(show);
      assert.deepEqual(plans[0].plan,schedule(show));
      const late = v => Math.max(0,1430+16+delay-sum(v)-1447);
      legal.sort((a,b) => late(a)-late(b) || sum(a)-sum(b));
      const optimal = legal.filter(v => sum(v)===sum(legal[0]));
      assert.equal(plans[0].plan.late,late(legal[0]));
      const vectors = plans.map(o => cuts(o.plan));
      const keys = new Set(vectors.map(v => v.join()));
      assert.equal(keys.size,plans.length);
      assert.ok(keys.has("0,0,0,0,0"));
      for (const order of [[2,3,4],[4,3,2],[2,4,3]]) {
        const sorted = optimal.slice().sort((a,b) => lex(order.map(i => a[i]),order.map(i => b[i])));
        assert.ok(keys.has(sorted[0].join()));
      }
      assert.ok(vectors.some(v => sum(v)===sum(legal[0]) && edits(v)===Math.min(...optimal.map(edits))));
      for (const {name,reason,plan} of plans) {
        assert.ok(name && reason);
        assert.deepEqual(Object.keys(plan),Object.keys(schedule(show)));
        assert.ok(legal.some(candidate => !lex(candidate,cuts(plan))));
        let time=show.start;
        plan.rows.forEach((r,i) => {
          if (i===show.next) time+=delay;
          assert.equal(r.time,time);
          assert.equal(r.duration,cues[i].length-r.cut);
          time+=r.duration;
        });
        assert.equal(time,plan.finish);
        assert.equal(plan.available,sum(capacity));
        assert.equal(plan.saved,sum(cuts(plan)));
        assert.equal(plan.late,late(cuts(plan)));
        assert.ok(plan.saved<=sum(legal[0]));
      }
      assert.deepEqual(show,source);
    }
  }
});
