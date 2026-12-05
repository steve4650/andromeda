import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getFirstSundayOfAdvent, isAdventSeason } from "../src/utils/advent.ts";

describe("getFirstSundayOfAdvent", () => {
  it("computes First Sunday of Advent for all 7 Christmas days of week", () => {
    assert.deepEqual(getFirstSundayOfAdvent(2022), { month: 11, day: 27 }); // Dec 25 Sun
    assert.deepEqual(getFirstSundayOfAdvent(2023), { month: 12, day: 3 }); // Dec 25 Mon
    assert.deepEqual(getFirstSundayOfAdvent(2024), { month: 12, day: 1 }); // Dec 25 Wed
    assert.deepEqual(getFirstSundayOfAdvent(2025), { month: 11, day: 30 }); // Dec 25 Thu
    assert.deepEqual(getFirstSundayOfAdvent(2026), { month: 11, day: 29 }); // Dec 25 Fri
    assert.deepEqual(getFirstSundayOfAdvent(2027), { month: 11, day: 28 }); // Dec 25 Sat
    assert.deepEqual(getFirstSundayOfAdvent(2029), { month: 12, day: 2 }); // Dec 25 Tue
  });
});

describe("isAdventSeason", () => {
  it("returns false before First Sunday of Advent in Eastern Time", () => {
    assert.equal(isAdventSeason(new Date("2026-11-28T23:59:59-05:00")), false);
    assert.equal(isAdventSeason(new Date("2026-06-15T12:00:00-04:00")), false);
  });

  it("returns true starting at 00:00 ET on First Sunday of Advent", () => {
    assert.equal(isAdventSeason(new Date("2026-11-29T00:00:00-05:00")), true);
    assert.equal(isAdventSeason(new Date("2026-12-04T18:47:12-06:00")), true);
  });

  it("returns true until 3:59:59 PM ET on 12/24 and false starting at 4:00 PM ET on 12/24", () => {
    assert.equal(isAdventSeason(new Date("2026-12-24T15:59:59-05:00")), true);
    assert.equal(isAdventSeason(new Date("2026-12-24T16:00:00-05:00")), false);
    // 3:30 PM Central Time is 4:30 PM Eastern Time on 12/24 -> false
    assert.equal(isAdventSeason(new Date("2026-12-24T15:30:00-06:00")), false);
    assert.equal(isAdventSeason(new Date("2026-12-25T00:00:00-05:00")), false);
  });

  it("handles years where First Sunday of Advent falls in December", () => {
    assert.equal(isAdventSeason(new Date("2023-12-02T23:59:59-05:00")), false);
    assert.equal(isAdventSeason(new Date("2023-12-03T00:00:00-05:00")), true);
    assert.equal(isAdventSeason(new Date("2023-12-24T15:59:59-05:00")), true);
    assert.equal(isAdventSeason(new Date("2023-12-24T16:00:00-05:00")), false);
  });

  it("returns false for invalid dates", () => {
    assert.equal(isAdventSeason(new Date("invalid")), false);
  });
});
