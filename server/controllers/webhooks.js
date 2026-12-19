import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { recordWebhook } from '../utils/emailService.js';
import { verifyWebhook } from '../utils/mail.js';

/**
 * Resend reports what happened to each email (delivered, bounced, marked as spam). The signature is checked
 * with RESEND_WEBHOOK_SECRET; without it the endpoint does not exist.
 */
export async function resendWebhook(req, res) {
  if (!env.mail.webhookSecret) throw new ApiError(404, 'Not found');
  let event;
  try {
    event = verifyWebhook(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '', req.headers);
  } catch {
    throw new ApiError(400, 'Invalid signature');
  }
  await recordWebhook(event);
  res.json({ ok: true });
}
