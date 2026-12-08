import { verifyStatementAccess } from '../../server/statement/_auth.js';
import classifyHandler from '../../server/statement/classify.js';
import finalizeHandler from '../../server/statement/finalize.js';

const ALLOWED_ORIGINS = new Set([
  'https://www.rovabusiness.com',
  'https://rovabusiness.com',
  'https://refer.rovabusiness.com',
]);

function applyCors(req, res) {
  const origin = String(req.headers?.origin || '');
  if (
    origin &&
    (ALLOWED_ORIGINS.has(origin) ||
      /^http:\/\/localhost(:\d+)?$/.test(origin) ||
      /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
}

export default async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const action = String(req.query?.action || '').trim();

  if (action === 'access') {
    const auth = await verifyStatementAccess(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ error: auth.error });
    }
    return res.status(200).json({ success: true, ...auth.access });
  }

  if (action === 'classify') {
    return classifyHandler(req, res);
  }

  if (action === 'finalize') {
    return finalizeHandler(req, res, false);
  }

  if (action === 'export-to-books') {
    return finalizeHandler(req, res, true);
  }

  return res.status(404).json({ error: `Unknown statement action: ${action}` });
}
