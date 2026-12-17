import { theme } from '../theme';

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
}

/** Open Razorpay. Resolves with the payment details, or null if the customer closes the window. */
export async function payWithRazorpay({ payment, order }) {
  await loadScript();
  return new Promise((resolve) => {
    const { name, email, phone } = order.shippingAddress;
    new window.Razorpay({
      key: payment.keyId,
      order_id: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
      name: 'The Poster Amigo',
      description: `Order ${order.orderNumber}`,
      image: `${window.location.origin}/brand/apple-touch-icon.png`,
      prefill: { name, email, contact: `+91${phone}` },
      theme: { color: theme.yellow },
      handler: resolve,
      modal: { ondismiss: () => resolve(null), confirm_close: true },
    }).open();
  });
}
