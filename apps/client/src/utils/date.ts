/**
 * Convert an ISO string or Date to `YYYY-MM-DD` for HTML `<input type="date">`.
 */
export function toDateInputValue(value?: string | Date | null): string {
  if (!value) {
    return '';
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  return value.split('T')[0];
}

function getYearString(value?: string | Date | null): string {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : String(date.getUTCFullYear());
}

/**
 * Format a start/end year range such as `"2020 - Present"` or `"2018 - 2022"`.
 */
export function formatYearRange(
  start?: string | Date | null,
  end?: string | Date | null,
  isCurrent?: boolean,
  presentLabel = 'Present',
): string {
  const startYear = getYearString(start);
  const endYear = isCurrent ? presentLabel : getYearString(end);

  if (!startYear && !endYear) {
    return '';
  }
  if (!startYear) {
    return endYear;
  }
  if (!endYear) {
    return startYear;
  }
  return `${startYear} - ${endYear}`;
}
