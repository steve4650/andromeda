import liturgicalColorConfig from "../data/liturgicalColors.json";

export type LiturgicalTheme = keyof typeof liturgicalColorConfig.themes;

export interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
}

export interface LiturgicalEvent {
  title: string;
  date: Date | CalendarDateParts | string;
}

interface SingleEventRule {
  name?: string;
  theme: string;
  eventPattern: string;
  flags?: string;
  startDayOffset?: number;
  startHourEt?: number;
  endDayOffset?: number;
  endHourEt?: number;
}

interface RangeEventRule {
  name?: string;
  theme: string;
  startEventPattern: string;
  endEventPattern: string;
  flags?: string;
  startDayOffset?: number;
  startHourEt?: number;
  endDayOffset?: number;
  endHourEt?: number;
}

type LiturgicalRule = SingleEventRule | RangeEventRule;

const EASTERN_TIME_ZONE = "America/New_York";

const easternFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: EASTERN_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});

function addDays(year: number, month: number, day: number, offsetDays: number): CalendarDateParts {
  const utc = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/** Return the month (1-12) and day (1-31) of the First Sunday of Advent for a year. */
export function getFirstSundayOfAdvent(year: number): { month: number; day: number } {
  const dec25 = new Date(Date.UTC(year, 11, 25));
  const dec25DayOfWeek = dec25.getUTCDay();
  const daysToFourthSunday = dec25DayOfWeek === 0 ? 7 : dec25DayOfWeek;
  const firstSunday = addDays(year, 12, 25, -(daysToFourthSunday + 21));
  return { month: firstSunday.month, day: firstSunday.day };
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

function extractEventDate(date: Date | CalendarDateParts | string): CalendarDateParts | null {
  if (typeof date === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date.trim());
    if (!match) {
      return null;
    }
    return {
      year: Number.parseInt(match[1], 10),
      month: Number.parseInt(match[2], 10),
      day: Number.parseInt(match[3], 10),
    };
  }

  if (date instanceof Date) {
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };
  }

  return date;
}

function toEtKey(date: CalendarDateParts, dayOffset = 0, hourEt = 0): number {
  const extraDays = Math.floor(hourEt / 24);
  const normalizedHour = ((hourEt % 24) + 24) % 24;
  const shifted = addDays(date.year, date.month, date.day, dayOffset + extraDays);
  return ((shifted.year * 100 + shifted.month) * 100 + shifted.day) * 100 + normalizedHour;
}

function buildFallbackEvents(year: number): Array<{ title: string; date: CalendarDateParts }> {
  const result: Array<{ title: string; date: CalendarDateParts }> = [];
  for (const y of [year - 1, year, year + 1]) {
    const first = getFirstSundayOfAdvent(y);
    const third = addDays(y, first.month, first.day, 14);
    result.push(
      { title: "First Sunday of Advent", date: { year: y, month: first.month, day: first.day } },
      { title: "Third Sunday of Advent", date: third },
      { title: "The Nativity of the Lord (Christmas)", date: { year: y, month: 12, day: 25 } },
      { title: "The Baptism of the Lord", date: { year: y, month: 12, day: 25 } },
    );
  }
  return result;
}

function isThemeName(name: string): name is LiturgicalTheme {
  return Object.prototype.hasOwnProperty.call(liturgicalColorConfig.themes, name);
}

/**
 * Return the liturgical theme for `now` in US Eastern Time, using the rules
 * defined in `src/data/liturgicalColors.json` matched against `events`.
 * Falls back to Advent/Christmas date heuristics if `events` is omitted,
 * and returns `defaultTheme` ("green") when no rule matches.
 */
export function getLiturgicalTheme(
  now: Date = new Date(),
  events?: LiturgicalEvent[],
): LiturgicalTheme {
  const defaultTheme = liturgicalColorConfig.defaultTheme as LiturgicalTheme;
  if (Number.isNaN(now.getTime())) {
    return defaultTheme;
  }

  const easternNow = getEasternDateParts(now);
  const nowKey = toEtKey(
    { year: easternNow.year, month: easternNow.month, day: easternNow.day },
    0,
    easternNow.hour,
  );

  const normalizedEvents = (events ?? buildFallbackEvents(easternNow.year))
    .map((event) => {
      const parsedDate = extractEventDate(event.date);
      return parsedDate ? { title: event.title, date: parsedDate } : null;
    })
    .filter((event): event is { title: string; date: CalendarDateParts } => event !== null)
    .sort((a, b) => toEtKey(a.date) - toEtKey(b.date));

  const rules = liturgicalColorConfig.rules as LiturgicalRule[];

  for (const rule of rules) {
    if (!isThemeName(rule.theme)) {
      continue;
    }

    if ("eventPattern" in rule) {
      const pattern = new RegExp(rule.eventPattern, rule.flags ?? "i");
      for (const event of normalizedEvents) {
        if (!pattern.test(event.title)) {
          continue;
        }
        const startKey = toEtKey(event.date, rule.startDayOffset ?? 0, rule.startHourEt ?? 0);
        const endKey = toEtKey(event.date, rule.endDayOffset ?? 0, rule.endHourEt ?? 24);
        if (nowKey >= startKey && nowKey < endKey) {
          return rule.theme;
        }
      }
      continue;
    }

    const startPattern = new RegExp(rule.startEventPattern, rule.flags ?? "i");
    const endPattern = new RegExp(rule.endEventPattern, rule.flags ?? "i");

    for (let i = 0; i < normalizedEvents.length; i++) {
      if (!startPattern.test(normalizedEvents[i].title)) {
        continue;
      }

      let endIdx = -1;
      for (let j = i; j < normalizedEvents.length; j++) {
        if (endPattern.test(normalizedEvents[j].title)) {
          endIdx = j;
          break;
        }
      }

      if (endIdx === -1) {
        break;
      }

      const startKey = toEtKey(
        normalizedEvents[i].date,
        rule.startDayOffset ?? 0,
        rule.startHourEt ?? 0,
      );
      const endKey = toEtKey(
        normalizedEvents[endIdx].date,
        rule.endDayOffset ?? 0,
        rule.endHourEt ?? 24,
      );

      if (nowKey >= startKey && nowKey < endKey) {
        return rule.theme;
      }

      i = endIdx;
    }
  }

  return defaultTheme;
}

export function getLiturgicalThemeStyles(theme: LiturgicalTheme) {
  return liturgicalColorConfig.themes[theme] ?? liturgicalColorConfig.themes[defaultThemeKey()];
}

function defaultThemeKey(): LiturgicalTheme {
  return liturgicalColorConfig.defaultTheme as LiturgicalTheme;
}
