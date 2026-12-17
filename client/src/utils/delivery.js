// Working days, Monday to Saturday. Keep in step with the delivery policy page.
const DISPATCH = [2, 4];
const TRAVEL = [4, 8];
const CUSTOM_EXTRA = 1; // we check each customer photo before printing

function addWorkingDays(from, days) {
  const date = new Date(from);
  for (let left = days; left > 0; ) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) left -= 1;
  }
  return date;
}

/** "24 Dec to 31 Dec": when an order placed at this time should arrive. */
export function deliveryWindow(order) {
  const extra = order.items.some((i) => i.isCustom) ? CUSTOM_EXTRA : 0;
  return [0, 1]
    .map((i) => addWorkingDays(order.createdAt, DISPATCH[i] + TRAVEL[i] + extra))
    .map((d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))
    .join(' to ');
}
