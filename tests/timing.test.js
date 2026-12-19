const test = require("node:test");
const assert = require("node:assert/strict");
const { clock, schedule } = require("../timing");

const cues = [[5, 5], [10, 10], [15, 15], [12, 6], [10, 6], [8, 6]]
  .map(([length, min]) => ({ length, min }));
const show = { cues, start: 1080, stop: 1140, next: 2, delay: 8 };
test("eight-minute rescue and a protected Q&A", () => {
  const plan = schedule(show);
  assert.deepEqual(plan.rows.map(r => r.cut), [0,0,0,4,3,1]);
  assert.equal(plan.finish, 1140);
  assert.equal(plan.rows[2].time, 1103);
  const locked = structuredClone(show);
  locked.cues[3].locked = true;
  assert.equal(schedule(locked).late, 2);
  assert.equal(schedule(locked).rows[3].cut, 0);
});
test("unused buffer, full lock, midnight and tie breaking", () => {
  assert.equal(schedule({ ...show, stop: 1160 }).saved, 0);
  assert.equal(schedule({ ...show, cues: cues.slice(0, 3), stop: 1110 }).late, 8);
  assert.equal(clock(1452), "00:12 +1d");
  const tied = { start: 0, stop: 4, delay: 1, next: 0, cues: Array(2).fill({length:2,min:1}) };
  assert.deepEqual(schedule(tied).rows.map(r => r.cut), [1,0]);
});
test("conservation, floors, optimum finish and fixed past across 5000 schedules", () => {
  let seed = 9573;
  const rand = n => (seed = seed * 16807 % 2147483647) % n;
  for (let i = 0; i < 5000; i++) {
    const list = Array.from({length: 1 + rand(30)}, () => {
      const length = 1 + rand(120);
      return { length, min: 1 + rand(length), locked: rand(4) === 0 };
    });
    const next = rand(list.length), delay = rand(181);
    const total = list.reduce((s, c) => s + c.length, 0);
    const stop = 900 + total + rand(121) - 60;
    const p = schedule({ cues: list, next, delay, start: 900, stop });
    let cursor = 900, earliest = 900 + delay;
    p.rows.forEach((r, j) => {
      if (j === next) cursor += delay;
      assert.equal(r.time, cursor);
      const floor = j < next || r.locked ? r.length : r.min;
      earliest += floor;
      assert.ok(Number.isInteger(r.duration) && r.duration >= floor && r.duration <= r.length);
      cursor += r.duration;
    });
    assert.equal(cursor, p.finish);
    assert.equal(p.finish, Math.min(900 + total + delay, Math.max(stop, earliest)));
  }
});
