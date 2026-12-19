const IST = 5.5 * 3600 * 1000;

/** The date a number of working days (Monday to Saturday, as on the website) after from, counted in India. */
export function addWorkingDays(from, days) {
  const date = new Date(new Date(from).getTime() + IST); // read the UTC fields as Indian time
  for (let left = days; left > 0; ) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() !== 0) left -= 1;
  }
  return new Date(date.getTime() - IST);
}
