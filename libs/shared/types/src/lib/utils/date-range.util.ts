/**
 * Pure date-range validation helper shared across frontend and backend.
 *
 * Returns `true` when `startDate` parses to a valid date AND either:
 * - `isCurrent` is `true`,
 * - `endDate` is null, undefined, or empty string, or
 * - `endDate` parses to a valid date on or after `startDate`.
 */
export function isValidDateRange(
  startDate: string,
  endDate: string | null | undefined,
  isCurrent: boolean,
): boolean {
  const start = Date.parse(startDate);
  if (Number.isNaN(start)) {
    return false;
  }

  if (isCurrent || !endDate) {
    return true;
  }

  const end = Date.parse(endDate);
  if (Number.isNaN(end)) {
    return false;
  }

  return end >= start;
}
