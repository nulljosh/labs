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
