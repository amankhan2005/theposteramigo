// Working days are Monday to Saturday
function addWorkingDays(from, days) {
  const date = new Date(from);
  for (let left = days; left > 0; ) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) left -= 1;
  }
  return date;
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
