const EASTERN_TIME_ZONE = "America/New_York";

const easternFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: EASTERN_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});

/** Return the month (1-12) and day (1-31) of the First Sunday of Advent for a year. */
export function getFirstSundayOfAdvent(year: number): { month: number; day: number } {
  const dec25 = new Date(Date.UTC(year, 11, 25));
  const dec25DayOfWeek = dec25.getUTCDay();
  const daysToFourthSunday = dec25DayOfWeek === 0 ? 7 : dec25DayOfWeek;
  const firstSundayUtc = new Date(Date.UTC(year, 11, 25 - daysToFourthSunday - 21));

  return {
    month: firstSundayUtc.getUTCMonth() + 1,
    day: firstSundayUtc.getUTCDate(),
  };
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
 * Return true if `now` is between the First Sunday of Advent (inclusive, 00:00 ET)
 * and 4:00 PM Eastern Time on December 24 (exclusive).
 */
export function isAdventSeason(now: Date = new Date()): boolean {
  if (Number.isNaN(now.getTime())) {
    return false;
  }

  const { year, month, day, hour } = getEasternDateParts(now);
  const firstSunday = getFirstSundayOfAdvent(year);
  const startCode = firstSunday.month * 100 + firstSunday.day;
  const currentCode = month * 100 + day;

  if (currentCode < startCode || currentCode > 1224) {
    return false;
  }

  if (currentCode === 1224) {
    return hour < 16;
  }

  return true;
}
