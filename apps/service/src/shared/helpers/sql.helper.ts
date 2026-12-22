/**
 * Escape SQL LIKE/ILIKE wildcard characters (\, %, _).
 * Use together with `ESCAPE '\\'` in the query.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
