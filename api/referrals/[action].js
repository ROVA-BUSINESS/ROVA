import adminHandler from '../../server/referrals/admin.js';
import attributeHandler from '../../server/referrals/attribute.js';
import codeHandler from '../../server/referrals/code.js';
import dashboardHandler from '../../server/referrals/dashboard.js';
import payoutAccountHandler from '../../server/referrals/payout-account.js';
import verifyPaymentHandler from '../../server/referrals/verify-payment.js';
import webhookHandler from '../../server/referrals/webhook.js';

const HANDLERS = {
  admin: adminHandler,
  attribute: attributeHandler,
  code: codeHandler,
  dashboard: dashboardHandler,
  'payout-account': payoutAccountHandler,
  'verify-payment': verifyPaymentHandler,
  webhook: webhookHandler,
};

const ALLOWED_ORIGINS = new Set([
  'https://www.rovabusiness.com',
  'https://rovabusiness.com',
  'https://refer.rovabusiness.com',
]);

function applyCors(req, res) {
  const origin = String(req.headers?.origin || '');
  if (
    origin &&
    (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-supabase-auth');
  }
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const rawAction = req.query?.action;
  const action = Array.isArray(rawAction) ? rawAction[0] : String(rawAction || '').trim();
  const fn = HANDLERS[action];
  if (!fn) {
    return res.status(404).json({ error: `Unknown referral endpoint: ${action}` });
  }
  return fn(req, res);
}
