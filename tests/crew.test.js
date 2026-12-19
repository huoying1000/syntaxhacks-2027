const test = require("node:test");
const assert = require("node:assert/strict");
const {sheet, compareLock, bestRelease} = require("../crew");

function night() {
  const cues = [
    ["Briefing", "Host", 5, 1], ["Intro", "Audio", 10, 4],
    ["Films", "Projection", 15, 15], ["Talk", "ALL", 12, 6],
    ["Game", "Host", 10, 6], ["Close", "Projection", 8, 6]
  ].map(([name,owner,length,min]) => ({name,owner,length,min,locked:false}));
  return {name:"Night Shift", start:1420, stop:1480, next:2, delay:8, cues};
}
test("lock and live slip across midnight are visible in every handoff", () => {
  const show = night();
  const initial = sheet(show);
  assert.equal(initial.finish, "00:40 +1d");
  show.cues[3].locked = true;
  const locked = sheet(show);
  assert.equal(locked.verdict, "2 MIN LATE");
  assert.equal(locked.finish, "00:42 +1d");
  show.delay = 11;
  const revised = sheet(show);
  assert.equal(new Set([initial.id,locked.id,revised.id]).size,3);
  assert.equal(revised.verdict, "5 MIN LATE");
  assert.deepEqual(revised.rows.map(r => [r.no,r.start,r.end,r.duration,r.status]), [
    ["03","00:06 +1d","00:21 +1d",15,"Fixed"],
    ["04","00:21 +1d","00:33 +1d",12,"Locked"],
    ["05","00:33 +1d","00:39 +1d",6,"Cut 4 min from 10"],
    ["06","00:39 +1d","00:45 +1d",6,"Cut 2 min from 8"]
  ]);
  assert.deepEqual(revised.roles, ["Projection","ALL","Host"]);
  for (const owner of revised.roles) {
    const copy = sheet(show, owner);
    assert.equal(copy.id, revised.id);
    assert.equal(copy.finish, "00:45 +1d");
    assert.deepEqual(copy.rows, revised.rows.filter(row => row.owner === owner));
    for (const cue of show.cues) {
      assert.equal(copy.text.includes("  " + cue.name + " / "), copy.rows.some(r => r.name === cue.name));
    }
  }
  assert.throws(() => sheet(show,"Audio"),RangeError);
});
test("lock comparison leaves other locks, completed cues and the input untouched", () => {
  const show = night();
  show.cues[4].locked = true;
  const original = structuredClone(show);
  const {before,after} = compareLock(show,3);
  assert.equal(before.late,0);
  assert.equal(after.late,6);
  assert.equal(after.rows[4].duration,10);
  assert.equal(compareLock(show,1),null);
  assert.equal(compareLock(show,2),null);
  assert.deepEqual(show,original);
  show.delay = 18;
  assert.equal(compareLock(show,3).before.late,10);
  assert.equal(compareLock(show,3).after.late,16);
});
test("choose a viable release over the first lock and disclose partial recovery", () => {
  const show = night();
  show.cues[3].min = 11;
  show.cues[3].locked = show.cues[4].locked = true;
  show.delay = 6;
  assert.deepEqual(bestRelease(show,sheet(show).plan), {index:4,finish:1480,late:0,saved:4});
  show.delay = 10;
  assert.deepEqual(bestRelease(show,sheet(show).plan), {index:4,finish:1484,late:4,saved:4});
});
