import { describe, expect, it } from "bun:test";
import { getFirstSundayOfAdvent, getLiturgicalTheme } from "../src/utils/advent.ts";

describe("getFirstSundayOfAdvent", () => {
  it("computes First Sunday of Advent for all 7 Christmas days of week", () => {
    expect(getFirstSundayOfAdvent(2022)).toEqual({ month: 11, day: 27 }); // Dec 25 Sun
    expect(getFirstSundayOfAdvent(2023)).toEqual({ month: 12, day: 3 }); // Dec 25 Mon
    expect(getFirstSundayOfAdvent(2024)).toEqual({ month: 12, day: 1 }); // Dec 25 Wed
    expect(getFirstSundayOfAdvent(2025)).toEqual({ month: 11, day: 30 }); // Dec 25 Thu
    expect(getFirstSundayOfAdvent(2026)).toEqual({ month: 11, day: 29 }); // Dec 25 Fri
    expect(getFirstSundayOfAdvent(2027)).toEqual({ month: 11, day: 28 }); // Dec 25 Sat
    expect(getFirstSundayOfAdvent(2029)).toEqual({ month: 12, day: 2 }); // Dec 25 Tue
  });
});

describe("getLiturgicalTheme", () => {
  it("returns null outside Advent and Christmas or for invalid dates", () => {
    expect(getLiturgicalTheme(new Date("invalid"))).toBeNull();
    expect(getLiturgicalTheme(new Date("2026-06-15T12:00:00-04:00"))).toBeNull();
    expect(getLiturgicalTheme(new Date("2026-11-28T23:59:59-05:00"))).toBeNull();
    expect(getLiturgicalTheme(new Date("2026-12-26T00:00:00-05:00"))).toBeNull();
    expect(getLiturgicalTheme(new Date("2027-01-01T00:00:00-05:00"))).toBeNull();
  });

  it("returns purple starting at 00:00 ET on First Sunday of Advent", () => {
    expect(getLiturgicalTheme(new Date("2026-11-29T00:00:00-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2023-12-02T23:59:59-05:00"))).toBeNull();
    expect(getLiturgicalTheme(new Date("2023-12-03T00:00:00-05:00"))).toBe("purple");
  });

  it("returns pink from 4:00 PM ET Saturday before Third Sunday of Advent through Sunday ET", () => {
    // 2026: First Sunday Nov 29 -> Third Sunday Dec 13 (Saturday Dec 12)
    expect(getLiturgicalTheme(new Date("2026-12-12T15:59:59-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2026-12-12T15:00:00-06:00"))).toBe("pink"); // 4:00 PM ET
    expect(getLiturgicalTheme(new Date("2026-12-13T23:59:59-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2026-12-13T23:00:00-06:00"))).toBe("purple"); // 00:00 ET Mon

    // 2023: First Sunday Dec 3 -> Third Sunday Dec 17 (Saturday Dec 16)
    expect(getLiturgicalTheme(new Date("2023-12-16T15:59:59-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2023-12-16T16:00:00-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2023-12-17T23:59:59-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2023-12-18T00:00:00-05:00"))).toBe("purple");
  });

  it("returns gold from 4:00 PM ET on 12/24 through end of 12/25 ET", () => {
    expect(getLiturgicalTheme(new Date("2026-12-24T15:59:59-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2026-12-24T15:00:00-06:00"))).toBe("gold"); // 4:00 PM ET
    expect(getLiturgicalTheme(new Date("2026-12-25T23:59:59-05:00"))).toBe("gold");
    expect(getLiturgicalTheme(new Date("2026-12-25T23:00:00-06:00"))).toBeNull(); // 00:00 ET 12/26
  });
});
