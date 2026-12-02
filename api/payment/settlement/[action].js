import listHandler from '../../../server/settlement/list.js';
import saveHandler from '../../../server/settlement/save.js';
import verifyAccountHandler from '../../../server/settlement/verify-account.js';

const HANDLERS = {
  list: listHandler,
  save: saveHandler,
  'verify-account': verifyAccountHandler,
};

export default async function handler(req, res) {
  const rawAction = req.query?.action;
  const action = Array.isArray(rawAction) ? rawAction[0] : String(rawAction || '').trim();
  const fn = HANDLERS[action];
  if (!fn) {
    return res.status(404).json({ error: `Unknown settlement endpoint: ${action}` });
  }
  return fn(req, res);
}
