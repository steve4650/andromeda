import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getFirstSundayOfAdvent,
  getLiturgicalTheme,
  getThirdSundayOfAdvent,
  isAdventSeason,
} from "../src/utils/advent.ts";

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

describe("getThirdSundayOfAdvent", () => {
  it("computes Third Sunday of Advent for all 7 Christmas days of week", () => {
    assert.deepEqual(getThirdSundayOfAdvent(2022), { month: 12, day: 11 });
    assert.deepEqual(getThirdSundayOfAdvent(2023), { month: 12, day: 17 });
    assert.deepEqual(getThirdSundayOfAdvent(2024), { month: 12, day: 15 });
    assert.deepEqual(getThirdSundayOfAdvent(2025), { month: 12, day: 14 });
    assert.deepEqual(getThirdSundayOfAdvent(2026), { month: 12, day: 13 });
    assert.deepEqual(getThirdSundayOfAdvent(2027), { month: 12, day: 12 });
    assert.deepEqual(getThirdSundayOfAdvent(2029), { month: 12, day: 16 });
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
    assert.equal(isAdventSeason(new Date("2026-12-13T12:00:00-05:00")), true);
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

describe("getLiturgicalTheme", () => {
  it("returns null outside Advent and Christmas", () => {
    assert.equal(getLiturgicalTheme(new Date("2026-11-28T23:59:59-05:00")), null);
    assert.equal(getLiturgicalTheme(new Date("2026-06-15T12:00:00-04:00")), null);
    assert.equal(getLiturgicalTheme(new Date("2026-12-26T00:00:00-05:00")), null);
    assert.equal(getLiturgicalTheme(new Date("invalid")), null);
  });

  it("returns purple during Advent outside Gaudete weekend", () => {
    assert.equal(getLiturgicalTheme(new Date("2026-11-29T00:00:00-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-12T15:59:59-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-14T00:00:00-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-24T15:59:59-05:00")), "purple");
  });

  it("returns pink from 4:00 PM ET Saturday before Third Sunday of Advent through end of Sunday ET", () => {
    // 2026 Third Sunday of Advent is Dec 13; Saturday before is Dec 12
    assert.equal(getLiturgicalTheme(new Date("2026-12-12T15:59:59-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-12T16:00:00-05:00")), "pink");
    // 3:00 PM Central Time is 4:00 PM Eastern Time
    assert.equal(getLiturgicalTheme(new Date("2026-12-12T15:00:00-06:00")), "pink");
    assert.equal(getLiturgicalTheme(new Date("2026-12-13T00:00:00-05:00")), "pink");
    assert.equal(getLiturgicalTheme(new Date("2026-12-13T23:59:59-05:00")), "pink");
    // Midnight ET Monday returns to purple (11:00 PM Central Sunday)
    assert.equal(getLiturgicalTheme(new Date("2026-12-13T23:00:00-06:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-14T00:00:00-05:00")), "purple");
  });

  it("returns pink for Third Sunday of Advent when First Sunday is in December", () => {
    // 2023 First Sunday is Dec 3; Third Sunday is Dec 17; Saturday before is Dec 16
    assert.equal(getLiturgicalTheme(new Date("2023-12-16T15:59:59-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2023-12-16T16:00:00-05:00")), "pink");
    assert.equal(getLiturgicalTheme(new Date("2023-12-17T23:59:59-05:00")), "pink");
    assert.equal(getLiturgicalTheme(new Date("2023-12-18T00:00:00-05:00")), "purple");
  });

  it("returns gold from 4:00 PM ET on 12/24 through end of 12/25 ET", () => {
    assert.equal(getLiturgicalTheme(new Date("2026-12-24T15:59:59-05:00")), "purple");
    assert.equal(getLiturgicalTheme(new Date("2026-12-24T16:00:00-05:00")), "gold");
    // 3:30 PM Central Time is 4:30 PM Eastern Time -> gold
    assert.equal(getLiturgicalTheme(new Date("2026-12-24T15:30:00-06:00")), "gold");
    assert.equal(getLiturgicalTheme(new Date("2026-12-25T00:00:00-05:00")), "gold");
    assert.equal(getLiturgicalTheme(new Date("2026-12-25T23:59:59-05:00")), "gold");
    // 11:00 PM Central on 12/25 is 12:00 AM Eastern on 12/26 -> null
    assert.equal(getLiturgicalTheme(new Date("2026-12-25T23:00:00-06:00")), null);
    assert.equal(getLiturgicalTheme(new Date("2026-12-26T00:00:00-05:00")), null);
  });
});
