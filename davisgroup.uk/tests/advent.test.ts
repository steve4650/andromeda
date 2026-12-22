import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  getFirstSundayOfAdvent,
  getLiturgicalTheme,
  getLiturgicalThemeStyles,
  type LiturgicalEvent,
} from "../src/utils/advent.ts";

function loadCsvEvents(): LiturgicalEvent[] {
  const csvPath = path.resolve(import.meta.dir, "../liturgical_calendar/liturgy.csv");
  const lines = fs.readFileSync(csvPath, "utf8").trim().split(/\r?\n/);
  const events: LiturgicalEvent[] = [];

  for (const line of lines.slice(1)) {
    const firstComma = line.indexOf(",");
    if (firstComma === -1) continue;
    const date = line.slice(0, firstComma).trim();
    const rest = line.slice(firstComma + 1);
    let title = "";
    if (rest.startsWith('"')) {
      const closingQuote = rest.indexOf('"', 1);
      title = closingQuote !== -1 ? rest.slice(1, closingQuote) : rest;
    } else {
      const nextComma = rest.indexOf(",");
      title = (nextComma === -1 ? rest : rest.slice(0, nextComma)).trim();
    }
    if (date && title) {
      events.push({ date, title });
    }
  }

  return events;
}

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

describe("getLiturgicalThemeStyles", () => {
  it("uses hsl(147, 50%, 47%) for the default green theme", () => {
    expect(getLiturgicalThemeStyles("green").bgColor).toBe("hsl(147, 50%, 47%)");
  });
});

describe("getLiturgicalTheme (fallback without events)", () => {
  it("returns green outside Advent and Christmas or for invalid dates", () => {
    expect(getLiturgicalTheme(new Date("invalid"))).toBe("green");
    expect(getLiturgicalTheme(new Date("2026-06-15T12:00:00-04:00"))).toBe("green");
    expect(getLiturgicalTheme(new Date("2026-11-28T23:59:59-05:00"))).toBe("green");
    expect(getLiturgicalTheme(new Date("2026-12-26T00:00:00-05:00"))).toBe("green");
  });

  it("returns purple starting at 00:00 ET on First Sunday of Advent", () => {
    expect(getLiturgicalTheme(new Date("2026-11-29T00:00:00-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2023-12-02T23:59:59-05:00"))).toBe("green");
    expect(getLiturgicalTheme(new Date("2023-12-03T00:00:00-05:00"))).toBe("purple");
  });

  it("returns pink from 4:00 PM ET Saturday before Third Sunday of Advent through Sunday ET", () => {
    expect(getLiturgicalTheme(new Date("2026-12-12T15:59:59-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2026-12-12T15:00:00-06:00"))).toBe("pink"); // 4:00 PM ET
    expect(getLiturgicalTheme(new Date("2026-12-13T23:59:59-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2026-12-13T23:00:00-06:00"))).toBe("purple"); // 00:00 ET Mon

    expect(getLiturgicalTheme(new Date("2023-12-16T15:59:59-05:00"))).toBe("purple");
    expect(getLiturgicalTheme(new Date("2023-12-16T16:00:00-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2023-12-17T23:59:59-05:00"))).toBe("pink");
    expect(getLiturgicalTheme(new Date("2023-12-18T00:00:00-05:00"))).toBe("purple");
  });
});

describe("getLiturgicalTheme (event-driven JSON rules with liturgy.csv)", () => {
  const csvEvents = loadCsvEvents();

  it("matches Advent purple, Gaudete pink, and Ordinary Time green in 2026", () => {
    expect(getLiturgicalTheme(new Date("2026-11-28T23:59:59-05:00"), csvEvents)).toBe("green");
    expect(getLiturgicalTheme(new Date("2026-11-29T00:00:00-05:00"), csvEvents)).toBe("purple");
    expect(getLiturgicalTheme(new Date("2026-12-12T16:00:00-05:00"), csvEvents)).toBe("pink");
    expect(getLiturgicalTheme(new Date("2026-12-13T23:59:59-05:00"), csvEvents)).toBe("pink");
    expect(getLiturgicalTheme(new Date("2026-12-22T16:45:00-05:00"), csvEvents)).toBe("purple");
    expect(getLiturgicalTheme(new Date("2026-12-24T15:59:59-05:00"), csvEvents)).toBe("purple");
  });

  it("extends Christmas gold across year boundary through Baptism of the Lord in 2027", () => {
    expect(getLiturgicalTheme(new Date("2026-12-24T15:00:00-06:00"), csvEvents)).toBe("gold"); // 4:00 PM ET
    expect(getLiturgicalTheme(new Date("2026-12-25T12:00:00-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2026-12-29T12:00:00-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2027-01-01T00:00:00-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2027-01-03T12:00:00-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2027-01-10T23:59:59-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2027-01-10T23:00:00-06:00"), csvEvents)).toBe("green"); // 00:00 ET 1/11
  });

  it("handles 2027-2028 Christmas to Baptism of the Lord span independently", () => {
    expect(getLiturgicalTheme(new Date("2027-12-24T15:59:59-05:00"), csvEvents)).toBe("purple");
    expect(getLiturgicalTheme(new Date("2027-12-24T16:00:00-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2028-01-09T23:59:59-05:00"), csvEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2028-01-10T00:00:00-05:00"), csvEvents)).toBe("green");
  });

  it("handles unsorted events and Date objects", () => {
    const unsortedEvents: LiturgicalEvent[] = [
      { title: "The Baptism of the Lord", date: new Date(2027, 0, 10) },
      {
        title: "The Nativity of the Lord (Christmas) (Holyday of Obligation)",
        date: new Date(2026, 11, 25),
      },
    ];
    expect(getLiturgicalTheme(new Date("2027-01-05T12:00:00-05:00"), unsortedEvents)).toBe("gold");
    expect(getLiturgicalTheme(new Date("2027-01-11T12:00:00-05:00"), unsortedEvents)).toBe("green");
  });
});
