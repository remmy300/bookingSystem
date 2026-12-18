/** Used when someone has not chosen a timezone. */
export const DEFAULT_TIMEZONE = "Africa/Nairobi";

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
