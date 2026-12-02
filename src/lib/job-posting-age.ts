import { formatDistanceStrict } from "date-fns";

type DateInput = Date | string | null | undefined;

function validDate(value: DateInput): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatJobPostingAge(
  publishedAt: DateInput,
  createdAt: DateInput,
  now = new Date(),
): string {
  const date = validDate(publishedAt) ?? validDate(createdAt);
  if (!date) return "Date unavailable";
  if (date.getTime() > now.getTime() || now.getTime() - date.getTime() < 60_000) {
    return "Just posted";
  }

  return formatDistanceStrict(date, now, {
    addSuffix: true,
    roundingMethod: "floor",
  });
}
