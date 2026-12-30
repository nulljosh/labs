import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const grab = re => html.match(re)[0];
const src = [
  grab(/var LAYERS = \[[\s\S]*?\];/),
  grab(/var QUESTIONS = \[[\s\S]*?\];/),
  grab(/function tally\(a\) \{[\s\S]*?\n\}/),
  grab(/function concerns\(a\) \{[\s\S]*?\n\}/),
].join("\n");
const ctx = {};
vm.runInNewContext(src + "\nthis.LAYERS=LAYERS;this.QUESTIONS=QUESTIONS;this.tally=tally;this.concerns=concerns;", ctx);
const { LAYERS, QUESTIONS, tally, concerns } = ctx;

test("every question belongs to a layer", () => {
  const ids = new Set(LAYERS.map(l => l.id));
  for (const q of QUESTIONS) assert.ok(ids.has(q.layer), q.layer);
});

test("tally counts totals, answered and concerns", () => {
  const empty = tally([]);
  assert.equal(Object.values(empty).reduce((s, t) => s + t.total, 0), QUESTIONS.length);
  const allBad = tally(QUESTIONS.map(q => q.bad));
  for (const t of Object.values(allBad)) { assert.equal(t.answered, t.total); assert.equal(t.concerns, t.total); }
});

test("concerns returns only bad answers", () => {
  const a = QUESTIONS.map(q => q.bad); a[0] = "__other__";
  assert.equal(concerns(a).length, QUESTIONS.length - 1);
});

// room planner logic, from room-logic.js
const roomJs = readFileSync(new URL("./room-logic.js", import.meta.url), "utf8");
const room = {};
vm.runInNewContext(roomJs + "\nthis.clean=clean;this.notes=notes;this.order=order;this.spread=spread;this.bounds=bounds;", room);
const said = (w, d, items) => room.notes(w, d, room.clean({ w, d, items }).items).map(n => n.text).join("|");
const door = { t: "door", x: 9, y: 12 };

test("room: things stay inside, doors stick to a wall, junk is dropped", () => {
  const r = room.clean({ w: 10, d: 10, items: [{ t: "bed", x: 99, y: -5 }, { t: "door", x: 5, y: 9 }, { t: "<img>" }, { t: "toString" }] });
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].x, 7.5);
  assert.equal(r.items[0].y, 3.5);
  assert.equal(r.items[1].y, 10);
});

test("room: commanding bed passes, feet to the door does not", () => {
  assert.match(said(11, 12, [door, { t: "bed", x: 3, y: 3.5 }]), /Bed is in the commanding/);
  assert.match(said(11, 12, [door, { t: "bed", x: 8.5, y: 3.5 }]), /feet point straight out/);
});

test("room: desk with its back to the door, and a mirror on the bed", () => {
  assert.match(said(11, 12, [door, { t: "desk", x: 8.5, y: 2.5, r: 2 }]), /door is behind you/);
  assert.match(said(11, 12, [door, { t: "bed", x: 3, y: 3.5 }, { t: "mirror", x: 0, y: 4 }]), /mirror reflects the bed/);
});

test("room: a pillow is drawn after the mattress under it", () => {
  const mattress = [0, 0, 5, 7, 0, 2], pillow = [1, 1, 2, 2, 2, 3];
  assert.equal(room.order([pillow, mattress])[0], mattress);
});

test("scan: wall and distance along it become a spot in the room", async () => {
  const { layout } = await import("./functions/scan.js");
  const [bed, desk, chair] = layout({ w: 14, d: 10, items: [{ t: "bed", wall: "far", along: 0.75 }, { t: "desk", wall: "right", along: 0.8 }, { t: "chair", wall: "left", along: 0 }, { t: "tv", wall: "roof" }] }).items;
  assert.deepEqual([bed.x, bed.y, bed.r], [10.5, 0, 0]);
  assert.deepEqual([desk.x, desk.y, desk.r], [14, 8, 3]);
  assert.deepEqual([chair.x, chair.y, chair.r], [0, 10, 3]);
});

test("room: a scan's overlapping furniture gets slid apart", () => {
  const { w, d, items } = room.clean({ w: 14, d: 13, items: [{ t: "bed", x: 7, y: 0 }, { t: "stand", x: 7, y: 0 }, { t: "dresser", x: 6, y: 0 }, { t: "desk", x: 14, y: 8, r: 3 }, { t: "door", x: 14, y: 9 }] });
  const b = room.spread(items, w, d).map(room.bounds);
  assert.doesNotMatch(room.notes(w, d, items).map(n => n.text).join(), /blocks the doorway/);
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(b[i][2] - b[j][0] < .3 || b[j][2] - b[i][0] < .3);
});

// whole house, from house-logic.js
const home = {};
vm.runInNewContext(roomJs + readFileSync(new URL("./house-logic.js", import.meta.url), "utf8") + "\nObject.assign(this,{cleanHouse,passages,stand,climb,stairsOf,houseNotes,improve,notes});", home);
const pair = home.cleanHouse({ rooms: [
  { name: "Entry", x: 0, y: 0, w: 10, d: 14, items: [{ t: "door", x: 5, y: 14 }, { t: "arch", x: 5, y: 0 }, { t: "stairs", x: 5, y: 6, r: 0 }] },
  { name: "Kitchen", x: 0, y: -12, w: 10, d: 12, items: [{ t: "stove", x: 3, y: 1 }, { t: "sink", x: 6, y: 1 }] },
] });

test("house: an opening joins two rooms, and only the opening lets you through", () => {
  const ways = home.passages(pair);
  assert.equal(ways.find(p => p.it.t === "arch").j, 1);
  assert.equal(ways.find(p => p.it.t === "door").j, -1);
  assert.ok(home.stand(pair, 0, 5, 0));
  assert.ok(!home.stand(pair, 0, 1, 0));
  assert.ok(!home.stand(pair, 0, 5, 14));
});

test("house: stairs climb toward their back, and house problems are found", () => {
  const [s] = home.stairsOf(pair);
  assert.ok(home.climb(s, 5, 11.5) < .1 && home.climb(s, 5, .5) > .9);
  const said = home.houseNotes(pair).map(n => n.text).join("|");
  assert.match(said, /stairs face the front door/);
  assert.match(said, /stove touches the sink/);
});

test("house: fix finds a better layout without piling things up", () => {
  const r = room.clean({ w: 12, d: 13, items: [{ t: "door", x: 6, y: 13 }, { t: "bed", x: 6, y: 3.5 }, { t: "desk", x: 9.5, y: 11, r: 0 }] });
  const bad = x => home.notes(x.w, x.d, x.items).filter(n => n.bad).length;
  const { room: better, moved } = home.improve(r);
  assert.ok(bad(better) < bad(r), bad(r) + " to " + bad(better));
  assert.ok(moved.length);
});

test("house: junk is dropped and colours are checked", () => {
  const h = home.cleanHouse({ rooms: [{ name: "x".repeat(99), x: 1e9, f: 9, wall: "red;}", items: [{ t: "bed", c: "#112233" }, { t: "couch", c: "url(x)" }] }] });
  assert.equal(h.rooms[0].name.length, 30);
  assert.equal(h.rooms[0].wall, undefined);
  assert.equal(h.rooms[0].items[0].c, "#112233");
  assert.equal(h.rooms[0].items[1].c, undefined);
});

test("house: a route goes through the opening and round the furniture", () => {
  vm.runInNewContext("this.route = route", home);
  const path = home.route(pair, [0, 1]);
  assert.equal(path.at(-1).room, 1);
  assert.ok(path.every((p, i) => !i || Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y) < .8));
});
