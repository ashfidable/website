import assert from "node:assert/strict";
import { test } from "node:test";
import { seasonOn } from "../src/lib/seasons.ts";

const seasons = {
  halloween: { start: "10-15", end: "11-01" },
  christmas: { start: "12-01", end: "01-06" },
};
const on = (month, day) => seasonOn(seasons, new Date(2026, month - 1, day, 12));

test("a season includes its first and last day", () => {
  assert.equal(on(10, 14), undefined);
  assert.equal(on(10, 15), "halloween");
  assert.equal(on(11, 1), "halloween");
  assert.equal(on(11, 2), undefined);
});

test("a season can run over New Year", () => {
  assert.equal(on(11, 30), undefined);
  assert.equal(on(12, 1), "christmas");
  assert.equal(on(12, 31), "christmas");
  assert.equal(on(1, 1), "christmas");
  assert.equal(on(1, 6), "christmas");
  assert.equal(on(1, 7), undefined);
});
