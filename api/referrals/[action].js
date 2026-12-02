import adminHandler from '../_lib/referrals/admin.js';
import attributeHandler from '../_lib/referrals/attribute.js';
import codeHandler from '../_lib/referrals/code.js';
import dashboardHandler from '../_lib/referrals/dashboard.js';
import verifyPaymentHandler from '../_lib/referrals/verify-payment.js';
import webhookHandler from '../_lib/referrals/webhook.js';

const HANDLERS = {
  admin: adminHandler,
  attribute: attributeHandler,
  code: codeHandler,
  dashboard: dashboardHandler,
  'verify-payment': verifyPaymentHandler,
  webhook: webhookHandler,
};

export default async function handler(req, res) {
  const rawAction = req.query?.action;
  const action = Array.isArray(rawAction) ? rawAction[0] : String(rawAction || '').trim();
  const fn = HANDLERS[action];
  if (!fn) {
    return res.status(404).json({ error: `Unknown referral endpoint: ${action}` });
  }
  return fn(req, res);
}
