import assert from "node:assert/strict";
import test from "node:test";
import { away, buyToy, format, fresh, learnNext, NAPS, napCost, newRibbons, offer, parseSave, perSecond, power, takeNap, toyCost, TOYS, wait } from "./economy.ts";

test("buying takes the price, adds the toy and raises the next price", () => {
  assert.equal(buyToy({ ...fresh(), purrs: 14.9 }, "wool"), null);
  const after = buyToy({ ...fresh(), purrs: 20 }, "wool")!;
  assert.equal(after.purrs, 5);
  assert.equal(after.toys.wool, 1);
  assert.equal(perSecond(after), 1);
  assert.equal(toyCost("wool", 1), 18);
});

test("techniques are learned in order and stop at the last one", () => {
  assert.equal(learnNext({ ...fresh(), purrs: 59 }), null);
  assert.equal(learnNext({ ...fresh(), purrs: 60 })!.technique, 1);
  assert.equal(learnNext({ ...fresh(), purrs: 1e12, technique: 5 }), null);
});

test("a broken save never breaks the game", () => {
  for (const raw of [null, "", "{", "null", "3", "[]"]) assert.deepEqual(parseSave(raw), fresh());
  const odd = parseSave('{"purrs":-4,"technique":99,"toys":{"wool":2.7,"box":"x"},"muted":"yes","tucked":1}');
  assert.deepEqual(odd, { ...fresh(), technique: 5, toys: { ...fresh().toys, wool: 2 }, ribbons: ["toy", "trained"] });
  const real = { ...fresh(), purrs: 12.5, technique: 2, muted: true, tucked: true, name: "Miso", ribbons: ["scratch", "biscuits"], naps: 0, seen: 1_700_000_000_000 };
  assert.deepEqual(parseSave(JSON.stringify(real)), real);
});

test("a ribbon is won once and kept after the purrs are spent", () => {
  assert.deepEqual(newRibbons(fresh()), []);
  assert.deepEqual(newRibbons(fresh(), "mittens"), ["mittens"]);
  assert.deepEqual(newRibbons({ ...fresh(), purrs: 1e6 }), ["scratch", "million"]);
  assert.deepEqual(newRibbons({ ...fresh(), purrs: 1e6, ribbons: ["scratch", "million"] }, "scratch"), []);
  assert.deepEqual(parseSave('{"purrs":0,"ribbons":["million","million","nope",3]}').ribbons, ["million"]);
  assert.deepEqual(parseSave('{"purrs":5,"ribbons":"million"}').ribbons, ["scratch"]);
});

test("a stored name is trimmed, kept short and never cut through an emoji", () => {
  assert.equal(parseSave('{"purrs":0}').name, "");
  assert.equal(parseSave('{"name":7}').name, "");
  assert.equal(parseSave('{"name":"  Mr Paws "}').name, "Mr Paws");
  assert.equal(parseSave(JSON.stringify({ name: "🐈".repeat(20) })).name, "🐈".repeat(16));
});

test("the wait for a price is rounded up, and there is none without toys", () => {
  const save = { ...fresh(), toys: { ...fresh().toys, wool: 2 } };
  assert.equal(wait(fresh(), 60), null);
  assert.deepEqual([1, 60, 121, 7_300, 400_000].map((cost) => wait(save, cost)), ["1 second", "30 seconds", "2 minutes", "2 hours", "3 days"]);
});

test("numbers stay short", () => {
  assert.deepEqual([0.2, 1300, 14_000, 160_000, 279_841, 2_000_000].map(format), ["0.2", "1300", "14,000", "160K", "280K", "2M"]);
});

test("toys earn while you are away, for up to eight hours", () => {
  const now = 1_800_000_000_000;
  const gone = (seconds: number) => away({ ...fresh(), toys: { ...fresh().toys, wand: 2 }, seen: now - seconds * 1_000 }, now);
  assert.deepEqual([59, 60, 3_600, 8 * 3_600, 90 * 86_400, -3_600].map(gone), [0, 600, 36_000, 288_000, 288_000, 0]);
  assert.equal(away({ ...fresh(), toys: { ...fresh().toys, wand: 2 } }, now), 0, "a save from before there was a date");
});

test("a nap starts him over, keeps what is his and doubles every purr", () => {
  const ready = { ...fresh(), purrs: 21e6, technique: 5, toys: { ...fresh().toys, wool: 3 }, muted: true, tucked: true, name: "Miso", ribbons: ["scratch" as const] };
  assert.equal(takeNap({ ...ready, purrs: 19e6 }), null);
  assert.equal(takeNap({ ...ready, technique: 4 }), null);
  const woken = takeNap(ready)!;
  assert.deepEqual(woken, { ...fresh(), muted: true, tucked: true, name: "Miso", ribbons: ["scratch"], naps: 1 });
  assert.equal(power(woken), 2);
  assert.equal(offer(woken, TOYS[1]).rate, 10);
  assert.equal(perSecond({ ...woken, toys: { ...woken.toys, wand: 1 } }), 10);
  assert.deepEqual(newRibbons(woken), ["nap"]);
  assert.equal(napCost({ ...ready, naps: 1 }), 80e6);
  assert.equal(takeNap({ ...ready, purrs: 1e15, naps: NAPS }), null);
  assert.deepEqual([99, -1, 2.5, "3"].map((naps) => parseSave(JSON.stringify({ naps })).naps), [NAPS, 0, 2, 0]);
});
