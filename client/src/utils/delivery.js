// Working days are Monday to Saturday
function addWorkingDays(from, days) {
  const date = new Date(from);
  for (let left = days; left > 0; ) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) left -= 1;
  }
  return date;
}

const day = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * The three steps of an order placed now, for the product page: ordered today, sent out by, arrives between.
 * Sundays are skipped. null when the days are not set in Admin > Settings.
 */
export function deliveryTimeline(days, { custom = false, now = new Date() } = {}) {
  if (!days || days.dispatchMax === null || days.travelMax === null) return null;
  const extra = custom ? days.customExtra || 0 : 0;
  const sent = addWorkingDays(now, days.dispatchMax + extra);
  const first = addWorkingDays(now, (days.dispatchMin ?? days.dispatchMax) + (days.travelMin ?? days.travelMax) + extra);
  const last = addWorkingDays(now, days.dispatchMax + days.travelMax + extra);
  return { ordered: day(now), sent: day(sent), arrives: first.toDateString() === last.toDateString() ? day(last) : `${day(first)} – ${day(last)}` };
}

/** "24 Dec to 31 Dec": when an order placed at this time should arrive. null when the days are not set in Admin > Settings. */
export function deliveryWindow(order, days) {
  if (!days || days.dispatchMax === null || days.travelMax === null) return null;
  const extra = order.items.some((i) => i.isCustom) ? days.customExtra || 0 : 0;
  return [(days.dispatchMin ?? days.dispatchMax) + (days.travelMin ?? days.travelMax), days.dispatchMax + days.travelMax]
    .map((total) => addWorkingDays(order.createdAt, total + extra))
    .map((d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))
    .join(' to ');
}
