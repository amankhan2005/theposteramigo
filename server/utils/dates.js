// Dates as people in India see them. Render servers run on UTC.
export const DAY = 24 * 3600e3;
const IST = 5.5 * 3600e3;

/** "2026-12-01" as midnight in India. */
export const istDay = (s) => new Date(`${s}T00:00:00+05:30`);

/** "2026-12-01" for a date, in India. */
export const istDate = (d = new Date()) => new Date(new Date(d).getTime() + IST).toISOString().slice(0, 10);

/** Midnight on the first of the month (months later or earlier), in India. */
export function monthStartIST(d = new Date(), months = 0) {
  const ist = new Date(new Date(d).getTime() + IST);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + months, 1) - IST);
}

/** "2026-12" for a date, in India. */
export const monthKey = (d) => istDate(d).slice(0, 7);

/** The same day next month; the 31st becomes the last day of a shorter month. */
export function addMonth(d) {
  const ist = new Date(new Date(d).getTime() + IST);
  const day = ist.getUTCDate();
  const next = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1, ist.getUTCHours(), ist.getUTCMinutes()));
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, last));
  return new Date(next.getTime() - IST);
}
