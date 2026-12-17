/** Shows ₹-- for the moment before the prices have loaded. */
export const rupees = (n) => (n === undefined || n === null ? '₹--' : `₹${Number(n).toLocaleString('en-IN')}`);

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (d) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const STATUS_LABEL = {
  placed: 'Order placed', printing: 'Printing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};

export function paymentLabel({ paymentMethod, paymentStatus }) {
  if (paymentStatus === 'refunded') return 'Refunded';
  if (paymentMethod === 'cod') return paymentStatus === 'paid' ? 'Cash on Delivery, paid' : 'Cash on Delivery';
  return paymentStatus === 'paid' ? 'Paid online' : 'Online payment not completed';
}

export const INSTAGRAM = 'https://www.instagram.com/theposteramigo/';

export const whatsappLink = (number, text) =>
  number ? `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;

/** Replaces {{minimum order}} in the announcement bar and the policy pages with the live amount. */
export const fillIn = (text, { minOrder }) => text.replaceAll('{{minimum order}}', rupees(minOrder));
