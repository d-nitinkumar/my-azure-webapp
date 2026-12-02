declare const __EVENTS_TIME_ZONE__: string;

const time24HourPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function getTimeZone() {
  return __EVENTS_TIME_ZONE__;
}

function getCurrentCalendarParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}:${values.second}`,
  };
}

export function getCurrentEventDate(now = new Date()) {
  return getCurrentCalendarParts(now, getTimeZone()).date;
}

export function validateEventSchedule(date: string, time: string, now = new Date()) {
  if (!time24HourPattern.test(time)) {
    return [{
      field: "time" as const,
      message: "Use 24-hour time in HH:mm format (for example, 18:30).",
    }];
  }

  const { date: currentDate, time: currentTime } = getCurrentCalendarParts(now, getTimeZone());
  if (date < currentDate) {
    return [{ field: "date" as const, message: "Choose today or a future date." }];
  }
  if (date === currentDate && `${time}:00` <= currentTime) {
    return [{ field: "time" as const, message: "Choose a time that has not passed." }];
  }
  return [];
}

export function normalizeLegacyEventTime(value: string): string | null {
  if (time24HourPattern.test(value)) return value;

  const match = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)(?:\s+[A-Z]{2,5})?$/i.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  if (hour < 1 || hour > 12) return null;
  const normalizedHour = (hour % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(normalizedHour).padStart(2, "0")}:${match[2]}`;
}

export function isValid24HourTime(value: string) {
  return time24HourPattern.test(value);
}
