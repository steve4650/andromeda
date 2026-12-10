export type LiturgicalTheme = "purple" | "pink" | "gold";

const EASTERN_TIME_ZONE = "America/New_York";

const easternFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: EASTERN_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});

function addDays(
  year: number,
  month: number,
  day: number,
  offsetDays: number,
): { month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return {
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

function toMonthDayCode(month: number, day: number): number {
  return month * 100 + day;
}

/** Return the month (1-12) and day (1-31) of the First Sunday of Advent for a year. */
export function getFirstSundayOfAdvent(year: number): { month: number; day: number } {
  const dec25 = new Date(Date.UTC(year, 11, 25));
  const dec25DayOfWeek = dec25.getUTCDay();
  const daysToFourthSunday = dec25DayOfWeek === 0 ? 7 : dec25DayOfWeek;
  return addDays(year, 12, 25, -(daysToFourthSunday + 21));
}

function getEasternDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
} {
  const parts = easternFormatter.formatToParts(date);
  const values: Record<string, number> = {};

  for (const part of parts) {
    if (
      part.type === "year" ||
      part.type === "month" ||
      part.type === "day" ||
      part.type === "hour"
    ) {
      values[part.type] = Number.parseInt(part.value, 10);
    }
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
  };
}

/**
 * Return the liturgical background theme for `now` in US Eastern Time:
 * - "gold" from 4:00 PM ET on December 24 through the end of December 25 (ET)
 * - "pink" from 4:00 PM ET on the Saturday before the Third Sunday of Advent
 *   through the end of the Third Sunday of Advent (ET)
 * - "purple" for the rest of Advent (from 00:00 ET on the First Sunday of Advent
 *   until 3:59:59 PM ET on December 24)
 * - null outside those windows or for invalid dates
 */
export function getLiturgicalTheme(now: Date = new Date()): LiturgicalTheme | null {
  if (Number.isNaN(now.getTime())) {
    return null;
  }

  const { year, month, day, hour } = getEasternDateParts(now);
  const currentCode = toMonthDayCode(month, day);

  if (currentCode === 1225 || (currentCode === 1224 && hour >= 16)) {
    return "gold";
  }

  const firstSunday = getFirstSundayOfAdvent(year);
  const startCode = toMonthDayCode(firstSunday.month, firstSunday.day);

  if (currentCode < startCode || currentCode > 1224) {
    return null;
  }

  const gaudeteSaturday = addDays(year, firstSunday.month, firstSunday.day, 13);
  const gaudeteSunday = addDays(year, firstSunday.month, firstSunday.day, 14);
  const satCode = toMonthDayCode(gaudeteSaturday.month, gaudeteSaturday.day);
  const sunCode = toMonthDayCode(gaudeteSunday.month, gaudeteSunday.day);

  if ((currentCode === satCode && hour >= 16) || currentCode === sunCode) {
    return "pink";
  }

  return "purple";
}
