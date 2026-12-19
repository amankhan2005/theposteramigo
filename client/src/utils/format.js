/** Shows ₹-- for the moment before the prices have loaded. */
export const rupees = (n) => (n === undefined || n === null ? '₹--' : `₹${Number(n).toLocaleString('en-IN')}`);

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What customers see. "new" is an order the shop has not looked at yet. */
export const STATUS_LABEL = {
  new: 'Order placed', confirmed: 'Confirmed', printing: 'Printing', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned',
};

export const METHOD_LABEL = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', razorpay: 'Razorpay', cod: 'Cash on Delivery', other: 'Other' };

export function paymentLabel({ paymentMethod, paymentStatus }) {
  if (paymentStatus === 'refunded') return 'Refunded';
  if (paymentMethod === 'cod') return paymentStatus === 'paid' ? 'Cash on Delivery, paid' : 'Cash on Delivery';
  if (paymentMethod === 'razorpay') return paymentStatus === 'paid' ? 'Paid online' : paymentStatus === 'partial' ? 'Partly paid online' : 'Online payment not completed';
  const by = METHOD_LABEL[paymentMethod] || 'other';
  return paymentStatus === 'paid' ? `Paid by ${by}` : paymentStatus === 'partial' ? `Partly paid by ${by}` : 'Not paid yet';
}

export const INSTAGRAM = 'https://www.instagram.com/theposteramigo/';

export const whatsappLink = (number, text) =>
  number ? `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
