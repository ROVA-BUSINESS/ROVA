import adminHandler from '../../server/referrals/admin.js';
import attributeHandler from '../../server/referrals/attribute.js';
import codeHandler from '../../server/referrals/code.js';
import dashboardHandler from '../../server/referrals/dashboard.js';
import verifyPaymentHandler from '../../server/referrals/verify-payment.js';
import webhookHandler from '../../server/referrals/webhook.js';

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
